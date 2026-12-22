import { timingSafeEqual } from "node:crypto";

export const production = process.env.NODE_ENV === "production";
export const sessionCookieName = "aptus_session";
export const cookieOptions = Object.freeze({
  httpOnly: true, secure: production, sameSite: "strict", path: "/api",
});
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function cookieToken(req) {
  const values = (req.get("cookie") || "").split(";").map(value => value.trim());
  const cookie = values.find(value => value.startsWith(sessionCookieName + "="));
  const token = cookie?.slice(sessionCookieName.length + 1) || "";
  return tokenPattern.test(token) ? token : "";
}

export function browserSession(req) {
  return req.get("x-aptus-session") === "cookie";
}

export function verifyRequestOrigin(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  const expected = process.env.PUBLIC_ORIGIN;
  if (req.get("sec-fetch-site") === "cross-site" || (expected && origin && origin !== expected)) {
    return res.status(403).json({ message: "Cross-origin requests are not allowed." });
  }
  // Cookie-authenticated writes require a custom header. Cross-origin
  // scripts cannot set it without a successful CORS preflight.
  if (cookieToken(req) && !req.get("authorization") && !browserSession(req)) {
    return res.status(403).json({ message: "Session request header required." });
  }
  next();
}

export function secureHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (production) {
    // Existing catalog interactions use inline CSS for geometry and animation.
    // JavaScript and connections must come from the same origin.
    res.setHeader("Content-Security-Policy", [
      "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' https: data: blob:", "font-src 'self'",
      "media-src 'self' https: blob:", "connect-src 'self'",
      "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
      "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
    ].join("; "));
    if (req.secure) res.setHeader("Strict-Transport-Security", "max-age=31536000");
  }
  next();
}

const matches = (buf, start, bytes) =>
  buf.length >= start + bytes.length && timingSafeEqual(buf.subarray(start, start + bytes.length), bytes);
const ascii = value => Buffer.from(value, "ascii");

/** Return a canonical extension from the file signature, not a supplied filename.
 * Signature checks are a minimum safeguard, not an antivirus or full decoder. */
export function detectMedia(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (matches(buf, 0, Buffer.from([0xff, 0xd8, 0xff]))) return { type: "image/jpeg", ext: "jpg" };
  if (matches(buf, 0, Buffer.from([137,80,78,71,13,10,26,10]))) return { type: "image/png", ext: "png" };
  if (matches(buf, 0, ascii("GIF87a")) || matches(buf, 0, ascii("GIF89a"))) return { type: "image/gif", ext: "gif" };
  if (matches(buf, 0, ascii("RIFF")) && matches(buf, 8, ascii("WEBP"))) return { type: "image/webp", ext: "webp" };
  if (matches(buf, 4, ascii("ftyp"))) {
    const brand = buf.toString("ascii", 8, 12);
    if (["avif","avis"].includes(brand)) return { type: "image/avif", ext: "avif" };
    if (["isom","iso2","iso5","iso6","mp41","mp42","avc1","M4V ","MSNV"].includes(brand)) return { type: "video/mp4", ext: "mp4" };
  }
  if (matches(buf, 0, Buffer.from([0x1a,0x45,0xdf,0xa3])) && buf.subarray(0, 256).includes(ascii("webm"))) {
    return { type: "video/webm", ext: "webm" };
  }
  return null;
}

export const safeUploadPath = pathname => /^\/\d{4}-\d{2}-\d{2}\/[a-z0-9][a-z0-9._-]{0,255}\.(?:jpe?g|png|gif|webp|avif|mp4|webm)$/i.test(pathname);
