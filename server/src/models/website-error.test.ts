import { describe, expect, it } from 'vitest';
import { sanitizeWebsiteError } from './website-error.js';

describe('website error sanitization', () => {
  it('removes URLs, secret-like values, and control characters before storage', () => {
    const value = sanitizeWebsiteError({
      source: 'client',
      name: 'TypeError',
      message: 'Request to https://example.com/private?token=abc failed token=secret\u0000',
      stack: 'at https://example.com/assets/app.js:10:2',
      route: '/download?token=secret',
      release: 'test',
    });

    expect(value.message).not.toContain('example.com');
    expect(value.message).not.toContain('secret');
    expect(value.message).not.toContain('\u0000');
    expect(value.stack).toContain('[url]');
  });
});
