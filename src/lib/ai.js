import { GoogleGenAI } from '@google/genai';

const MODEL_ID = 'gemini-3.8-flash';

const apiKey =
  import.meta.env.VITE_GEMINI_API_KEY ||
  (typeof process !== 'undefined' && process.env ? process.env.GEMINI_API_KEY : '') ||
  '';

if (!apiKey) {
  console.warn(
    '[Madlen] Environment variable VITE_GEMINI_API_KEY (or GEMINI_API_KEY) is not set. Configure it in Vercel Project Settings before running AI tasks.'
  );
}

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

function ensureClient() {
  if (!ai) {
    throw new Error(
      'The Madlen assistant service is not configured for this deployment. Please contact your site administrator.'
    );
  }
  return ai;
}

function handleSdkError(err) {
  const msg = String(err?.message || 'Unexpected service error');
  if (/429|RESOURCE_EXHAUSTED|quota|rate/i.test(msg)) {
    return new Error('High demand right now—please wait a moment and try again.');
  }
  if (/401|403|API_KEY_INVALID|permission/i.test(msg)) {
    return new Error('Service authentication failed. Please check the deployment configuration.');
  }
  return new Error(`Unable to complete the request: ${msg}`);
}

export async function generateStructured({ systemInstruction, prompt, responseSchema }) {
  const client = ensureClient();
  try {
    const response = await client.models.generateContent({
      model: MODEL_ID,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema
      }
    });
    const text = response.text;
    if (!text) {
      throw new Error('The service returned an empty response. Please try again.');
    }
    return JSON.parse(text);
  } catch (err) {
    throw handleSdkError(err);
  }
}

export async function generateText({ systemInstruction, prompt }) {
  const client = ensureClient();
  try {
    const response = await client.models.generateContent({
      model: MODEL_ID,
      contents: prompt,
      config: { systemInstruction }
    });
    const text = response.text;
    if (!text) {
      throw new Error('The service returned an empty response. Please try again.');
    }
    return text;
  } catch (err) {
    throw handleSdkError(err);
  }
}
