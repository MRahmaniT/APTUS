import { Router } from "express";
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { query } from "./db.js";
import { browserSession, cookieOptions, cookieToken, sessionCookieName } from "./security.js";

import { otpChannels, requestOtp, verifyOtp } from "./otp.js";

const scrypt = promisify(scryptCallback);
const authRouter = Router();
const sessionDays = Number(process.env.SESSION_TTL_DAYS || 7);
if (!Number.isInteger(sessionDays) || sessionDays < 1 || sessionDays > 30) throw new Error("SESSION_TTL_DAYS must be between 1 and 30.");

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function publicUser(row) {
  return {
    id: row.id,
    email: row.email?.endsWith("@identity.aptus.invalid") ? "" : row.email,
    name: row.name,
    role: row.role,
    phone: row.phone || "",
    photoURL: row.photo_url || "",
    bio: row.bio || "",
  };
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64url")}$${Buffer.from(derived).toString("base64url")}`;
}

async function verifyPassword(password, encoded) {
  const [algorithm, saltText, hashText] = String(encoded || "").split("$");
  if (algorithm !== "scrypt" || !saltText || !hashText) return false;
  const salt = Buffer.from(saltText, "base64url");
  const expected = Buffer.from(hashText, "base64url");
  const actual = Buffer.from(await scrypt(password, salt, expected.length));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function tokenHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function createSession(userId) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionDays * 24 * 60 * 60 * 1000);
  await query("delete from sessions where expires_at <= now()");
  await query(
    "insert into sessions(token_hash, user_id, expires_at) values($1, $2, $3)",
    [tokenHash(token), userId, expiresAt],
  );
  return { access_token: token, expires_at: Math.floor(expiresAt.getTime() / 1000) };
}

async function sendSession(req, res, user, status = 200) {
  const session = await createSession(user.id);
  if (!browserSession(req)) return res.status(status).json({ session, user: publicUser(user) });
  const previous = cookieToken(req);
  if (previous) await query("delete from sessions where token_hash = $1", [tokenHash(previous)]);
  res.cookie(sessionCookieName, session.access_token, { ...cookieOptions, maxAge: sessionDays * 86400000 });
  return res.status(status).json({ session: { expires_at: session.expires_at }, user: publicUser(user) });
}

function bearerToken(req) {
  const header = req.get("authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

export async function optionalUser(req, _res, next) {
  const token = bearerToken(req) || cookieToken(req);
  req.authToken = token || null;
  req.user = null;
  if (!token) return next();

  const result = await query(
    `select u.*
       from sessions s
       join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()
      limit 1`,
    [tokenHash(token)],
  );
  req.user = result.rows[0] || null;
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "Authentication required." });
  next();
}

export const isEditor = (user) => user?.role === "admin" || user?.role === "manager";

export function requireEditor(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "Authentication required." });
  if (!isEditor(req.user)) {
    return res.status(403).json({ message: "Admin or manager access required." });
  }
  next();
}

export function requireManager(req, res, next) {
  if (!req.user) return res.status(401).json({ message: "Authentication required." });
  if (req.user.role !== "manager") return res.status(403).json({ message: "Manager access required." });
  next();
}

const attempts = new Map();
const windowMs = 10 * 60 * 1000;
const maxTrackedIPs = 10000;
const sweep = setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of attempts) if (now - entry.startedAt >= windowMs) attempts.delete(ip);
}, 60000);
sweep.unref();
function authRateLimit(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    if (!current && attempts.size >= maxTrackedIPs) return res.status(429).json({ message: "Too many authentication attempts. Try again later." });
    attempts.set(key, { startedAt: now, count: 1 });
    return next();
  }
  current.count += 1;
  if (current.count > 30) {
    return res.status(429).json({ message: "Too many authentication attempts. Try again later." });
  }
  next();
}

authRouter.get("/otp/channels", (_req,res)=>res.json(otpChannels()));
authRouter.post("/otp/request",authRateLimit,async(req,res)=>{
  res.status(202).json(await requestOtp(req.body?.identifier));
});
authRouter.post("/otp/verify",authRateLimit,async(req,res)=>{
  const user=await verifyOtp(req.body?.challengeId,req.body?.code,req.body?.name);
  if(!user)return res.status(400).json({message:"کد نامعتبر، مصرف‌شده یا منقضی است."});
  if (user.requiresPassword) return res.status(409).json({message:"این حساب با رمز عبور ایجاد شده است. با رمز عبور وارد شوید یا با مدیر سایت تماس بگیرید."});
  return sendSession(req, res, user);
});

authRouter.post("/signup", authRateLimit, async (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || "");

  if (!name || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith("@identity.aptus.invalid")) {
    return res.status(400).json({ message: "A valid name and email are required." });
  }
  if (password.length < 8 || password.length > 1024) {
    return res.status(400).json({ message: "Password must be between 8 and 1024 characters." });
  }

  const passwordHash = await hashPassword(password);
  let user;
  try {
    const result = await query(
      "insert into users(email, password_hash, name, role) values($1, $2, $3, 'member') returning *",
      [email, passwordHash, name],
    );
    user = result.rows[0];
  } catch (error) {
    if (error?.code === "23505") {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    throw error;
  }

  return sendSession(req, res, user, 201);
});

authRouter.post("/login", authRateLimit, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || "");
  const result = await query("select * from users where lower(email) = $1 limit 1", [email]);
  const user = result.rows[0];
  if (!user || password.length > 1024 || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).json({ message: "Invalid email or password." });
  }
  return sendSession(req, res, user);
});

authRouter.get("/me", optionalUser, requireUser, async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

authRouter.post("/logout", optionalUser, async (req, res) => {
  if (req.authToken) {
    await query("delete from sessions where token_hash = $1", [tokenHash(req.authToken)]);
  }
  res.clearCookie(sessionCookieName, cookieOptions);
  res.status(204).end();
});

authRouter.post("/password-reset/request", authRateLimit, async (_req, res) => {
  res.status(501).json({
    message: "Password-reset email is not configured on this self-hosted server yet. Contact an administrator to reset the account password.",
  });
});

export { authRouter, publicUser };

