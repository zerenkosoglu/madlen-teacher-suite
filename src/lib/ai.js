import { GoogleGenAI } from '@google/genai';

const MODELS = ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];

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

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function isTransientOverload(err) {
  const msg = String(err?.message || '');
  return /503|UNAVAILABLE|high demand|overloaded|DEADLINE_EXCEEDED|504/i.test(msg);
}

function handleSdkError(err) {
  const msg = String(err?.message || 'Unexpected service error');
  if (isTransientOverload(err)) {
    return new Error(
      'The assistant service is experiencing temporary high demand. Please wait a few seconds and try again.'
    );
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate/i.test(msg)) {
    return new Error('Usage limit reached for now—please wait a moment and try again.');
  }
  if (/401|403|API_KEY_INVALID|permission/i.test(msg)) {
    return new Error('Service authentication failed. Please check the deployment configuration.');
  }
  return new Error('Unable to complete the request right now. Please try again shortly.');
}

async function runWithFallback(buildRequest) {
  const client = ensureClient();
  let lastErr = null;

  for (let i = 0; i < MODELS.length; i++) {
    const model = MODELS[i];
    try {
      return await client.models.generateContent(buildRequest(model));
    } catch (err) {
      lastErr = err;
      if (!isTransientOverload(err) || i === MODELS.length - 1) {
        break;
      }
      await sleep(700 * (i + 1));
    }
  }

  throw handleSdkError(lastErr);
}

export async function generateStructured({ systemInstruction, prompt, responseSchema }) {
  try {
    const response = await runWithFallback(model => ({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema
      }
    }));
    const text = response.text;
    if (!text) {
      throw new Error('The service returned an empty response. Please try again.');
    }
    return JSON.parse(text);
  } catch (err) {
    if (err instanceof Error && !/503|429|401|403|UNAVAILABLE/.test(err.message)) {
      throw err;
    }
    throw handleSdkError(err);
  }
}

export async function generateText({ systemInstruction, prompt }) {
  try {
    const response = await runWithFallback(model => ({
      model,
      contents: prompt,
      config: { systemInstruction }
    }));
    const text = response.text;
    if (!text) {
      throw new Error('The service returned an empty response. Please try again.');
    }
    return text;
  } catch (err) {
    if (err instanceof Error && !/503|429|401|403|UNAVAILABLE/.test(err.message)) {
      throw err;
    }
    throw handleSdkError(err);
  }
}
