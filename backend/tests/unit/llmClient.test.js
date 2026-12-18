import { describe, it, expect, afterEach, vi } from 'vitest';
import { z } from 'zod';
import { generateStructuredJson } from '../../src/services/llmClient.js';

describe('llmClient unit tests', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('throws 502 LLM_PROVIDER_ERROR when LLM_API_KEY is missing', async () => {
    process.env.LLM_PROVIDER = 'openai';
    process.env.LLM_BASE_URL = 'https://api.openai.com/v1';
    process.env.LLM_API_KEY = '';

    await expect(
      generateStructuredJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: z.object({ ok: z.boolean() })
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'LLM_PROVIDER_ERROR'
    });
  });

  it('strips markdown JSON fences and validates structured output from OpenAI-compatible provider', async () => {
    process.env.LLM_PROVIDER = 'openai';
    process.env.LLM_BASE_URL = 'https://api.openai.com/v1';
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_MODEL = 'gpt-4o-mini';

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: '```json\n{"headline":"Matcha Boost","score":90}\n```'
            }
          }
        ]
      })
    });

    const result = await generateStructuredJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: z.object({ headline: z.string(), score: z.number() })
    });

    expect(result.modelName).toBe('openai:gpt-4o-mini');
    expect(result.data).toEqual({ headline: 'Matcha Boost', score: 90 });
  });

  it('supports Gemini provider format cleanly', async () => {
    process.env.LLM_PROVIDER = 'gemini';
    process.env.LLM_API_KEY = 'gem-test-key';
    process.env.LLM_MODEL = 'gemini-2.5-flash';

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ headline: 'Gemini Ready' }) }]
            }
          }
        ]
      })
    });

    const result = await generateStructuredJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: z.object({ headline: z.string() })
    });

    expect(result.modelName).toBe('gemini:gemini-2.5-flash');
    expect(result.data.headline).toBe('Gemini Ready');
  });
});
