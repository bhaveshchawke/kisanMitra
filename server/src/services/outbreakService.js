import CropCase from '../models/CropCase.js';
import Farmer from '../models/Farmer.js';
import MessageLog from '../models/MessageLog.js';
import { sendTextMessage } from './whatsappService.js';

const EARTH_RADIUS_KM = 6378.1;
const OUTBREAK_RADIUS_KM = 15;
const OUTBREAK_WINDOW_DAYS = 7;
const OUTBREAK_THRESHOLD = 3;

/**
 * Check if >= 3 cases of the same disease occurred within 15 km in the past 7 days.
 */
export async function checkRegionalCluster(cropCase) {
  const coords = cropCase?.location?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) {
    return { isOutbreak: false, count: 1 };
  }

  const since = new Date(Date.now() - OUTBREAK_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const diseaseRegex = new RegExp(
    `^${cropCase.diseaseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i'
  );

  const nearbyCases = await CropCase.find({
    createdAt: { $gte: since },
    diseaseName: diseaseRegex,
    location: {
      $geoWithin: {
        $centerSphere: [coords, OUTBREAK_RADIUS_KM / EARTH_RADIUS_KM],
      },
    },
  }).select('_id farmerId regionLabel');

  const uniqueFarmers = new Set(nearbyCases.map((c) => String(c.farmerId)));
  const isOutbreak = nearbyCases.length >= OUTBREAK_THRESHOLD || uniqueFarmers.size >= OUTBREAK_THRESHOLD;

  if (isOutbreak) {
    const ids = nearbyCases.map((c) => c._id);
    await CropCase.updateMany(
      { _id: { $in: ids } },
      { $set: { outbreakClusterFlagged: true } }
    );
  }

  return {
    isOutbreak,
    count: nearbyCases.length,
    uniqueFarmers: uniqueFarmers.size,
  };
}

/**
 * Aggregate active disease clusters across geo-tagged cases from the last 30 days.
 */
export async function getOutbreakClusters({ days = 30, crop = '', disease = '' } = {}) {
  const since = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);
  const filter = {
    createdAt: { $gte: since },
    'location.coordinates.0': { $exists: true },
  };

  if (crop) {
    filter.cropName = { $regex: crop, $options: 'i' };
  }
  if (disease) {
    filter.diseaseName = { $regex: disease, $options: 'i' };
  }

  const cases = await CropCase.find(filter)
    .populate('farmerId', 'name phone villageOrDistrict')
    .sort({ createdAt: -1 })
    .lean();

  // Group into approximate ~10km grid buckets for cluster summary cards
  const buckets = new Map();
  for (const c of cases) {
    const [lng, lat] = c.location.coordinates;
    const key = `${lat.toFixed(1)}_${lng.toFixed(1)}_${c.diseaseName.toLowerCase()}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        clusterId: key,
        cropName: c.cropName,
        diseaseName: c.diseaseName,
        regionLabel: c.regionLabel || c.farmerId?.villageOrDistrict || 'Nearby Farm Zone',
        center: [lat, lng],
        caseCount: 0,
        highSeverityCount: 0,
        isOutbreak: false,
        latestCaseAt: c.createdAt,
      });
    }
    const bucket = buckets.get(key);
    bucket.caseCount += 1;
    if (c.severity === 'high') bucket.highSeverityCount += 1;
    if (c.outbreakClusterFlagged || bucket.caseCount >= OUTBREAK_THRESHOLD) {
      bucket.isOutbreak = true;
    }
  }

  return {
    cases,
    clusters: Array.from(buckets.values()).sort((a, b) => b.caseCount - a.caseCount),
  };
}

/**
 * Broadcast preventive WhatsApp alert to all registered farmers within 15 km of [lng, lat].
 */
export async function broadcastPreventiveAlert({
  longitude,
  latitude,
  cropName,
  diseaseName,
  customMessage,
}) {
  const farmers = await Farmer.find({
    location: {
      $geoWithin: {
        $centerSphere: [[Number(longitude), Number(latitude)], OUTBREAK_RADIUS_KM / EARTH_RADIUS_KM],
      },
    },
  });

  const alertMessage =
    customMessage?.trim() ||
    `🚨 *KrishiMitra Outbreak Alert*\nAapke 15 km kshetra mein *${cropName}* ki fasal par *${diseaseName}* ke kai cases mile hain.\n\n• Apne khet ke patton ki regular jaanch karein\n• Shuruati lakshan dikhne par turant photo bhejein\n• Padosi kisanon ko bhi satark karein.`;

  let sentCount = 0;
  for (const farmer of farmers) {
    try {
      await sendTextMessage(farmer.phone, alertMessage);
      await MessageLog.create({
        farmerId: farmer._id,
        direction: 'outgoing',
        messageType: 'text',
        content: alertMessage,
      });
      sentCount += 1;
    } catch (err) {
      console.error(`[Outbreak Broadcast] Failed for ${farmer.phone}:`, err.message);
    }
  }

  return {
    matchedFarmers: farmers.length,
    sentCount,
    alertMessage,
  };
}
