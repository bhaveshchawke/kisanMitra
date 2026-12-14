import googleTTS from 'google-tts-api';

/**
 * Strip WhatsApp markdown symbols and emojis so TTS reads smoothly.
 */
function cleanForSpeech(text = '') {
  return String(text)
    .replace(/[*_`~]/g, '')
    .replace(/[🌱🌿🔬📋🧪💧💰💡📍⚠️✅🚨❓🧮👨‍🌾🩺🎙️🌤️🌡️📊💨🌧️📸🙏🌾]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700);
}

/**
 * Generate an MP3 audio Buffer for Hinglish/Hindi farmer replies.
 * @param {string} rawText
 * @param {'hi'|'en'} lang
 * @returns {Promise<Buffer|null>}
 */
export async function textToSpeechBuffer(rawText, lang = 'hi') {
  const cleaned = cleanForSpeech(rawText);
  if (!cleaned) return null;

  try {
    const chunks = await googleTTS.getAllAudioBase64(cleaned, {
      lang,
      slow: false,
      host: 'https://translate.google.com',
      timeout: 12000,
    });

    const buffers = chunks.map((item) => Buffer.from(item.base64, 'base64'));
    return Buffer.concat(buffers);
  } catch (error) {
    console.error('[TTS] Audio generation failed:', error.message);
    return null;
  }
}
