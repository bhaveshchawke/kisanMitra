import Farmer from '../models/Farmer.js';
import CropCase from '../models/CropCase.js';
import MessageLog from '../models/MessageLog.js';
import { uploadImageBuffer } from '../config/cloudinary.js';
import {
  analyzeCropImage,
  analyzeVoiceNote,
  answerFarmerText,
  compareRecoveryImage,
} from '../services/aiVisionService.js';
import { calculateDosageReply } from '../services/dosageService.js';
import { checkRegionalCluster } from '../services/outbreakService.js';
import { getSprayAdvisory } from '../services/weatherService.js';
import { textToSpeechBuffer } from '../services/ttsService.js';
import { generateDawaiParchiPng } from '../services/parchiService.js';
import { getLiveMandiReply, isMandiQuery } from '../services/mandiService.js';
import {
  getFarmerExpenseSummary,
  isExpenseLogMessage,
  isExpenseSummaryQuery,
  recordFarmerExpense,
} from '../services/expenseService.js';
import {
  downloadMediaBuffer,
  markMessageAsRead,
  sendAudioMessage,
  sendImageMessage,
  sendInteractiveButtons,
  sendTextMessage,
} from '../services/whatsappService.js';

const GREETINGS = new Set(['hi', 'hello', 'hey', 'namaste', 'start', 'help', 'ram ram', 'menu']);
const WEATHER_QUERY_REGEX =
  /\b(temp|temprature|tempratur|temperature|mausam|weather|baarish|barish|rain|humidity|nami|garmi|thand|sardi|hawa|wind|forecast|spray time|kab spray)\b/i;

async function logAndSendText(farmer, text, messageType = 'text') {
  await sendTextMessage(farmer.phone, text);
  await MessageLog.create({
    farmerId: farmer._id,
    direction: 'outgoing',
    messageType,
    content: text,
  });
}

async function sendVoiceReply(farmer, text) {
  try {
    const audioBuf = await textToSpeechBuffer(text, 'hi');
    if (audioBuf) {
      await sendAudioMessage(farmer.phone, audioBuf, 'audio/mpeg');
      await MessageLog.create({
        farmerId: farmer._id,
        direction: 'outgoing',
        messageType: 'audio',
        content: `[Voice Note Sent] ${text.slice(0, 120)}`,
      });
    }
  } catch (err) {
    console.error('[Webhook Voice Reply] Non-fatal error:', err.response?.data || err.message);
  }
}

async function sendDawaiParchiCard(farmer, cropCase, weather = null) {
  try {
    const pngBuf = generateDawaiParchiPng({ farmer, cropCase, weather });
    const caption = `🧾 *Dawai Parchi — ${cropCase.cropName} (${cropCase.diseaseName})*`;
    await sendImageMessage(farmer.phone, pngBuf, caption, 'image/png');
    await MessageLog.create({
      farmerId: farmer._id,
      direction: 'outgoing',
      messageType: 'image',
      content: caption,
    });
  } catch (err) {
    console.error('[Webhook Parchi] Non-fatal error:', err.response?.data || err.message);
  }
}

async function handleGreeting(farmer) {
  const welcomeText = `🌱 *Namaste ${farmer.name || 'Kisan Bhai'}! KrishiMitra Crop Doctor mein swagat hai.*\n\nBina kisi app ke seedha yahin madad paayein:\n1️⃣ *Photo bhejein* — Bimari + Dawai Parchi card paayein\n2️⃣ *Voice note bhejein* — Bot wapas voice note mein jawab dega\n3️⃣ *Location pin bhejein* — Live mausam & best spray time slot\n4️⃣ *Mandi Bhav* — Likhein *"Soybean mandi bhav"*\n5️⃣ *Kisan Khata* — Kharcha note karein, jaise *"dawai 650"*`;

  await sendInteractiveButtons(farmer.phone, welcomeText, [
    { id: 'action_photo', title: 'Photo Bhejni Hai' },
    { id: 'action_weather', title: 'Mausam Check' },
    { id: 'action_dosage', title: 'Dawai Calculator' },
  ]);

  await MessageLog.create({
    farmerId: farmer._id,
    direction: 'outgoing',
    messageType: 'interactive',
    content: welcomeText,
  });
}

async function handleTextMessage(farmer, textBody) {
  const normalized = textBody.trim().toLowerCase();

  if (GREETINGS.has(normalized)) {
    farmer.conversationState = 'IDLE';
    await farmer.save();
    await handleGreeting(farmer);
    return;
  }

  // 1. Live weather / best spray slot queries
  if (WEATHER_QUERY_REGEX.test(normalized)) {
    if (farmer.location?.coordinates?.length === 2) {
      const [lng, lat] = farmer.location.coordinates;
      const weather = await getSprayAdvisory(lat, lng, farmer.villageOrDistrict);
      await logAndSendText(farmer, weather.detailedWeatherText);
    } else {
      farmer.conversationState = 'AWAITING_LOCATION';
      await farmer.save();
      await logAndSendText(
        farmer,
        '📍 Exact temperature, best spray slot aur mausam jaanne ke liye WhatsApp ke 📎 (Attach) button se apni *Location Pin* share karein.'
      );
    }
    return;
  }

  // 2. Live Mandi Bhav query
  if (isMandiQuery(normalized)) {
    const mandiReply = await getLiveMandiReply(farmer, textBody);
    await logAndSendText(farmer, mandiReply);
    return;
  }

  // 3. Kisan Khata (Expense logging & summary)
  if (isExpenseSummaryQuery(normalized)) {
    const summary = await getFarmerExpenseSummary(farmer);
    await logAndSendText(farmer, summary);
    return;
  }

  if (isExpenseLogMessage(normalized)) {
    const activeCase = farmer.activeCaseId
      ? await CropCase.findById(farmer.activeCaseId).lean()
      : null;
    const receipt = await recordFarmerExpense(farmer, textBody, activeCase?.cropName || 'General');
    await logAndSendText(farmer, receipt);
    return;
  }

  // 4. On-demand Dawai Parchi card
  if (/\b(parchi|prescription|slip|card)\b/i.test(normalized)) {
    if (farmer.activeCaseId) {
      const activeCase = await CropCase.findById(farmer.activeCaseId).lean();
      if (activeCase) {
        await sendDawaiParchiCard(farmer, activeCase, activeCase.weatherSnapshot);
        return;
      }
    }
    await logAndSendText(
      farmer,
      '🧾 Dawai Parchi banane ke liye pehle apni bimar fasal ki ek photo bhejein.'
    );
    return;
  }

  // 5. On-demand Voice Note reply of last outgoing message
  if (/\b(voice|audio|sunao|bol kar)\b/i.test(normalized)) {
    const lastOutgoing = await MessageLog.findOne({
      farmerId: farmer._id,
      direction: 'outgoing',
      messageType: 'text',
    })
      .sort({ timestamp: -1 })
      .lean();
    if (lastOutgoing?.content) {
      await sendVoiceReply(farmer, lastOutgoing.content);
      return;
    }
  }

  // 6. Acre / Bigha dosage follow-up state (only if farmer replied with a number/area)
  if (
    farmer.conversationState === 'AWAITING_LAND_SIZE' &&
    farmer.activeCaseId &&
    /\d/.test(normalized)
  ) {
    const activeCase = await CropCase.findById(farmer.activeCaseId);
    if (activeCase) {
      const calc = calculateDosageReply(textBody, activeCase);
      if (calc.ok) {
        activeCase.landSizeInAcres = calc.acres;
        activeCase.calculatedDosageText = calc.reply;
        await activeCase.save();

        farmer.conversationState = 'IDLE';
        await farmer.save();
        await logAndSendText(farmer, calc.reply);
        await sendDawaiParchiCard(farmer, activeCase, activeCase.weatherSnapshot);
        return;
      }
      await logAndSendText(farmer, calc.reply);
      return;
    }
  }

  // Direct dosage request if user writes "2 acre" or "3 bigha" anytime with an active case
  if (/\d+\s*(acre|bigha|ekad|hectare)/i.test(normalized) && farmer.activeCaseId) {
    const activeCase = await CropCase.findById(farmer.activeCaseId);
    if (activeCase) {
      const calc = calculateDosageReply(textBody, activeCase);
      if (calc.ok) {
        activeCase.landSizeInAcres = calc.acres;
        activeCase.calculatedDosageText = calc.reply;
        await activeCase.save();
        await logAndSendText(farmer, calc.reply);
        await sendDawaiParchiCard(farmer, activeCase, activeCase.weatherSnapshot);
        return;
      }
    }
  }

  const latestCase = farmer.activeCaseId
    ? await CropCase.findById(farmer.activeCaseId).lean()
    : null;

  const reply = await answerFarmerText(textBody, {
    recentCrop: latestCase?.cropName,
    recentDisease: latestCase?.diseaseName,
  });

  await logAndSendText(farmer, reply);
}

async function handleInteractiveReply(farmer, interactive) {
  const buttonId = interactive?.button_reply?.id || interactive?.list_reply?.id || '';
  const buttonTitle = interactive?.button_reply?.title || interactive?.list_reply?.title || '';

  if (buttonId === 'action_photo') {
    await logAndSendText(
      farmer,
      '📸 Kripya bimar patte ya fasal ke paas se *saaf roshni mein* ek close-up photo bhejein.'
    );
    return;
  }

  if (buttonId === 'action_weather') {
    if (farmer.location?.coordinates?.length === 2) {
      const [lng, lat] = farmer.location.coordinates;
      const weather = await getSprayAdvisory(lat, lng, farmer.villageOrDistrict);
      await logAndSendText(farmer, weather.detailedWeatherText);
    } else {
      farmer.conversationState = 'AWAITING_LOCATION';
      await farmer.save();
      await logAndSendText(
        farmer,
        '📍 Apne khet ka mausam aur spray timing jaanne ke liye WhatsApp ke 📎 (Attach) button se apni *Location Pin* share karein.'
      );
    }
    return;
  }

  if (buttonId === 'action_dosage') {
    if (farmer.activeCaseId) {
      farmer.conversationState = 'AWAITING_LAND_SIZE';
      await farmer.save();
      await logAndSendText(
        farmer,
        '📏 Apne khet ka area likh kar bhejein (jaise: *"2 acre"* ya *"3 bigha"*), main exact pump aur dawai calculate karke bataunga.'
      );
    } else {
      await logAndSendText(
        farmer,
        'Pehle apni bimar fasal ki ek photo bhejein, uske baad main aapke khet ke hisaab se exact dawai aur pump calculate kar dunga.'
      );
    }
    return;
  }

  // Treat any cross-question button response as context
  await handleTextMessage(farmer, buttonTitle || 'Confirm symptom');
}

async function handleLocationMessage(farmer, locationObj) {
  const lat = Number(locationObj?.latitude);
  const lng = Number(locationObj?.longitude);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    await logAndSendText(farmer, 'Location coordinates sahi se nahi mile, kripya dubara share karein.');
    return;
  }

  farmer.location = { type: 'Point', coordinates: [lng, lat] };
  if (locationObj.name || locationObj.address) {
    farmer.villageOrDistrict = locationObj.name || locationObj.address;
  }
  if (farmer.conversationState === 'AWAITING_LOCATION') {
    farmer.conversationState = 'IDLE';
  }
  await farmer.save();

  const weather = await getSprayAdvisory(lat, lng, farmer.villageOrDistrict);

  if (farmer.activeCaseId) {
    await CropCase.findByIdAndUpdate(farmer.activeCaseId, {
      location: farmer.location,
      regionLabel: farmer.villageOrDistrict || 'Geo-Pinned Farm',
      weatherSnapshot: weather,
    });
  }

  await logAndSendText(
    farmer,
    `📍 *Location save ho gayi!*\n\n${weather.detailedWeatherText}`
  );
}

async function handleAudioMessage(farmer, audioObj) {
  const mediaId = audioObj?.id;
  if (!mediaId) return;

  try {
    const { buffer, mimeType } = await downloadMediaBuffer(mediaId);
    const latestCase = farmer.activeCaseId
      ? await CropCase.findById(farmer.activeCaseId).lean()
      : null;

    const result = await analyzeVoiceNote(buffer, mimeType, {
      name: farmer.name,
      recentCrop: latestCase?.cropName,
    });

    await MessageLog.create({
      farmerId: farmer._id,
      direction: 'incoming',
      messageType: 'audio',
      content: result.transcript,
    });

    await logAndSendText(farmer, `🎙️ *Aapke Voice Note ka Jawab:*\n\n${result.reply}`);
    await sendVoiceReply(farmer, result.reply);
  } catch (error) {
    console.error('[Webhook Audio] Error:', error.message);
    await logAndSendText(
      farmer,
      'Maaf kijiye, aapka voice note download karne mein dikkat aayi. Kripya dubara voice note ya fasal ki photo bhejein.'
    );
  }
}

async function handleImageMessage(farmer, imageObj) {
  const mediaId = imageObj?.id;
  if (!mediaId) return;

  try {
    const { buffer, mimeType } = await downloadMediaBuffer(mediaId);
    const imageUrl = (await uploadImageBuffer(buffer, `farmer_${farmer.phone}`)) || '';

    // Check if farmer is replying to a 4-5 day recovery follow-up
    if (farmer.conversationState === 'AWAITING_FOLLOWUP_PHOTO' && farmer.activeCaseId) {
      const prevCase = await CropCase.findById(farmer.activeCaseId);
      if (prevCase) {
        const recovery = await compareRecoveryImage(prevCase, buffer, mimeType);
        prevCase.followUpImageUrl = imageUrl || prevCase.followUpImageUrl;
        prevCase.recoverySummary = recovery.summary;
        prevCase.status = 'followed_up';
        await prevCase.save();

        farmer.conversationState = 'IDLE';
        await farmer.save();

        await logAndSendText(
          farmer,
          `📊 *Recovery Update (${prevCase.cropName}):*\n\n${recovery.summary}`
        );
        return;
      }
    }

    const diagnosis = await analyzeCropImage(buffer, mimeType, farmer.preferredLanguage);

    // Gatekeeper: Blurry or non-crop photo
    if (!diagnosis.isClearCropImage) {
      await logAndSendText(
        farmer,
        `📸 *Photo Saaf Nahi Hai:* ${
          diagnosis.blurWarning ||
          'Kripya bimar patte ke bilkul paas se din ki roshni mein ek saaf photo bhejein.'
        }`
      );
      return;
    }

    let weatherSnapshot = {
      rainProbabilityNext48h: null,
      windSpeedMax: null,
      safeToSpray: null,
      advisoryText: '',
    };

    if (farmer.location?.coordinates?.length === 2) {
      const [lng, lat] = farmer.location.coordinates;
      weatherSnapshot = await getSprayAdvisory(lat, lng);
    }

    const needsExpert = diagnosis.confidenceScore < 70;
    const cropCase = await CropCase.create({
      farmerId: farmer._id,
      imageUrl,
      originalMediaId: mediaId,
      cropName: diagnosis.cropName,
      diseaseName: diagnosis.diseaseName,
      severity: diagnosis.severity,
      confidenceScore: diagnosis.confidenceScore,
      symptomsSummary: diagnosis.symptomsSummary,
      crossCheckQuestion: diagnosis.crossCheckQuestion,
      organicRemedy: diagnosis.organicRemedy,
      chemicalRemedy: diagnosis.chemicalRemedy,
      dosagePerAcre: `${diagnosis.dosagePerAcreMl} ml/acre`,
      dosagePerAcreMl: diagnosis.dosagePerAcreMl,
      estimatedCostPerAcreInr: diagnosis.estimatedCostPerAcreInr,
      weatherSnapshot,
      status: needsExpert ? 'needs_expert' : 'ai_resolved',
      location: farmer.location,
      regionLabel: farmer.villageOrDistrict || '',
    });

    farmer.activeCaseId = cropCase._id;

    if (needsExpert) {
      farmer.conversationState = 'IDLE';
      await farmer.save();
      await logAndSendText(
        farmer,
        `🩺 *Krishi Expert Review:*\nAapki *${diagnosis.cropName}* ki photo thodi complex lag rahi hai (AI Confidence: ${diagnosis.confidenceScore}%).\n\nGalat dawai batane se bachne ke liye humne aapki photo apne *Krishi Expert* ko bhej di hai. Jald hi yahin WhatsApp par exact upay milega!`
      );
      return;
    }

    // Check 15 km geospatial outbreak cluster
    const cluster = await checkRegionalCluster(cropCase);

    farmer.conversationState = 'AWAITING_LAND_SIZE';
    await farmer.save();

    const weatherLine = weatherSnapshot.advisoryText
      ? `${weatherSnapshot.advisoryText}${
          weatherSnapshot.bestSpraySlotText ? `\n⏰ *${weatherSnapshot.bestSpraySlotText}*` : ''
        }`
      : '📍 *Mausam Spray Alert:* Apni *Location Pin* share karein taaki main bata sakun ki aaj spray karna safe hai ya baarish aane wali hai.';

    const outbreakLine = cluster.isOutbreak
      ? `\n🚨 *Kshetra Alert:* Aapke aas-paas (15 km mein) *${diagnosis.diseaseName}* ke ${cluster.count} cases mile hain—samay par upchar karein!`
      : '';

    const replyParts = [
      `🌿 *Fasal:* ${diagnosis.cropName}`,
      `🔬 *Bimari:* ${diagnosis.diseaseName} (Confidence: ${diagnosis.confidenceScore}%)`,
      `📋 *Lakshan:* ${diagnosis.symptomsSummary}`,
      ``,
      `🌱 *Desi / Organic Upay:*`,
      `${diagnosis.organicRemedy}`,
      ``,
      `🧪 *Chemical Upay:*`,
      `${diagnosis.chemicalRemedy}`,
      ``,
      weatherLine,
      outbreakLine,
      ``,
      diagnosis.crossCheckQuestion ? `❓ *Confirm karein:* ${diagnosis.crossCheckQuestion}` : '',
      `🧮 *Exact Dawai & Pump Calculator:* Apna khet kitne *acre ya bigha* ka hai likh kar bhejein (jaise: *"2 acre"*).`,
    ]
      .filter(Boolean)
      .join('\n');

    await logAndSendText(farmer, replyParts);
    await sendDawaiParchiCard(farmer, cropCase, weatherSnapshot);
  } catch (error) {
    console.error('[Webhook Image] Error:', error.message);
    await logAndSendText(
      farmer,
      'Photo process karne mein dikkat aayi. Kripya ek aur clear photo bhejein.'
    );
  }
}

/**
 * GET /api/webhook — Meta WhatsApp webhook verification handshake.
 */
export function verifyWebhook(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === 'subscribe' && expectedToken && token === expectedToken) {
    console.log('[Webhook] Verified successfully with Meta.');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
}

/**
 * POST /api/webhook — Receive WhatsApp events.
 * On Vercel serverless, await processing before responding so the lambda isn't frozen mid-flight.
 */
export async function receiveWebhook(req, res) {
  console.log('[Webhook POST] Hit received at', new Date().toISOString());

  if (process.env.VERCEL) {
    try {
      await processIncomingPayload(req.body);
    } catch (err) {
      console.error('[Webhook] Serverless processing error:', err.response?.data || err.message);
    }
    return res.sendStatus(200);
  }

  res.sendStatus(200);
  processIncomingPayload(req.body).catch((err) =>
    console.error('[Webhook] Async processing error:', err.response?.data || err.message)
  );
}

async function processIncomingPayload(body) {
  const entry = body?.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;

  const message = value?.messages?.[0];
  if (!message) {
    const status = value?.statuses?.[0];
    if (status) {
      console.log(`[Webhook Status] ${status.status} -> ${status.recipient_id}`);
    } else {
      console.log('[Webhook POST] Non-message event field:', change?.field || 'unknown');
    }
    return;
  }

  const from = message.from;
  const contactName = value?.contacts?.[0]?.profile?.name || 'Kisan Mitr';
  const msgType = message.type;
  console.log(`[Webhook] Incoming ${msgType} from ${from} (${contactName})`);

  await markMessageAsRead(message.id);

  let farmer = await Farmer.findOne({ phone: from });
  if (!farmer) {
    farmer = await Farmer.create({
      phone: from,
      name: contactName,
    });
  } else if (contactName && farmer.name === 'Kisan Mitr') {
    farmer.name = contactName;
    await farmer.save();
  }

  // Log incoming non-audio messages immediately (audio logs transcript after AI step)
  if (msgType !== 'audio') {
    const logContent =
      msgType === 'text'
        ? message.text?.body || ''
        : msgType === 'location'
          ? `${message.location?.latitude}, ${message.location?.longitude}`
          : msgType === 'interactive'
            ? message.interactive?.button_reply?.title || message.interactive?.list_reply?.title || ''
            : `[${msgType}]`;

    await MessageLog.create({
      farmerId: farmer._id,
      direction: 'incoming',
      messageType: msgType === 'interactive' ? 'interactive' : msgType,
      content: logContent,
    });
  }

  switch (msgType) {
    case 'text':
      await handleTextMessage(farmer, message.text?.body || '');
      break;
    case 'interactive':
      await handleInteractiveReply(farmer, message.interactive);
      break;
    case 'image':
      await handleImageMessage(farmer, message.image);
      break;
    case 'audio':
      await handleAudioMessage(farmer, message.audio);
      break;
    case 'location':
      await handleLocationMessage(farmer, message.location);
      break;
    default:
      await logAndSendText(
        farmer,
        'Namaste! Kripya fasal ki photo, voice note, text, ya location pin bhejein.'
      );
  }
}
