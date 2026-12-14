import cron from 'node-cron';
import CropCase from '../models/CropCase.js';
import Farmer from '../models/Farmer.js';
import MessageLog from '../models/MessageLog.js';
import { sendTemplateMessage, sendTextMessage } from '../services/whatsappService.js';

/**
 * Find crop cases due for 4-5 day recovery check-in and message farmers.
 */
export async function runFollowUpCheck() {
  const now = new Date();
  const dueCases = await CropCase.find({
    followUpSent: false,
    nextFollowUpDate: { $lte: now },
    status: { $in: ['ai_resolved', 'expert_resolved'] },
  })
    .populate('farmerId')
    .limit(50);

  if (!dueCases.length) {
    return { processed: 0 };
  }

  let processed = 0;
  for (const cropCase of dueCases) {
    const farmer = cropCase.farmerId;
    if (!farmer?.phone) continue;

    const textMessage = `🌱 *KrishiMitra Recovery Check-in*\nNamaste ${farmer.name || 'Kisan Bhai'}! 4 din pehle aapne *${cropCase.cropName}* (${cropCase.diseaseName}) ki photo bheji thi.\n\nKya dawai/upay se fasal mein sudhar hua hai? Kripya khet ki ek *nayi photo* bhejein taaki hum recovery compare karke bata sakein.`;

    try {
      const templateName = process.env.WHATSAPP_FOLLOWUP_TEMPLATE;
      if (templateName) {
        await sendTemplateMessage(farmer.phone, templateName, 'en_US');
      } else {
        await sendTextMessage(farmer.phone, textMessage);
      }

      await Farmer.findByIdAndUpdate(farmer._id, {
        conversationState: 'AWAITING_FOLLOWUP_PHOTO',
        activeCaseId: cropCase._id,
      });

      await CropCase.findByIdAndUpdate(cropCase._id, {
        followUpSent: true,
      });

      await MessageLog.create({
        farmerId: farmer._id,
        direction: 'outgoing',
        messageType: templateName ? 'template' : 'text',
        content: textMessage,
      });

      processed += 1;
    } catch (error) {
      console.error(`[FollowUp Cron] Failed for case ${cropCase._id}:`, error.message);
    }
  }

  console.log(`[FollowUp Cron] Sent ${processed} recovery follow-ups.`);
  return { processed };
}

/**
 * Schedule daily 9:00 AM IST check for 4-5 day recovery follow-ups.
 */
export function startFollowUpCron() {
  cron.schedule(
    '0 9 * * *',
    () => {
      runFollowUpCheck().catch((err) =>
        console.error('[FollowUp Cron] Unexpected error:', err.message)
      );
    },
    { timezone: 'Asia/Kolkata' }
  );
  console.log('[Cron] Daily 9:00 AM IST recovery follow-up job scheduled.');
}
