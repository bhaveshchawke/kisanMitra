import axios from 'axios';

const AGMARKNET_RESOURCE_URL =
  'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';
const DEFAULT_PUBLIC_DATA_GOV_KEY =
  '579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b';

const COMMODITY_ALIASES = [
  { keywords: ['gehun', 'gehu', 'wheat'], agmarknet: 'Wheat' },
  { keywords: ['soybean', 'soyabean', 'soya'], agmarknet: 'Soyabean' },
  { keywords: ['tamatar', 'tomato'], agmarknet: 'Tomato' },
  { keywords: ['pyaz', 'pyaj', 'onion'], agmarknet: 'Onion' },
  { keywords: ['aloo', 'alu', 'potato'], agmarknet: 'Potato' },
  { keywords: ['chana', 'gram'], agmarknet: 'Bengal Gram(Gram)(Whole)' },
  { keywords: ['kapas', 'cotton'], agmarknet: 'Cotton' },
  { keywords: ['dhan', 'paddy', 'chawal', 'rice'], agmarknet: 'Paddy(Common)' },
  { keywords: ['makka', 'maize', 'corn'], agmarknet: 'Maize' },
  { keywords: ['sarson', 'mustard', 'rai'], agmarknet: 'Mustard' },
  { keywords: ['lahsun', 'garlic'], agmarknet: 'Garlic' },
  { keywords: ['mirch', 'chilli', 'chillies'], agmarknet: 'Green Chilli' },
  { keywords: ['moong', 'mung'], agmarknet: 'Green Gram (Moong)(Whole)' },
  { keywords: ['tuar', 'arhar', 'tur'], agmarknet: 'Arhar (Tur/Red Gram)(Whole)' },
];

export function isMandiQuery(text = '') {
  return /\b(mandi|bhav|rate|price|kimat|daam|bajar|bazaar)\b/i.test(text);
}

function detectCommodity(text = '') {
  const lower = text.toLowerCase();
  for (const item of COMMODITY_ALIASES) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.agmarknet;
    }
  }
  return '';
}

/**
 * Reverse geocode [latitude, longitude] via OpenStreetMap Nominatim to resolve State & District.
 */
async function resolveDistrictAndState(latitude, longitude) {
  try {
    const resp = await axios.get('https://nominatim.openstreetmap.org/reverse', {
      params: { lat: latitude, lon: longitude, format: 'json' },
      headers: { 'User-Agent': 'KrishiMitraCropDoctor/1.0' },
      timeout: 7000,
    });
    const addr = resp.data?.address || {};
    const district = (addr.state_district || addr.city || addr.county || '')
      .replace(/\s+District$/i, '')
      .trim();
    const state = (addr.state || '').trim();
    return { district, state };
  } catch {
    return { district: '', state: '' };
  }
}

async function queryAgmarknet(filters = {}, limit = 6) {
  const apiKey = process.env.DATA_GOV_API_KEY || DEFAULT_PUBLIC_DATA_GOV_KEY;
  const params = {
    'api-key': apiKey,
    format: 'json',
    limit,
  };
  for (const [k, v] of Object.entries(filters)) {
    if (v) params[`filters[${k}]`] = v;
  }

  const resp = await axios.get(AGMARKNET_RESOURCE_URL, { params, timeout: 10000 });
  return resp.data?.records || [];
}

/**
 * Fetch live Indian Mandi prices from Government Agmarknet (data.gov.in)
 * tailored to the farmer's pinned location and asked commodity.
 */
export async function getLiveMandiReply(farmer, rawText = '') {
  const commodity = detectCommodity(rawText);
  let state = '';
  let district = '';

  if (farmer.location?.coordinates?.length === 2) {
    const [lng, lat] = farmer.location.coordinates;
    const geo = await resolveDistrictAndState(lat, lng);
    state = geo.state;
    district = geo.district;
  }

  try {
    let records = [];

    if (state && district && commodity) {
      records = await queryAgmarknet({ state, district, commodity }, 5);
    }
    if (!records.length && state && commodity) {
      records = await queryAgmarknet({ state, commodity }, 5);
    }
    if (!records.length && state && district) {
      records = await queryAgmarknet({ state, district }, 6);
    }
    if (!records.length && state) {
      records = await queryAgmarknet({ state }, 6);
    }
    if (!records.length && commodity) {
      records = await queryAgmarknet({ commodity }, 6);
    }
    if (!records.length) {
      records = await queryAgmarknet({}, 6);
    }

    if (!records.length) {
      return 'ℹ️ Abhi Mandi server par naye rates uplabdh nahi hain. Kripya thodi der baad try karein ya crop ka naam saaf likhein (jaise: *"Indore gehun mandi bhav"*).';
    }

    const headerRegion = district || state || 'India';
    const lines = records.slice(0, 5).map(
      (r) =>
        `• *${r.commodity}* (${r.market}, ${r.district})\n  Min ₹${r.min_price} | Max ₹${r.max_price} | *Modal ₹${r.modal_price}/Qtl* (${r.arrival_date})`
    );

    return [
      `🏪 *Live Mandi Bhav — ${headerRegion}*`,
      commodity ? `🌾 Fasal Filter: *${commodity}*` : '',
      ``,
      ...lines,
      ``,
      `💡 Kisi khaas fasal ka rate jaanne ke liye likhein: *"Soybean mandi bhav"* ya *"Gehun bhav"*.`,
    ]
      .filter(Boolean)
      .join('\n');
  } catch (error) {
    console.error('[Mandi] Agmarknet API error:', error.message);
    return 'ℹ️ Live Mandi server abhi busy hai. Kripya thodi der baad dubara *"mandi bhav"* likh kar check karein.';
  }
}
