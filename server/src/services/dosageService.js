/**
 * Parse farmer's field size input (supports acre, ekad, bigha, hectare)
 * and compute exact 15L sprayer pump count, pesticide quantity, and INR cost range.
 */

const PUMPS_PER_ACRE = 10; // Standard 150L water / acre using 15L knapsack sprayer
const BIGHA_PER_ACRE = 1.6; // Standard default assumption (varies regionally)
const ACRES_PER_HECTARE = 2.471;

/**
 * Extract numeric land size and unit from free-form text.
 * @param {string} rawText
 * @returns {{ value: number, unit: 'acre'|'bigha'|'hectare', acres: number, assumptionNote: string } | null}
 */
export function parseLandSize(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;

  const text = rawText.toLowerCase().trim();
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;

  const value = parseFloat(match[1]);
  if (Number.isNaN(value) || value <= 0 || value > 5000) return null;

  if (text.includes('bigha') || text.includes('बीघा')) {
    const acres = Number((value / BIGHA_PER_ACRE).toFixed(2));
    return {
      value,
      unit: 'bigha',
      acres,
      assumptionNote: `(Standard 1 acre ≈ ${BIGHA_PER_ACRE} bigha ke hisaab se ${acres} acre)`,
    };
  }

  if (text.includes('hectare') || text.includes('ha') || text.includes('हेक्टेयर')) {
    const acres = Number((value * ACRES_PER_HECTARE).toFixed(2));
    return {
      value,
      unit: 'hectare',
      acres,
      assumptionNote: `(1 hectare ≈ 2.47 acre ke hisaab se ${acres} acre)`,
    };
  }

  return {
    value,
    unit: 'acre',
    acres: Number(value.toFixed(2)),
    assumptionNote: '',
  };
}

/**
 * Parse cost string like "300-450" or "350" into [min, max].
 */
function parseCostRange(costStr = '250-450') {
  const nums = String(costStr)
    .match(/\d+/g)
    ?.map((n) => parseInt(n, 10))
    .filter((n) => !Number.isNaN(n));

  if (!nums || nums.length === 0) return [250, 450];
  if (nums.length === 1) return [nums[0], Math.round(nums[0] * 1.25)];
  return [Math.min(nums[0], nums[1]), Math.max(nums[0], nums[1])];
}

/**
 * Build a WhatsApp-ready dosage & cost breakdown for a CropCase.
 * @param {string} rawLandText
 * @param {{ cropName?: string, diseaseName?: string, dosagePerAcreMl?: number, estimatedCostPerAcreInr?: string }} cropCase
 */
export function calculateDosageReply(rawLandText, cropCase = {}) {
  const parsed = parseLandSize(rawLandText);
  if (!parsed) {
    return {
      ok: false,
      reply:
        'Khet ka size samajh nahi aaya. Kripya sirf number aur unit likhein, jaise: *"2 acre"* ya *"3 bigha"*.',
    };
  }

  const dosagePerAcreMl = Number(cropCase.dosagePerAcreMl) > 0 ? Number(cropCase.dosagePerAcreMl) : 200;
  const totalPumps = Math.max(1, Math.round(parsed.acres * PUMPS_PER_ACRE));
  const totalWaterLitres = totalPumps * 15;
  const totalChemicalMl = Math.round(parsed.acres * dosagePerAcreMl);
  const mlPerPump = Math.round(totalChemicalMl / totalPumps);

  const [costMinPerAcre, costMaxPerAcre] = parseCostRange(cropCase.estimatedCostPerAcreInr);
  const totalCostMin = Math.round(parsed.acres * costMinPerAcre);
  const totalCostMax = Math.round(parsed.acres * costMaxPerAcre);

  const reply = [
    `🧮 *Khet Dawai & Pump Calculation*`,
    `📏 Area: *${parsed.value} ${parsed.unit}* ${parsed.assumptionNote}`,
    `🌿 Fasal / Rog: ${cropCase.cropName || 'Crop'} — ${cropCase.diseaseName || 'Treatment'}`,
    ``,
    `💧 *Paani & Tanki (15L Pump):*`,
    `• Kul *${totalPumps} pump* (${totalWaterLitres} Litre paani) lagega`,
    ``,
    `🧪 *Dawai ki Matra:*`,
    `• Kul dawai: *${totalChemicalMl} ml* (ya gram)`,
    `• Har 15L pump mein: *~${mlPerPump} ml* milayein`,
    ``,
    `💰 *Andazan Kharcha:* ₹${totalCostMin} – ₹${totalCostMax}`,
    ``,
    `💡 *Tip:* Spray se pehle patte ke niche bhi ache se chhidkav karein aur mask/gloves pehnein.`,
  ].join('\n');

  return {
    ok: true,
    acres: parsed.acres,
    reply,
  };
}
