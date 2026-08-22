import dns from 'node:dns/promises';
import net from 'node:net';
import { detectPlatform, supportedHosts, type Platform } from '../shared.js';

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

function isPrivateIpv4(ip: string): boolean {
  const octets = ip.split('.').map(Number);
  if (octets.length !== 4) return true;
  const [a = 0, b = 0] = octets;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

export function isUnsafeIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) {
    const value = ip.toLowerCase();
    return value === '::' || value === '::1' || value.startsWith('fc') || value.startsWith('fd') ||
      value.startsWith('fe8') || value.startsWith('fe9') || value.startsWith('fea') || value.startsWith('feb') ||
      value.startsWith('::ffff:127.') || value.startsWith('::ffff:10.') || value.startsWith('::ffff:192.168.');
  }
  return true;
}

export async function validateRemoteUrl(input: string): Promise<{ url: URL; platform: Platform }> {
  const platform = detectPlatform(input);
  if (!platform) throw new UnsafeUrlError('Only supported public HTTPS URLs are accepted.');
  const url = new URL(input.trim());
  if (!supportedHosts[platform].includes(url.hostname.toLowerCase().replace(/\.$/, ''))) {
    throw new UnsafeUrlError('The hostname is not allowlisted.');
  }
  const addresses = await dns.lookup(url.hostname, { all: true, verbatim: true });
  if (addresses.length === 0 || addresses.some(({ address }) => isUnsafeIp(address))) {
    throw new UnsafeUrlError('The hostname resolves to a blocked network address.');
  }
  return { url, platform };
}
