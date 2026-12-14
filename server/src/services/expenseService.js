import Expense from '../models/Expense.js';

const CATEGORY_MAP = [
  { key: 'dawai', label: 'Dawai / Spray', keywords: ['dawai', 'dawa', 'spray', 'pesticide', 'fungicide'] },
  { key: 'khad', label: 'Khad / Urea / DAP', keywords: ['khad', 'urea', 'dap', 'npk', 'fertilizer', 'potash'] },
  { key: 'beej', label: 'Beej (Seeds)', keywords: ['beej', 'seed', 'seeds'] },
  { key: 'mazdoori', label: 'Mazdoori / Labour', keywords: ['mazdoori', 'majduri', 'labour', 'labor', 'katai'] },
  { key: 'sinchai', label: 'Sinchai / Diesel / Bijli', keywords: ['sinchai', 'paani', 'pani', 'diesel', 'tractor', 'jutaai'] },
];

function detectCategory(text) {
  const lower = text.toLowerCase();
  for (const item of CATEGORY_MAP) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.key;
    }
  }
  return 'other';
}

export function isExpenseLogMessage(text = '') {
  const lower = text.trim().toLowerCase();
  const hasAmount = /\b\d{2,6}\b/.test(lower);
  const hasKeyword =
    /(kharcha|kharch|hisaab|hisab|rupay|rs|inr|dawai|dawa|khad|urea|dap|beej|mazdoori|majduri|sinchai|tractor|diesel)/i.test(
      lower
    );
  return hasAmount && hasKeyword;
}

export function isExpenseSummaryQuery(text = '') {
  const lower = text.trim().toLowerCase();
  return /(khata|hisaab|hisab|kharcha dikhao|total kharcha|kul kharcha|expense|ledger)/i.test(
    lower
  ) && !/\b\d{2,6}\b/.test(lower);
}

/**
 * Parse a Hinglish expense entry like "dawai 650" or "khad 1800", save to MongoDB,
 * and return farmer's updated total.
 */
export async function recordFarmerExpense(farmer, rawText, cropName = 'General') {
  const match = rawText.match(/(\d{2,6}(?:\.\d{1,2})?)/);
  const amountInr = match ? Math.round(Number(match[1])) : 0;

  if (!amountInr || amountInr <= 0) {
    return 'Kharcha save karne ke liye sahi rashi likhein, jaise: *"dawai 650"* ya *"khad 1800"*.';
  }

  const category = detectCategory(rawText);
  await Expense.create({
    farmerId: farmer._id,
    category,
    amountInr,
    cropName: cropName || 'General',
    note: rawText.trim(),
  });

  const allExpenses = await Expense.find({ farmerId: farmer._id }).lean();
  const totalInr = allExpenses.reduce((sum, item) => sum + item.amountInr, 0);

  return [
    `📒 *Kisan Khata — Kharcha Save Ho Gaya!*`,
    `• Category: *${category.toUpperCase()}* (${cropName || 'General'})`,
    `• Aaj ki Entry: *₹${amountInr}*`,
    `• Kul Season Kharcha: *₹${totalInr}* (${allExpenses.length} entries)`,
    ``,
    `💡 Poora hisaab dekhne ke liye *"khata dikhao"* likh kar bhejein.`,
  ].join('\n');
}

/**
 * Return category-wise Kisan Khata summary for a farmer.
 */
export async function getFarmerExpenseSummary(farmer) {
  const expenses = await Expense.find({ farmerId: farmer._id })
    .sort({ recordedAt: -1 })
    .limit(50)
    .lean();

  if (!expenses.length) {
    return [
      `📒 *Aapka Kisan Khata abhi khali hai.*`,
      `Kharcha note karne ke liye bas likh kar bhejein:`,
      `• *"dawai 650"*`,
      `• *"khad 1800"*`,
      `• *"beej 2400"*`,
    ].join('\n');
  }

  const byCategory = {};
  let totalInr = 0;
  for (const e of expenses) {
    totalInr += e.amountInr;
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amountInr;
  }

  const breakdown = Object.entries(byCategory)
    .map(([cat, amt]) => `• ${cat.toUpperCase()}: ₹${amt}`)
    .join('\n');

  const recent = expenses
    .slice(0, 3)
    .map((e) => `  - ₹${e.amountInr} (${e.note})`)
    .join('\n');

  return [
    `📒 *Aapka Kisan Khata Summary*`,
    `💰 *Kul Kharcha:* ₹${totalInr} (${expenses.length} entries)`,
    ``,
    `*Category Hisaab:*`,
    breakdown,
    ``,
    `*Aakhri Entries:*`,
    recent,
  ].join('\n');
}
