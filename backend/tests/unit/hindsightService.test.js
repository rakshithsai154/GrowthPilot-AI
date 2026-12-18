import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import * as authService from '../../src/services/authService.js';
import * as businessService from '../../src/services/businessService.js';
import * as hindsightService from '../../src/services/hindsightService.js';

describe('hindsightService unit tests', () => {
  let biz1;
  let biz2;
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    setupTestDb();
    const { user: u1 } = await authService.registerUser({
      name: 'Owner 1',
      email: 'hs1@biz.com',
      password: 'Password123!'
    });
    biz1 = businessService.createBusiness(u1.id, { name: 'Cafe One', category: 'Food' });

    const { user: u2 } = await authService.registerUser({
      name: 'Owner 2',
      email: 'hs2@biz.com',
      password: 'Password123!'
    });
    biz2 = businessService.createBusiness(u2.id, { name: 'Shop Two', category: 'Retail' });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    hindsightService.setHindsightClientFactory(null);
    vi.restoreAllMocks();
    teardownTestDb();
  });

  it('honestly marks retain as skipped_offline when HINDSIGHT_API_URL is unconfigured and isolates fallback per business', async () => {
    process.env.HINDSIGHT_API_URL = '';

    const ret = await hindsightService.retainMemory(biz1, {
      sourceType: 'manual_note',
      content: 'WhatsApp VIP broadcast converted 2.5x higher than feed posts.',
      tags: ['whatsapp']
    });

    expect(ret.status).toBe('skipped_offline');
    expect(ret.retained).toBe(false);
    expect(ret.fallbackUsed).toBe(true);
    expect(ret.bankId).toBe(`gp-business-${biz1.id}`);

    // Business 1 recalls its note; Business 2 sees 0 memories
    const recall1 = await hindsightService.recallMemories(biz1, { query: 'WhatsApp VIP', limit: 5 });
    expect(recall1.source).toBe('sqlite_fallback');
    expect(recall1.fallbackUsed).toBe(true);
    expect(recall1.memories.length).toBe(1);

    const recall2 = await hindsightService.recallMemories(biz2, { query: 'WhatsApp VIP', limit: 5 });
    expect(recall2.memories).toHaveLength(0);
  });

  it('calls official HindsightClient methods with isolated bankId when configured', async () => {
    process.env.HINDSIGHT_API_URL = 'http://localhost:8888';
    process.env.HINDSIGHT_API_KEY = 'hs-key';

    const mockClient = {
      createBank: vi.fn().mockResolvedValue({}),
      retain: vi.fn().mockResolvedValue({ success: true }),
      recall: vi.fn().mockResolvedValue({
        results: [{ id: 'm1', text: '4:5 warm posters drove high saves.', type: 'experience' }]
      }),
      reflect: vi.fn().mockResolvedValue({
        text: 'WhatsApp VIP + 4:5 posters outperform generic discounts.',
        based_on: { memories: [{ text: '4:5 warm posters drove high saves.', type: 'experience' }] }
      })
    };

    hindsightService.setHindsightClientFactory(() => mockClient);

    const ret = await hindsightService.retainMemory(biz1, {
      sourceType: 'campaign_result',
      content: 'Holiday campaign generated 350% ROI.',
      tags: ['seasonal_promo']
    });

    expect(ret.status).toBe('success');
    expect(ret.retained).toBe(true);
    expect(ret.fallbackUsed).toBe(false);
    expect(mockClient.retain).toHaveBeenCalledWith(
      `gp-business-${biz1.id}`,
      'Holiday campaign generated 350% ROI.',
      expect.objectContaining({ context: 'campaign_result', tags: ['seasonal_promo'] })
    );

    const rec = await hindsightService.recallMemories(biz1, { query: 'poster style', limit: 3 });
    expect(rec.source).toBe('hindsight');
    expect(rec.fallbackUsed).toBe(false);
    expect(rec.memories[0].text).toContain('4:5 warm posters');

    const ref = await hindsightService.reflectOnMemories(biz1, { query: 'Best ROI channel?' });
    expect(ref.source).toBe('hindsight');
    expect(ref.fallbackUsed).toBe(false);
    expect(ref.answer).toContain('WhatsApp VIP');
    expect(ref.supportingEvidence).toHaveLength(1);
  });

  it('logs failed retain honestly without claiming success when SDK throws', async () => {
    process.env.HINDSIGHT_API_URL = 'http://localhost:8888';

    const mockClient = {
      createBank: vi.fn().mockResolvedValue({}),
      retain: vi.fn().mockRejectedValue(new Error('HTTP 500 Internal Error'))
    };
    hindsightService.setHindsightClientFactory(() => mockClient);

    const ret = await hindsightService.retainMemory(biz1, {
      sourceType: 'manual_note',
      content: 'Test failure path'
    });

    expect(ret.status).toBe('failed');
    expect(ret.retained).toBe(false);
    expect(ret.fallbackUsed).toBe(true);

    const logsRes = hindsightService.getMemoryLogs(biz1);
    expect(logsRes.logs[0].status).toBe('failed');
    expect(logsRes.logs[0].errorMessage).toContain('HTTP 500');
  });
});
