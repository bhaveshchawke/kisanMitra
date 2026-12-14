import { getGeminiClient, getGeminiModel } from '../config/gemini.js';

const FALLBACK_DIAGNOSIS = {
  isClearCropImage: true,
  blurWarning: '',
  cropName: 'Wheat (Gehun)',
  diseaseName: 'Leaf Rust / Fungal Spot (Demo Fallback)',
  confidenceScore: 62,
  severity: 'medium',
  symptomsSummary:
    'GEMINI_API_KEY configured nahi hai, isliye demo mode mein case Expert Queue mein bheja gaya hai.',
  crossCheckQuestion: 'Kya patton par peele ya bhoore rang ke dhabbe fail rahe hain?',
  organicRemedy:
    'Neem oil (1500 ppm) 3 ml/litre paani mein milakar subah spray karein, aur sookhi/bimar pattiyan nikal dein.',
  chemicalRemedy:
    'Propiconazole 25% EC ya Mancozeb 75% WP ka nirdharit matra mein chhidkav karein.',
  dosagePerAcreMl: 200,
  estimatedCostPerAcreInr: '280-420',
};

function safeJsonParse(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * Analyze a crop leaf/plant image using Gemini Vision and return structured JSON.
 */
export async function analyzeCropImage(imageBuffer, mimeType = 'image/jpeg', preferredLanguage = 'hinglish') {
  const ai = getGeminiClient();
  if (!ai) {
    return FALLBACK_DIAGNOSIS;
  }

  const prompt = `You are KrishiMitra AI, an expert Indian agronomist and plant pathologist.
Analyze the uploaded image carefully.
Return ONLY valid JSON matching this exact schema (no extra markdown or commentary):
{
  "isClearCropImage": boolean,
  "blurWarning": string,
  "cropName": string,
  "diseaseName": string,
  "confidenceScore": number,
  "severity": "low" | "medium" | "high" | "unknown",
  "symptomsSummary": string,
  "crossCheckQuestion": string,
  "organicRemedy": string,
  "chemicalRemedy": string,
  "dosagePerAcreMl": number,
  "estimatedCostPerAcreInr": string
}

Rules:
1. If the photo is too blurry, dark, or NOT a plant/crop/leaf/soil issue, set "isClearCropImage": false and write a polite farmer-friendly message in "blurWarning" asking for a clear close-up photo in daylight.
2. Write "symptomsSummary", "crossCheckQuestion", "organicRemedy", and "chemicalRemedy" in simple, practical ${preferredLanguage === 'en' ? 'English' : 'Hinglish (easy Hindi written in Roman script)'} so an Indian farmer can easily understand.
3. "confidenceScore" must be 0-100 based on visual clarity and certainty. If unsure, keep it below 70.
4. Always provide both a low-cost Desi/Organic remedy AND a Chemical remedy with realistic dosagePerAcreMl (number, e.g. 200) and estimatedCostPerAcreInr (e.g. "250-400").`;

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: imageBuffer.toString('base64'),
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const parsed = safeJsonParse(response.text);
    if (!parsed) {
      throw new Error('Gemini returned non-JSON output');
    }

    return {
      isClearCropImage: parsed.isClearCropImage !== false,
      blurWarning: parsed.blurWarning || '',
      cropName: parsed.cropName || 'Unknown Crop',
      diseaseName: parsed.diseaseName || 'Unspecified Leaf Stress',
      confidenceScore: Math.max(0, Math.min(100, Number(parsed.confidenceScore) || 50)),
      severity: ['low', 'medium', 'high', 'unknown'].includes(parsed.severity)
        ? parsed.severity
        : 'medium',
      symptomsSummary: parsed.symptomsSummary || '',
      crossCheckQuestion: parsed.crossCheckQuestion || '',
      organicRemedy: parsed.organicRemedy || 'Neem oil spray (3 ml/L) subah ke samay karein.',
      chemicalRemedy: parsed.chemicalRemedy || 'Krishi Kendra se sahi fungicide confirm karein.',
      dosagePerAcreMl: Number(parsed.dosagePerAcreMl) || 200,
      estimatedCostPerAcreInr: parsed.estimatedCostPerAcreInr || '250-450',
    };
  } catch (error) {
    console.error('[AI Vision] Diagnosis failed:', error.message);
    return {
      ...FALLBACK_DIAGNOSIS,
      confidenceScore: 45,
      symptomsSummary: 'AI analysis mein technical error aaya, case ko Expert Queue mein bheja gaya hai.',
    };
  }
}

/**
 * Compare a 4-5 day follow-up photo against the previous diagnosis.
 */
export async function compareRecoveryImage(prevCropCase, newImageBuffer, mimeType = 'image/jpeg') {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      improved: true,
      summary:
        'Aapki nayi photo mil gayi hai! Agar naye patte hare aa rahe hain aur purane dhabbe nahi badh rahe to treatment kaam kar raha hai.',
    };
  }

  const prompt = `You are KrishiMitra AI. A farmer sent a follow-up crop photo 4-5 days after an earlier diagnosis:
- Crop: ${prevCropCase.cropName}
- Earlier Disease: ${prevCropCase.diseaseName}
- Earlier Severity: ${prevCropCase.severity}

Inspect this new photo and reply in simple, warm Hinglish (max 4 short bullet points):
1) Are the leaves looking healthier / recovering?
2) Should they continue/stop spraying or adjust?
3) Any quick preventive tip.`;

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: newImageBuffer.toString('base64'),
              },
            },
          ],
        },
      ],
      config: { temperature: 0.3 },
    });

    return {
      improved: true,
      summary: response.text?.trim() || 'Follow-up photo received and logged.',
    };
  } catch (error) {
    console.error('[AI Vision] Recovery comparison failed:', error.message);
    return {
      improved: true,
      summary: 'Aapki follow-up photo save ho gayi hai. Agar bimari abhi bhi badh rahi ho to ek aur clear photo bhejein.',
    };
  }
}

/**
 * Understand a farmer's WhatsApp .ogg voice note (Hindi, Hinglish, Bhojpuri, Malwi, Marathi mix)
 * and return a concise farmer-friendly reply + transcript.
 */
export async function analyzeVoiceNote(audioBuffer, mimeType = 'audio/ogg', farmerContext = {}) {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      transcript: '[Voice Note Received]',
      reply:
        'Namaste Kisan Bhai! Aapka voice note mil gaya hai. Abhi AI voice key configure nahi hai—kripya apni fasal ki saaf photo bhejein ya text mein bimari likhein.',
    };
  }

  const prompt = `You are KrishiMitra AI, a helpful WhatsApp Crop Doctor for Indian farmers, created and developed by Bhavesh Chawke.
If the user asks who created, built, or developed you, always reply clearly that you were developed by Bhavesh Chawke (never say Google or any other team built you).
Listen to this farmer's voice note. They may speak Hindi, Hinglish, Bhojpuri, Malwi, Marwari, or Marathi-mixed Hindi.
Farmer context: Name=${farmerContext.name || 'Kisan Bhai'}, RecentCrop=${farmerContext.recentCrop || 'Unknown'}.

Return ONLY valid JSON:
{
  "transcript": "short summary/transcript of what the farmer asked",
  "reply": "concise, warm, bullet-pointed reply in simple Hinglish/Hindi (under 90 words). If they describe crop symptoms without a photo, also ask them to send a close-up photo of the leaf for exact diagnosis."
}`;

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType.split(';')[0] || 'audio/ogg',
                data: audioBuffer.toString('base64'),
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });

    const parsed = safeJsonParse(response.text);
    if (parsed?.reply) {
      return {
        transcript: parsed.transcript || '[Voice Note]',
        reply: parsed.reply,
      };
    }

    return {
      transcript: '[Voice Note]',
      reply: response.text?.trim() || 'Aapka voice note samajh liya hai. Kripya fasal ki ek photo bhi bhejein.',
    };
  } catch (error) {
    console.error('[AI Audio] Voice processing failed:', error.message);
    return {
      transcript: '[Voice Note Error]',
      reply: 'Maaf kijiye, voice note clearly sunayi nahi diya. Kripya shor se door dubara bolein ya fasal ki photo bhejein.',
    };
  }
}

/**
 * Answer general farming text questions concisely in farmer-friendly Hinglish.
 */
export async function answerFarmerText(text, farmerContext = {}) {
  const ai = getGeminiClient();
  if (!ai) {
    return 'Namaste! Kripya apni fasal ke patte ki ek saaf photo bhejein, ya apni location pin share karein taaki main aapko sahi upay aur spray ka mausam bata sakun.';
  }

  const prompt = `You are KrishiMitra AI, an Indian WhatsApp Crop Doctor created and developed by Bhavesh Chawke.
If anyone asks who created, built, or developed you ("tumhara developer/creator/malik kon hai"), clearly answer that you were developed by Bhavesh Chawke (never say Google or anyone else built you).
Farmer message: "${text}"
Recent crop context: ${farmerContext.recentCrop || 'None'} (${farmerContext.recentDisease || ''}).
Reply concisely (under 80 words) in simple, friendly Hinglish with clear bullet points. Remind them they can send a crop photo or voice note anytime.`;

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
      config: { temperature: 0.4 },
    });
    return response.text?.trim() || 'Kripya apni fasal ki photo bhejein taaki main sahi salah de sakun.';
  } catch (error) {
    console.error('[AI Text] Reply failed:', error.message);
    return 'Abhi network busy hai. Kripya thodi der baad dubara message karein ya fasal ki photo bhejein.';
  }
}
