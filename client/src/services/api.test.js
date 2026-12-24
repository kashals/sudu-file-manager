import { describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { formatApiError, getDeviceId } from './api.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

describe('getDeviceId', () => {
  it('generates and persists a valid workspace identifier', () => {
    const storage = createMemoryStorage();
    const first = getDeviceId(storage);
    const second = getDeviceId(storage);

    expect(first).toMatch(/^[a-zA-Z0-9_-]{8,64}$/);
    expect(second).toBe(first);
  });

  it('replaces tampered invalid stored identifiers', () => {
    const storage = createMemoryStorage({ sudu_device_id: 'bad!' });
    const resolved = getDeviceId(storage);

    expect(resolved).toMatch(/^[a-zA-Z0-9_-]{8,64}$/);
    expect(resolved).not.toBe('bad!');
  });
});

describe('formatApiError', () => {
  it('normalizes structured backend validation errors', () => {
    const err = new AxiosError(
      'Request failed with status code 400',
      'ERR_BAD_REQUEST',
      { headers: new AxiosHeaders() },
      null,
      {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          error: 'Validation failed',
          code: 'VALIDATION_ERROR',
          details: ['name: must not be blank'],
        },
      }
    );

    const formatted = formatApiError(err);
    expect(formatted).toEqual({
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      status: 400,
      details: ['name: must not be blank'],
      retryAfter: null,
    });
  });

  it('parses retry-after metadata on 429 rate limits', () => {
    const err = new AxiosError(
      'Too Many Requests',
      'ERR_BAD_REQUEST',
      { headers: new AxiosHeaders() },
      null,
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'retry-after': '42' },
        config: { headers: new AxiosHeaders() },
        data: {
          error: 'Rate limit exceeded.',
          code: 'RATE_LIMIT_EXCEEDED',
        },
      }
    );

    const formatted = formatApiError(err);
    expect(formatted.status).toBe(429);
    expect(formatted.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(formatted.retryAfter).toBe(42);
    expect(formatted.message).toContain('Retry in 42s.');
  });

  it('handles timeouts and network outages cleanly', () => {
    const timeoutErr = new AxiosError('timeout', 'ECONNABORTED');
    expect(formatApiError(timeoutErr)).toEqual({
      message: 'Request timed out. Server did not respond.',
      code: 'TIMEOUT',
      status: null,
      details: [],
      retryAfter: null,
    });

    const offlineErr = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(formatApiError(offlineErr)).toEqual({
      message: 'Unable to connect to backend service.',
      code: 'NETWORK_ERROR',
      status: null,
      details: [],
      retryAfter: null,
    });
  });
});
