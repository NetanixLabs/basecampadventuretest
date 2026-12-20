import "server-only";

/** "Chrome on Windows" from a browser's user-agent text. */
export function deviceName(ua: string | null | undefined): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\/|FxiOS/.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "A browser";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "an unknown system";
  return `${browser} on ${os}`;
}

/** The network part of an address, so a phone moving between nearby addresses isn't "new". */
const network = (ip: string | null) => (!ip ? "" : ip.includes(":") ? ip.split(":").slice(0, 3).join(":") : ip.split(".").slice(0, 3).join("."));

export const nepalTime = (d = new Date()) =>
  d.toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/**
 * A sign-in is "new" when no earlier session used the same browser and system
 * from the same network. The very first sign-in never counts (the invitation
 * or welcome email covers it).
 */
export function isNewDevice(earlier: { ipAddress: string | null; userAgent: string | null }[], ip: string, ua: string | null) {
  if (!earlier.length) return false;
  const d = deviceName(ua);
  const n = network(ip);
  return !earlier.some((s) => network(s.ipAddress) === n && deviceName(s.userAgent) === d);
}
