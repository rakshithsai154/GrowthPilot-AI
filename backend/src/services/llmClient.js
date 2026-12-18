import { env } from '../config/env.js';
import { AppError } from '../utils/response.js';

export function getLlmConfig() {
  return {
    provider: (process.env.LLM_PROVIDER || env.LLM_PROVIDER || 'openai').toLowerCase(),
    baseUrl: (process.env.LLM_BASE_URL || env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    apiKey: process.env.LLM_API_KEY ?? env.LLM_API_KEY ?? '',
    model: process.env.LLM_MODEL || env.LLM_MODEL || 'gpt-4o-mini',
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS || env.LLM_TIMEOUT_MS || 30000)
  };
}

export function isLlmConfigured() {
  const cfg = getLlmConfig();
  if (cfg.provider === 'openai' && cfg.baseUrl.includes('localhost')) {
    return true;
  }
  return Boolean(cfg.apiKey && cfg.apiKey.trim());
}

function extractJsonText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response from LLM provider');
  }
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

async function callOpenAiCompatible(cfg, systemPrompt, userPrompt, temperature) {
  const headers = {
    'Content-Type': 'application/json'
  };
  if (cfg.apiKey) {
    headers.Authorization = `Bearer ${cfg.apiKey}`;
  }

  const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(cfg.timeoutMs),
    body: JSON.stringify({
      model: cfg.model,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Provider HTTP ${response.status}: ${errBody.slice(0, 300)}`);
  }

  const json = await response.json();
  const content = json?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Provider returned no completion message content');
  }
  return content;
}

async function callGemini(cfg, systemPrompt, userPrompt, temperature) {
  const base =
    process.env.LLM_BASE_URL && !process.env.LLM_BASE_URL.includes('openai.com')
      ? cfg.baseUrl
      : 'https://generativelanguage.googleapis.com/v1beta';

  const url = `${base}/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(cfg.timeoutMs),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Gemini HTTP ${response.status}: ${errBody.slice(0, 300)}`);
  }

  const json = await response.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini returned no candidate text');
  }
  return text;
}

async function callAnthropic(cfg, systemPrompt, userPrompt, temperature) {
  const base =
    process.env.LLM_BASE_URL && !process.env.LLM_BASE_URL.includes('openai.com')
      ? cfg.baseUrl
      : 'https://api.anthropic.com/v1';

  const response = await fetch(`${base}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01'
    },
    signal: AbortSignal.timeout(cfg.timeoutMs),
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: 2048,
      temperature,
      system: `${systemPrompt}\nRespond with valid JSON only.`,
      messages: [{ role: 'user', content: userPrompt }]
    })
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Anthropic HTTP ${response.status}: ${errBody.slice(0, 300)}`);
  }

  const json = await response.json();
  const text = json?.content?.[0]?.text;
  if (!text) {
    throw new Error('Anthropic returned no text content');
  }
  return text;
}

/**
 * Generates structured JSON using the configured LLM provider and validates it with Zod.
 * @param {{ systemPrompt: string, userPrompt: string, schema: import('zod').ZodTypeAny, temperature?: number }} opts
 */
export async function generateStructuredJson({ systemPrompt, userPrompt, schema, temperature = 0.3 }) {
  const cfg = getLlmConfig();

  if (!isLlmConfigured()) {
    throw new AppError(
      502,
      'LLM_PROVIDER_ERROR',
      'LLM provider is not configured. Set LLM_PROVIDER, LLM_MODEL, and LLM_API_KEY in backend/.env.',
      [{ field: 'LLM_API_KEY', issue: 'Missing API key in backend environment configuration' }]
    );
  }

  let rawResponseText;
  try {
    if (cfg.provider === 'gemini') {
      rawResponseText = await callGemini(cfg, systemPrompt, userPrompt, temperature);
    } else if (cfg.provider === 'anthropic') {
      rawResponseText = await callAnthropic(cfg, systemPrompt, userPrompt, temperature);
    } else {
      rawResponseText = await callOpenAiCompatible(cfg, systemPrompt, userPrompt, temperature);
    }
  } catch (err) {
    throw new AppError(
      502,
      'LLM_PROVIDER_ERROR',
      `Failed to contact LLM provider (${cfg.provider}/${cfg.model}): ${err.message}`,
      []
    );
  }

  let parsedJson;
  try {
    const cleaned = extractJsonText(rawResponseText);
    parsedJson = JSON.parse(cleaned);
  } catch (err) {
    throw new AppError(
      502,
      'LLM_PROVIDER_ERROR',
      `AI service returned malformed JSON: ${err.message}`,
      []
    );
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      502,
      'LLM_PROVIDER_ERROR',
      'AI analysis service failed to return a valid structured insight payload',
      validated.error.errors.slice(0, 5).map((issue) => ({
        field: issue.path.join('.') || 'response',
        issue: issue.message
      }))
    );
  }

  return {
    data: validated.data,
    modelName: `${cfg.provider}:${cfg.model}`
  };
}
