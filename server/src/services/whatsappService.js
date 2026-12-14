import axios from 'axios';

function getGraphBaseUrl() {
  const version = process.env.WHATSAPP_API_VERSION || 'v21.0';
  return `https://graph.facebook.com/${version}`;
}

function getAuthHeaders() {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function isConfigured() {
  return Boolean(
    process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
  );
}

/**
 * Send a plain text WhatsApp message via Meta Cloud API.
 */
export async function sendTextMessage(to, body) {
  if (!isConfigured()) {
    console.log(`[WhatsApp Mock -> ${to}] ${body}`);
    return { mocked: true };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/messages`;

  const response = await axios.post(
    url,
    {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { preview_url: false, body },
    },
    { headers: getAuthHeaders(), timeout: 15000 }
  );

  return response.data;
}

/**
 * Send an interactive quick-reply button message (max 3 buttons per Meta spec).
 */
export async function sendInteractiveButtons(to, bodyText, buttons = []) {
  if (!isConfigured()) {
    console.log(
      `[WhatsApp Interactive Mock -> ${to}] ${bodyText} | Buttons: ${buttons
        .map((b) => b.title)
        .join(', ')}`
    );
    return { mocked: true };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/messages`;

  const formattedButtons = buttons.slice(0, 3).map((btn) => ({
    type: 'reply',
    reply: {
      id: btn.id,
      title: String(btn.title).slice(0, 20),
    },
  }));

  const response = await axios.post(
    url,
    {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: bodyText },
        action: { buttons: formattedButtons },
      },
    },
    { headers: getAuthHeaders(), timeout: 15000 }
  );

  return response.data;
}

/**
 * Send an approved template message (required outside the 24-hour customer care window).
 */
export async function sendTemplateMessage(
  to,
  templateName,
  languageCode = 'en_US',
  components = []
) {
  if (!isConfigured()) {
    console.log(`[WhatsApp Template Mock -> ${to}] Template: ${templateName}`);
    return { mocked: true };
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(components.length ? { components } : {}),
    },
  };

  const response = await axios.post(url, payload, {
    headers: getAuthHeaders(),
    timeout: 15000,
  });

  return response.data;
}

/**
 * Download media binary buffer (image or .ogg voice note) from Meta Graph API.
 * @param {string} mediaId
 * @returns {Promise<{ buffer: Buffer, mimeType: string }>}
 */
export async function downloadMediaBuffer(mediaId) {
  if (!process.env.WHATSAPP_ACCESS_TOKEN) {
    throw new Error('WHATSAPP_ACCESS_TOKEN is not configured.');
  }

  const metaUrl = `${getGraphBaseUrl()}/${mediaId}`;
  const metaResp = await axios.get(metaUrl, {
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` },
    timeout: 15000,
  });

  const downloadUrl = metaResp.data?.url;
  const mimeType = metaResp.data?.mime_type || 'application/octet-stream';

  if (!downloadUrl) {
    throw new Error(`No download URL returned for media ID: ${mediaId}`);
  }

  const fileResp = await axios.get(downloadUrl, {
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` },
    responseType: 'arraybuffer',
    timeout: 30000,
  });

  return {
    buffer: Buffer.from(fileResp.data),
    mimeType,
  };
}

/**
 * Upload a media buffer (MP3 audio or PNG image) to Meta WhatsApp Cloud API.
 * @returns {Promise<string>} Uploaded media ID
 */
export async function uploadMediaBuffer(buffer, mimeType, filename = 'media.bin') {
  if (!isConfigured()) {
    throw new Error('WhatsApp credentials not configured.');
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/media`;

  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', mimeType);
  form.append('file', new Blob([buffer], { type: mimeType }), filename);

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
    },
    body: form,
  });

  const data = await resp.json();
  if (!resp.ok || !data?.id) {
    throw new Error(`Meta media upload failed: ${JSON.stringify(data)}`);
  }
  return data.id;
}

/**
 * Send a voice/audio reply on WhatsApp by uploading the MP3 buffer first.
 */
export async function sendAudioMessage(to, audioBuffer, mimeType = 'audio/mpeg') {
  if (!isConfigured()) {
    console.log(`[WhatsApp Audio Mock -> ${to}] (${audioBuffer.length} bytes)`);
    return { mocked: true };
  }

  const mediaId = await uploadMediaBuffer(audioBuffer, mimeType, 'krishimitra_reply.mp3');
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/messages`;

  const response = await axios.post(
    url,
    {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'audio',
      audio: { id: mediaId },
    },
    { headers: getAuthHeaders(), timeout: 15000 }
  );

  return response.data;
}

/**
 * Send an image buffer (e.g., Dawai Parchi prescription card) on WhatsApp.
 */
export async function sendImageMessage(to, imageBuffer, caption = '', mimeType = 'image/png') {
  if (!isConfigured()) {
    console.log(`[WhatsApp Image Mock -> ${to}] ${caption} (${imageBuffer.length} bytes)`);
    return { mocked: true };
  }

  const mediaId = await uploadMediaBuffer(imageBuffer, mimeType, 'dawai_parchi.png');
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/messages`;

  const response = await axios.post(
    url,
    {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'image',
      image: {
        id: mediaId,
        ...(caption ? { caption } : {}),
      },
    },
    { headers: getAuthHeaders(), timeout: 15000 }
  );

  return response.data;
}

/**
 * Mark an incoming WhatsApp message as read (best-effort).
 */
export async function markMessageAsRead(messageId) {
  if (!isConfigured() || !messageId) return;
  try {
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    await axios.post(
      `${getGraphBaseUrl()}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
      },
      { headers: getAuthHeaders(), timeout: 8000 }
    );
  } catch {
    // Non-critical; ignore read-receipt errors
  }
}
