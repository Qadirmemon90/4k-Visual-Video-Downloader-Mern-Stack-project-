import { describe, expect, it } from 'vitest';
import { isUnsafeIp } from './url-policy.js';

describe('SSRF IP policy', () => {
  it.each(['127.0.0.1', '10.0.0.1', '172.16.2.3', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', 'fe80::1'])(
    'blocks %s', (ip) => expect(isUnsafeIp(ip)).toBe(true),
  );
  it.each(['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111'])('allows public address %s', (ip) => expect(isUnsafeIp(ip)).toBe(false));
});
