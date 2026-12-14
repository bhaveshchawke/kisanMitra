import CropCase from '../models/CropCase.js';
import Farmer from '../models/Farmer.js';
import MessageLog from '../models/MessageLog.js';
import Expense from '../models/Expense.js';
import {
  broadcastPreventiveAlert,
  getOutbreakClusters,
} from '../services/outbreakService.js';

/**
 * GET /api/dashboard/overview
 * KPI cards, disease distribution, severity breakdown, and recent cases.
 */
export async function getOverviewStats(req, res) {
  try {
    const [
      totalFarmers,
      totalCases,
      pendingExpertReviews,
      outbreakData,
      diseaseDistribution,
      severityStats,
      recentCases,
    ] = await Promise.all([
      Farmer.countDocuments(),
      CropCase.countDocuments(),
      CropCase.countDocuments({ status: 'needs_expert' }),
      getOutbreakClusters({ days: 30 }),
      CropCase.aggregate([
        { $group: { _id: '$diseaseName', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 7 },
        { $project: { _id: 0, disease: '$_id', count: 1 } },
      ]),
      CropCase.aggregate([
        { $group: { _id: '$severity', count: { $sum: 1 } } },
        { $project: { _id: 0, severity: '$_id', count: 1 } },
      ]),
      CropCase.find()
        .populate('farmerId', 'name phone villageOrDistrict')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const activeOutbreakClusters = outbreakData.clusters.filter(
      (c) => c.isOutbreak
    ).length;

    return res.json({
      kpis: {
        totalFarmers,
        totalCases,
        pendingExpertReviews,
        activeOutbreakClusters,
      },
      diseaseDistribution,
      severityStats,
      recentCases,
    });
  } catch (error) {
    console.error('[Analytics] getOverviewStats error:', error.message);
    return res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
}

/**
 * GET /api/dashboard/outbreaks
 */
export async function getOutbreaks(req, res) {
  try {
    const { days = 30, crop = '', disease = '' } = req.query;
    const data = await getOutbreakClusters({ days, crop, disease });
    return res.json(data);
  } catch (error) {
    console.error('[Analytics] getOutbreaks error:', error.message);
    return res.status(500).json({ error: 'Failed to load outbreak map data.' });
  }
}

/**
 * POST /api/dashboard/outbreaks/alert
 */
export async function sendOutbreakAlert(req, res) {
  try {
    const { latitude, longitude, cropName, diseaseName, customMessage } = req.body || {};
    if (latitude === undefined || longitude === undefined || !diseaseName) {
      return res
        .status(400)
        .json({ error: 'latitude, longitude, and diseaseName are required.' });
    }

    const result = await broadcastPreventiveAlert({
      latitude,
      longitude,
      cropName: cropName || 'Crop',
      diseaseName,
      customMessage,
    });

    return res.json({
      message: `Preventive alert processed for ${result.matchedFarmers} farmers within 15 km.`,
      ...result,
    });
  } catch (error) {
    console.error('[Analytics] sendOutbreakAlert error:', error.message);
    return res.status(500).json({ error: 'Failed to broadcast outbreak alert.' });
  }
}

/**
 * GET /api/dashboard/farmers
 */
export async function getFarmersDirectory(req, res) {
  try {
    const { search = '' } = req.query;
    const filter = search
      ? {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
            { villageOrDistrict: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    const farmers = await Farmer.find(filter).sort({ updatedAt: -1 }).limit(100).lean();
    const farmerIds = farmers.map((f) => f._id);

    const caseCounts = await CropCase.aggregate([
      { $match: { farmerId: { $in: farmerIds } } },
      { $group: { _id: '$farmerId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(caseCounts.map((c) => [String(c._id), c.count]));
    const enriched = farmers.map((f) => ({
      ...f,
      caseCount: countMap.get(String(f._id)) || 0,
    }));

    return res.json({ farmers: enriched });
  } catch (error) {
    console.error('[Analytics] getFarmersDirectory error:', error.message);
    return res.status(500).json({ error: 'Failed to fetch farmers.' });
  }
}

/**
 * GET /api/dashboard/farmers/:id/history
 */
export async function getFarmerHistory(req, res) {
  try {
    const { id } = req.params;
    const [farmer, cases, messages] = await Promise.all([
      Farmer.findById(id).lean(),
      CropCase.find({ farmerId: id }).sort({ createdAt: -1 }).lean(),
      MessageLog.find({ farmerId: id }).sort({ timestamp: -1 }).limit(40).lean(),
    ]);

    if (!farmer) {
      return res.status(404).json({ error: 'Farmer not found.' });
    }

    return res.json({ farmer, cases, messages: messages.reverse() });
  } catch (error) {
    console.error('[Analytics] getFarmerHistory error:', error.message);
    return res.status(500).json({ error: 'Failed to load farmer history.' });
  }
}

/**
 * GET /api/dashboard/expenses
 * Seasonal Kisan Khata ledger summary + entries across farmers.
 */
export async function getExpensesLedger(req, res) {
  try {
    const [expenses, byCategoryAgg] = await Promise.all([
      Expense.find()
        .populate('farmerId', 'name phone villageOrDistrict')
        .sort({ recordedAt: -1 })
        .limit(100)
        .lean(),
      Expense.aggregate([
        {
          $group: {
            _id: '$category',
            totalInr: { $sum: '$amountInr' },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalInr: -1 } },
        { $project: { _id: 0, category: '$_id', totalInr: 1, count: 1 } },
      ]),
    ]);

    const totalInr = byCategoryAgg.reduce((acc, row) => acc + row.totalInr, 0);
    return res.json({
      summary: {
        totalInr,
        totalEntries: expenses.length,
        byCategory: byCategoryAgg,
      },
      expenses,
    });
  } catch (error) {
    console.error('[Analytics] getExpensesLedger error:', error.message);
    return res.status(500).json({ error: 'Failed to load Kisan Khata ledger.' });
  }
}
