import { UrlPolicyError } from "../errors.js";

/**
 * Reject destinations that should never be shortened.
 *
 * Node's URL parser applies the WHATWG rules first, so decimal, hex, octal,
 * and shortened IPv4 forms arrive here already canonical. This function then
 * classifies the host. It does not resolve DNS: names that point at internal
 * addresses (nip.io-style rebinding, or a public name that later flips) are
 * a follow-up, with a small denylist for the well-known wildcard DNS services.
 */
const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google",
  "metadata.google.internal",
  "instance-data",
]);

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".localdomain",
  ".local",
  ".internal",
  ".nip.io",
  ".sslip.io",
  ".xip.io",
  ".localtest.me",
];

export function assertPublicHttpUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UrlPolicyError("invalid_url", "URL is not valid.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UrlPolicyError("unsupported_scheme", "Only http and https URLs are allowed.");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new UrlPolicyError("embedded_credentials", "URLs must not contain credentials.");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "").replace(/\.+$/, "").toLowerCase();
  if (hostname.length === 0) {
    throw new UrlPolicyError("blocked_host", "URL host is not allowed.");
  }

  if (BLOCKED_HOSTS.has(hostname) || BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    throw new UrlPolicyError("blocked_host", "URL host is not allowed.");
  }

  const ip = parseIp(hostname);
  if (ip) {
    if (!isPublic(ip)) {
      throw new UrlPolicyError("non_public_ip", "URL must not target a non-public address.");
    }
    return url.href;
  }

  if (!hostname.includes(".")) {
    throw new UrlPolicyError("blocked_host", "URL host is not allowed.");
  }

  return url.href;
}

type Ip = { version: 4; value: number } | { version: 6; value: bigint };

function parseIp(hostname: string): Ip | null {
  if (hostname.includes(":")) {
    const value = parseIpv6(hostname);
    return value === null ? null : { version: 6, value };
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    const value = parseDottedIpv4(hostname);
    return value === null ? null : { version: 4, value };
  }
  return null;
}

function parseDottedIpv4(hostname: string): number | null {
  const parts = hostname.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << 8) + octet;
  }
  return value >>> 0;
}

function parseIpv6(hostname: string): bigint | null {
  let host = hostname.toLowerCase();
  let embedded: number | null = null;
  if (host.includes(".")) {
    const lastColon = host.lastIndexOf(":");
    if (lastColon === -1) return null;
    embedded = parseDottedIpv4(host.slice(lastColon + 1));
    if (embedded === null) return null;
    host = host.slice(0, lastColon);
  }

  const halves = host.split("::");
  if (halves.length > 2) return null;
  const parseSide = (side: string): number[] | null => {
    if (side.length === 0) return [];
    const groups: number[] = [];
    for (const part of side.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      groups.push(Number.parseInt(part, 16));
    }
    return groups;
  };

  const left = parseSide(halves[0] ?? "");
  const right = halves.length === 2 ? parseSide(halves[1] ?? "") : [];
  if (!left || !right) return null;

  const embeddedGroups = embedded === null ? 0 : 2;
  const missing = 8 - (left.length + right.length + embeddedGroups);
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 1) return null;

  const groups = [...left];
  for (let i = 0; i < missing; i += 1) groups.push(0);
  groups.push(...right);
  if (embedded !== null) {
    groups.push((embedded >>> 16) & 0xffff, embedded & 0xffff);
  }
  if (groups.length !== 8) return null;

  let value = 0n;
  for (const group of groups) value = (value << 16n) + BigInt(group);
  return value;
}

function isPublic(ip: Ip): boolean {
  if (ip.version === 4) return isPublicIpv4(ip.value);
  return isPublicIpv6(ip.value);
}

function isPublicIpv4(value: number): boolean {
  const a = (value >>> 24) & 255;
  const b = (value >>> 16) & 255;
  const c = (value >>> 8) & 255;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a >= 224) return false;
  return true;
}

function isPublicIpv6(value: bigint): boolean {
  if (value === 0n || value === 1n) return false;
  // IPv4-mapped ::ffff:0:0/96. Judge the embedded address.
  if (value >> 32n === 0xffffn) return isPublicIpv4(Number(value & 0xffffffffn));

  const top16 = Number((value >> 112n) & 0xffffn);
  if ((top16 & 0xfe00) === 0xfc00) return false;
  if ((top16 & 0xffc0) === 0xfe80) return false;
  if ((top16 & 0xffc0) === 0xfec0) return false;
  if ((top16 & 0xff00) === 0xff00) return false;
  if (value >> 96n === 0x20010db8n) return false;
  if (value >> 32n === 0x64ff9bn) return false;
  if (value >> 64n === 0x0100n) return false;
  return true;
}
