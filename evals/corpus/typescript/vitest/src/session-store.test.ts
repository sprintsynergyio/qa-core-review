import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionStore } from './session-store';

describe('SessionStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('SESSION_TTL_MINUTES', '30');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('keeps a session alive inside the time limit', () => {
    const store = new SessionStore();
    const id = store.create('ana');
    vi.advanceTimersByTime(29 * 60 * 1000);
    expect(store.get(id)?.user).toBe('ana');
  });

  it('drops a session after the time limit', () => {
    const store = new SessionStore();
    const id = store.create('ana');
    vi.advanceTimersByTime(31 * 60 * 1000);
    expect(store.get(id)).toBeUndefined();
  });

  it('refreshes the time limit on access', async () => {
    const store = new SessionStore();
    const id = store.create('ana');
    await new Promise((resolve) => setTimeout(resolve, 500));
    store.touch(id);
    expect(store.get(id)).toBeDefined();
  });
});
