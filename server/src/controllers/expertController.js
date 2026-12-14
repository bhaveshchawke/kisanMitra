import CropCase from '../models/CropCase.js';
import MessageLog from '../models/MessageLog.js';
import { sendImageMessage, sendTextMessage } from '../services/whatsappService.js';
import { generateDawaiParchiPng } from '../services/parchiService.js';
import { runFollowUpCheck } from '../jobs/followUpCron.js';

/**
 * GET /api/dashboard/cases
 * Filter by status (e.g. needs_expert, ai_resolved, expert_resolved, followed_up) or search.
 */
export async function getCases(req, res) {
  try {
    const { status = '', search = '', limit = 50 } = req.query;
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { cropName: { $regex: search, $options: 'i' } },
        { diseaseName: { $regex: search, $options: 'i' } },
        { regionLabel: { $regex: search, $options: 'i' } },
      ];
    }

    const cases = await CropCase.find(filter)
      .populate('farmerId', 'name phone villageOrDistrict preferredLanguage location')
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .lean();

    return res.json({ cases });
  } catch (error) {
    console.error('[Expert] getCases error:', error.message);
    return res.status(500).json({ error: 'Failed to load crop cases.' });
  }
}

/**
 * POST /api/dashboard/cases/:id/expert-reply
 * Submit expert diagnosis & automatically dispatch to farmer's WhatsApp.
 */
export async function submitExpertReply(req, res) {
  try {
    const { id } = req.params;
    const { replyText, updatedDiseaseName, updatedCropName } = req.body || {};

    if (!replyText || !replyText.trim()) {
      return res.status(400).json({ error: 'Expert reply text is required.' });
    }

    const cropCase = await CropCase.findById(id).populate('farmerId');
    if (!cropCase) {
      return res.status(404).json({ error: 'Crop case not found.' });
    }

    cropCase.expertReply = replyText.trim();
    cropCase.expertRepliedAt = new Date();
    cropCase.status = 'expert_resolved';
    if (updatedDiseaseName?.trim()) cropCase.diseaseName = updatedDiseaseName.trim();
    if (updatedCropName?.trim()) cropCase.cropName = updatedCropName.trim();
    await cropCase.save();

    const farmer = cropCase.farmerId;
    if (farmer?.phone) {
      const whatsappMessage = [
        `👨‍🌾 *Krishi Expert Salah (${cropCase.cropName}):*`,
        ``,
        replyText.trim(),
        ``,
        `🧮 Khet ke hisaab se pump/dawai calculate karne ke liye apna area likh kar bhejein (jaise: *"2 acre"*).`,
      ].join('\n');

      await sendTextMessage(farmer.phone, whatsappMessage);
      await MessageLog.create({
        farmerId: farmer._id,
        direction: 'outgoing',
        messageType: 'text',
        content: whatsappMessage,
      });

      try {
        const parchiBuf = generateDawaiParchiPng({
          farmer,
          cropCase,
          weather: cropCase.weatherSnapshot,
        });
        await sendImageMessage(
          farmer.phone,
          parchiBuf,
          `🧾 *Expert Verified Dawai Parchi — ${cropCase.cropName}*`,
          'image/png'
        );
      } catch (parchiErr) {
        console.error('[Expert] Parchi send non-fatal error:', parchiErr.message);
      }
    }

    return res.json({
      message: 'Expert solution sent to farmer on WhatsApp.',
      case: cropCase,
    });
  } catch (error) {
    console.error('[Expert] submitExpertReply error:', error.message);
    return res.status(500).json({ error: 'Failed to send expert reply.' });
  }
}

/**
 * POST /api/dashboard/followups/trigger
 * Manually invoke the 4-5 day recovery check-in batch for demo/testing.
 */
export async function triggerFollowUpBatch(req, res) {
  try {
    const result = await runFollowUpCheck();
    return res.json({ message: 'Follow-up check completed.', ...result });
  } catch (error) {
    console.error('[FollowUp Trigger] Error:', error.message);
    return res.status(500).json({ error: 'Failed to run follow-up batch.' });
  }
}
