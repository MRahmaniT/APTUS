import express from "express";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { authRouter, optionalUser, requireEditor } from "./auth.js";
import { contentRouter } from "./content.js";
import { adminRouter } from "./admin.js";
import { pool, query } from "./db.js";
import { detectMedia, safeUploadPath, secureHeaders, verifyRequestOrigin, production } from "./security.js";

const app = express();
const port = Number(process.env.PORT || 3000);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const uploadsDir = path.resolve(process.env.UPLOAD_DIR || path.join(projectRoot, "data/uploads"));
const staticDir = path.resolve(process.env.STATIC_DIR || path.join(projectRoot, "dist"));
const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 100);
if (!Number.isInteger(maxUploadMb) || maxUploadMb < 1 || maxUploadMb > 200) throw new Error("MAX_UPLOAD_MB must be an integer from 1 to 200.");

// Enable exactly one trusted hop only behind the controlled TLS proxy.
app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : false);
app.disable("x-powered-by");
app.use(secureHeaders);
app.use("/api", verifyRequestOrigin);

app.use("/uploads", (req, res, next) => {
  if (!safeUploadPath(req.path)) return res.status(404).send("Not found");
  // Even legacy uploads must never execute active content on the application origin.
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  next();
}, express.static(uploadsDir, { maxAge: "7d", immutable: false, dotfiles: "deny", index: false }));
app.use(express.json({ limit: "5mb" }));

app.get("/api/health", async (_req, res) => {
  await query("select 1");
  res.json({ status: "ok", database: "postgresql" });
});

app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

app.use("/api/auth", authRouter);
app.use("/api/content", contentRouter);
app.use("/api", adminRouter);

app.post(
  "/api/media",
  optionalUser,
  requireEditor,
  express.raw({ type: () => true, limit: `${maxUploadMb}mb` }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ message: "Upload body is empty." });
    }
    const media = detectMedia(req.body);
    const reportedType = String(req.get("x-file-type") || req.get("content-type") || "").toLowerCase();
    if (!media || (reportedType !== media.type && reportedType !== "application/octet-stream")) {
      return res.status(415).json({ message: "Only verified JPEG, PNG, GIF, WebP, AVIF, MP4 and WebM files are supported." });
    }
    const relativeDir = new Date().toISOString().slice(0, 10);
    const fileName = randomUUID() + "." + media.ext;
    const targetDir = path.join(uploadsDir, relativeDir);
    await mkdir(targetDir, { recursive: true });
    await writeFile(path.join(targetDir, fileName), req.body, { flag: "wx" });
    res.status(201).json({ url: `/uploads/${relativeDir}/${fileName}` });
  },
);

if (existsSync(path.join(staticDir, "index.html"))) {
  app.use(express.static(staticDir, { index: false, dotfiles: "deny" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || /^\/(?:api|uploads)(?:\/|$)/.test(req.path) || path.extname(req.path)) return next();
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.join(staticDir, "index.html"));
  });
}

app.use((req, res) => {
  if (req.path.startsWith("/api/")) return res.status(404).json({ message: "API route not found." });
  res.status(404).send("Not found");
});

app.use((error, _req, res, _next) => {
  console.error("API error", { code: error?.code, status: error?.statusCode || error?.status || 500 });
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ message: `Upload exceeds the ${maxUploadMb} MB limit.` });
  }
  const status = error?.statusCode || error?.status || 500;
  res.status(status).json({ message: status >= 500 ? "Server error." : (error?.statusCode ? error.message : "Invalid request.") });
});

const server = app.listen(port, process.env.HOST || (production ? "0.0.0.0" : "127.0.0.1"), () => {
  console.log(`APTUS server listening on port ${port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
