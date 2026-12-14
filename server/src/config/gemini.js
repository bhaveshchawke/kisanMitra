import { GoogleGenAI } from '@google/genai';

let cachedClient = null;

/**
 * Return a lazily initialized GoogleGenAI client.
 * @returns {GoogleGenAI|null}
 */
export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

/**
 * Return configured Gemini model name with sensible default.
 * @returns {string}
 */
export function getGeminiModel() {
  return (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
}
