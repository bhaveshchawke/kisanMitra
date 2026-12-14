import axios from 'axios';

/**
 * Scan 72-hour hourly Open-Meteo data to find the best daylight spray windows
 * (morning 6-10 AM or late afternoon 4-6 PM with low rain, low wind, moderate temp).
 */
function findBestSpraySlots(hourly = {}) {
  const times = hourly.time || [];
  const rainProbs = hourly.precipitation_probability || [];
  const winds = hourly.wind_speed_10m || [];
  const temps = hourly.temperature_2m || [];

  const now = Date.now();
  const candidates = [];

  for (let i = 0; i < times.length; i += 1) {
    const iso = times[i];
    const dt = new Date(iso);
    if (dt.getTime() < now) continue;

    const hour = Number(iso.slice(11, 13));
    const isSprayHour = (hour >= 6 && hour <= 9) || (hour >= 16 && hour <= 18);
    if (!isSprayHour) continue;

    const rain = typeof rainProbs[i] === 'number' ? rainProbs[i] : 0;
    const wind = typeof winds[i] === 'number' ? winds[i] : 0;
    const temp = typeof temps[i] === 'number' ? temps[i] : 25;

    if (rain >= 30 || wind >= 20 || temp > 36) continue;

    const score = rain * 2 + wind * 1.5 + Math.max(0, temp - 28);
    candidates.push({ iso, dt, hour, rain, wind: Math.round(wind), temp: Math.round(temp), score });
  }

  candidates.sort((a, b) => a.score - b.score);

  const picked = [];
  const seenDays = new Set();
  for (const c of candidates) {
    const dayKey = `${c.iso.slice(0, 10)}_${c.hour < 12 ? 'AM' : 'PM'}`;
    if (seenDays.has(dayKey)) continue;
    seenDays.add(dayKey);

    const dayLabel = c.dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    const period = c.hour < 12 ? 'Subah (6:30-9:30 AM)' : 'Shaam (4:30-6:30 PM)';
    picked.push(`${dayLabel} ${period} — Temp ${c.temp}°C, Rain ${c.rain}%, Hawa ${c.wind} km/h`);
    if (picked.length === 2) break;
  }

  return picked;
}

/**
 * Fetch live weather + 72-hour forecast + best spray time slots from Open-Meteo
 * (free, no API key required).
 */
export async function getSprayAdvisory(latitude, longitude, locationLabel = '') {
  const url = 'https://api.open-meteo.com/v1/forecast';

  try {
    const response = await axios.get(url, {
      params: {
        latitude,
        longitude,
        current:
          'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m',
        hourly: 'temperature_2m,precipitation_probability,wind_speed_10m',
        daily: 'temperature_2m_max,temperature_2m_min',
        forecast_days: 3,
        timezone: 'auto',
      },
      timeout: 10000,
    });

    const current = response.data?.current || {};
    const hourly = response.data?.hourly || {};
    const daily = response.data?.daily || {};

    const currentTempC =
      typeof current.temperature_2m === 'number' ? Math.round(current.temperature_2m * 10) / 10 : null;
    const feelsLikeC =
      typeof current.apparent_temperature === 'number'
        ? Math.round(current.apparent_temperature * 10) / 10
        : null;
    const humidity =
      typeof current.relative_humidity_2m === 'number'
        ? Math.round(current.relative_humidity_2m)
        : null;
    const currentWindKmh =
      typeof current.wind_speed_10m === 'number' ? Math.round(current.wind_speed_10m) : null;

    const maxTempC =
      typeof daily.temperature_2m_max?.[0] === 'number'
        ? Math.round(daily.temperature_2m_max[0])
        : null;
    const minTempC =
      typeof daily.temperature_2m_min?.[0] === 'number'
        ? Math.round(daily.temperature_2m_min[0])
        : null;

    const rainProbs48 = (hourly.precipitation_probability || []).slice(0, 48).filter(
      (n) => typeof n === 'number'
    );
    const windSpeeds48 = (hourly.wind_speed_10m || []).slice(0, 48).filter(
      (n) => typeof n === 'number'
    );

    const rainProbabilityNext48h = rainProbs48.length ? Math.max(...rainProbs48) : 0;
    const windSpeedMax = windSpeeds48.length ? Math.round(Math.max(...windSpeeds48)) : 0;

    const heavyRain = rainProbabilityNext48h >= 50;
    const highWind = windSpeedMax >= 25;
    const safeToSpray = !heavyRain && !highWind;

    const bestSlots = findBestSpraySlots(hourly);
    const bestSpraySlotText = bestSlots.length
      ? `Best Spray Window: ${bestSlots[0]}`
      : 'Agle 72 ghante mein baarish/tez hawa ke kaaran mausam khulne ka intezar karein.';

    let advisoryText = '';
    if (heavyRain) {
      advisoryText = `⚠️ *Mausam Warning:* Agle 48 ghante mein baarish ki ${rainProbabilityNext48h}% sambhavna hai. Aaj spray MAT kijiye warna dawai beh jayegi.`;
    } else if (highWind) {
      advisoryText = `⚠️ *Tez Hawa Warning:* Hawa ki raftaar ${windSpeedMax} km/h tak ja sakti hai. Tez hawa mein spray na karein.`;
    } else {
      advisoryText = `✅ *Spray Mausam Safe Hai:* Agle 48 ghante mein baarish ka khatra kam hai (${rainProbabilityNext48h}%) aur hawa normal (max ${windSpeedMax} km/h) hai.`;
    }

    const placeHeader = locationLabel
      ? `🌤️ *Live Mausam Report — ${locationLabel}*`
      : `🌤️ *Live Mausam Report (${Number(latitude).toFixed(3)}, ${Number(longitude).toFixed(3)})*`;

    const detailedWeatherText = [
      placeHeader,
      currentTempC !== null
        ? `🌡️ *Abhi ka Temperature:* ${currentTempC}°C${feelsLikeC !== null ? ` (Feels like ${feelsLikeC}°C)` : ''}`
        : '',
      minTempC !== null && maxTempC !== null
        ? `📊 *Aaj Min / Max:* ${minTempC}°C / ${maxTempC}°C`
        : '',
      humidity !== null ? `💧 *Humidity (Nami):* ${humidity}%` : '',
      currentWindKmh !== null ? `💨 *Abhi Hawa:* ${currentWindKmh} km/h (48h max: ${windSpeedMax} km/h)` : '',
      `🌧️ *Agle 48h Baarish Chance:* ${rainProbabilityNext48h}%`,
      ``,
      advisoryText,
      bestSlots.length
        ? `\n⏰ *Agle 72h ke Best Spray Slots:*\n${bestSlots.map((s) => `• ${s}`).join('\n')}`
        : `\n⏰ ${bestSpraySlotText}`,
    ]
      .filter(Boolean)
      .join('\n');

    return {
      currentTempC,
      humidity,
      currentWindKmh,
      minTempC,
      maxTempC,
      rainProbabilityNext48h,
      windSpeedMax,
      safeToSpray,
      advisoryText,
      bestSpraySlotText,
      bestSlots,
      detailedWeatherText,
    };
  } catch (error) {
    console.error('[Weather] Open-Meteo error:', error.message);
    const fallback =
      'ℹ️ Mausam data abhi fetch nahi ho paya, kripya dhyan rakhein ki tez dhoop ya baarish ke waqt spray na karein.';
    return {
      currentTempC: null,
      humidity: null,
      currentWindKmh: null,
      minTempC: null,
      maxTempC: null,
      rainProbabilityNext48h: null,
      windSpeedMax: null,
      safeToSpray: true,
      advisoryText: fallback,
      bestSpraySlotText: 'Subah 6:30-9:30 AM ya Shaam 4:30-6:30 PM',
      bestSlots: [],
      detailedWeatherText: fallback,
    };
  }
}
