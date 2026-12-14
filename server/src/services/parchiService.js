import { createRequire } from 'module';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const FONT_FILES = [
  require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),
  require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'),
];

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text = '', maxChars = 54, maxLines = 3) {
  const words = String(text || '—').trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, maxChars - 3) + '...';
  }
  return lines;
}

function renderTspans(lines, x, startY, lineHeight = 22) {
  return lines
    .map(
      (line, idx) =>
        `<tspan x="${x}" y="${startY + idx * lineHeight}">${escapeXml(line)}</tspan>`
    )
    .join('');
}

/**
 * Render a clean, high-resolution KrishiMitra "Dawai Parchi" Prescription Card (PNG Buffer)
 * styled in the editorial botanical palette (#DCE0D5, #C7EC6B, #132211).
 */
export function generateDawaiParchiPng({ farmer, cropCase, weather }) {
  const dateStr = new Date(cropCase?.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const caseShortId = String(cropCase?._id || 'KM-LIVE').slice(-6).toUpperCase();
  const farmerName = farmer?.name || 'Kisan Mitr';
  const region = cropCase?.regionLabel || farmer?.villageOrDistrict || 'India';
  const cropName = cropCase?.cropName || 'Crop';
  const diseaseName = cropCase?.diseaseName || 'Diagnosis';
  const confidence = `${cropCase?.confidenceScore ?? 0}%`;
  const statusLabel =
    cropCase?.status === 'expert_resolved' ? 'EXPERT VERIFIED' : 'AI VERIFIED';

  const organicLines = wrapLines(cropCase?.organicRemedy, 56, 3);
  const chemicalText = cropCase?.expertReply || cropCase?.chemicalRemedy || 'Consult Agri-Expert';
  const chemicalLines = wrapLines(chemicalText, 56, 3);

  const dosageText = cropCase?.landSizeInAcres
    ? `${cropCase.landSizeInAcres} Acre — ${Math.round(cropCase.landSizeInAcres * 10)} Pumps (15L) | ${Math.round(cropCase.landSizeInAcres * (cropCase.dosagePerAcreMl || 200))} ml total`
    : `${cropCase?.dosagePerAcreMl || 200} ml/acre (10 Pumps x 15L) | Est. Rs. ${cropCase?.estimatedCostPerAcreInr || '250-450'}/acre`;
  const dosageLines = wrapLines(dosageText, 56, 2);

  const sprayWindow =
    weather?.bestSpraySlotText ||
    weather?.advisoryText ||
    'Subah 6:00-9:30 AM ya Shaam 4:30-6:00 PM (jab baarish na ho)';
  const sprayLines = wrapLines(sprayWindow.replace(/[*✅⚠️🌤️]/g, ''), 56, 2);

  const svg = `
<svg width="900" height="1080" viewBox="0 0 900 1080" xmlns="http://www.w3.org/2000/svg">
  <rect width="900" height="1080" fill="#DCE0D5"/>

  <!-- Top Forest Header Bar -->
  <rect x="36" y="36" width="828" height="122" fill="#132211"/>
  <text x="68" y="88" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="700" fill="#C7EC6B">KRISHIMITRA AI — DAWAI PARCHI</text>
  <text x="68" y="124" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" fill="#DCE0D5">WhatsApp Crop Doctor Prescription  |  Case #${escapeXml(caseShortId)}  |  ${escapeXml(dateStr)}</text>

  <!-- Farmer & Crop Summary Strip -->
  <rect x="36" y="176" width="828" height="145" fill="#EAECE4" stroke="#132211" stroke-width="2"/>
  <text x="64" y="212" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#132211">KISAN / REGION</text>
  <text x="64" y="242" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#132211">${escapeXml(farmerName)}</text>
  <text x="64" y="270" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" fill="#2D3F29">${escapeXml(region)} (${escapeXml(farmer?.phone || '')})</text>

  <line x1="450" y1="194" x2="450" y2="304" stroke="#132211" stroke-width="1.5"/>

  <text x="480" y="212" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#132211">FASAL &amp; BIMARI (${escapeXml(statusLabel)}: ${escapeXml(confidence)})</text>
  <text x="480" y="244" font-family="DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="700" fill="#132211">${escapeXml(cropName)}</text>
  <text x="480" y="274" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" font-weight="700" fill="#B91C1C">${escapeXml(diseaseName.slice(0, 34))}</text>

  <!-- Chartreuse Lime Main Prescription Box -->
  <rect x="36" y="340" width="828" height="330" fill="#C7EC6B" stroke="#132211" stroke-width="2"/>
  <text x="64" y="382" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#132211">1. DESI / ORGANIC UPAY</text>
  <text font-family="DejaVu Sans, Arial, sans-serif" font-size="19" fill="#132211">
    ${renderTspans(organicLines, 64, 414, 26)}
  </text>

  <line x1="64" y1="504" x2="836" y2="504" stroke="#132211" stroke-width="1.5"/>

  <text x="64" y="538" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#132211">2. CHEMICAL / EXPERT UPAY</text>
  <text font-family="DejaVu Sans, Arial, sans-serif" font-size="19" fill="#132211">
    ${renderTspans(chemicalLines, 64, 570, 26)}
  </text>

  <!-- Dosage & Pump Box -->
  <rect x="36" y="690" width="828" height="125" fill="#EAECE4" stroke="#132211" stroke-width="2"/>
  <text x="64" y="726" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#132211">3. KHET DOSAGE &amp; 15L SPRAYER PUMP MATRA</text>
  <text font-family="DejaVu Sans, Arial, sans-serif" font-size="19" font-weight="700" fill="#132211">
    ${renderTspans(dosageLines, 64, 758, 26)}
  </text>

  <!-- Best Spray Window Box -->
  <rect x="36" y="834" width="828" height="125" fill="#EAECE4" stroke="#132211" stroke-width="2"/>
  <text x="64" y="870" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="700" fill="#132211">4. MAUSAM KE HISAAB SE BEST SPRAY SAMAY</text>
  <text font-family="DejaVu Sans, Arial, sans-serif" font-size="18" fill="#132211">
    ${renderTspans(sprayLines, 64, 902, 26)}
  </text>

  <!-- Footer -->
  <rect x="36" y="980" width="828" height="64" fill="#132211"/>
  <text x="64" y="1018" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" fill="#C7EC6B">KrishiMitra Crop Doctor — Developed by Bhavesh Chawke</text>
  <text x="836" y="1018" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" fill="#DCE0D5">Show at Krishi Kendra</text>
</svg>`.trim();

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 900 },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'DejaVu Sans',
    },
  });
  return resvg.render().asPng();
}
