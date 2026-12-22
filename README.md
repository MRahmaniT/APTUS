# APTUS website — deployment candidate

This repository contains the catalog website, multilingual data, news and events, CMS, roles, authentication, and PostgreSQL API. The frontend is **still React/Vite**. The requested framework-free migration is not complete; do not describe this branch as a verified vanilla-JavaScript release.

## Layout

```text
public/                  Catalog assets, images, early theme bootstrap
src/
  components/            Shared UI and accessible theme control
  config/                Locale, API client and translations
  controllers/           Application and session state
  data/                  Catalog data and fallback content
  layouts/               Header/footer and route shell
  repositories/          CMS and API access
  styles/                Catalog, site and night-mode CSS
  views/                 Public and role-protected routes
server/
  src/                   Express routes, auth, database, security
local-db/migrations/     PostgreSQL schema
deploy/                  Reverse-proxy example
scripts/                 Browser/API QA, backups and restore
docs/                    Historical design and deployment documentation
dev.sh                   Local development and deployment entrypoint
aptus.sh                 Docker production launcher
```

## Night mode

The header toggle is available at every normal route. The initial setting follows the system preference, with a pre-render theme bootstrap and persistent explicit preference in browser storage. Styles use shared color roles; technical drawings and original artwork retain light canvases for legibility. The toggle has Persian, English and Turkish labels. Existing Persian-only navigation configuration is unchanged; English/Turkish pages are not yet fully verified.

## Local development

Requirements: Node.js 22+, npm, Docker, Docker Compose v2 and curl.

```bash
bash dev.sh start
bash dev.sh status
bash dev.sh stop
```

Vite is local-only; the API proxies through the frontend. All public signups are members. See [first administrator](docs/self-hosted-postgres.md#first-administrator) for explicit provisioning.

## Server installation (candidate; verify before public deployment)

1. Install Docker Engine, Compose v2, curl and an HTTPS reverse proxy.
2. Run `bash aptus.sh start` once to generate the private configuration, or copy `.env.server.example` to `.env.server` and set a strong random database password and optional stable OTP secret. Set `PUBLIC_ORIGIN` to the exact HTTPS origin; configure the domain and certificate. Keep the environment file private.
3. Deploy or rebuild: `bash dev.sh deploy` (equivalent to `bash aptus.sh start`).
4. Confirm `curl --fail http://127.0.0.1:3000/api/health` and the public HTTPS health endpoint. Use [the Nginx location example](deploy/nginx-location.conf); set the upload limit consistently with `MAX_UPLOAD_MB`.
5. Back up database and uploads, provision the manager from a trusted shell, and test authentication and all roles before opening traffic.

The application and PostgreSQL are separate Docker services. Only the application port is published on loopback; the reverse proxy is the public entrypoint. The database and optional Adminer stay private. Node runs the compiled frontend, API and migrations; no secrets belong in `VITE_*` environment values. OTP is optional; password-reset delivery is not implemented.

## Security changes

- Browser sessions use HttpOnly, SameSite=Strict cookies (Secure in production), rather than localStorage bearer tokens. Existing browser sessions require a new login. CLI/API bearer authentication remains supported.
- Cookie-authenticated writes require a same-origin custom request header; cross-site requests are rejected and a configured PUBLIC_ORIGIN restricts origins. No permissive CORS.
- Auth rate-limit storage is bounded; OTP configuration must use a stable secret if delivery is enabled. OTP does not silently link a pre-existing password account; account linking needs a verified flow.
- Uploads use a file-signature allowlist, random server-generated names and a restrictive response CSP. SVG/HTML uploads and direct serving of active legacy formats are blocked.
- Production CSP limits scripts and connections to the same origin; the current UI needs inline style allowances for geometry/animation. Nginx must overwrite forwarded headers, not pass client-supplied values.
- Public uploads remain public by design. Do not store confidential project/article assets there until per-object access control or private storage is implemented.

## Verification

```bash
npm ci
npm install --prefix server
npm run typecheck
npm run build
npm run check --prefix server
node --test server/src/security.test.js
bash -n dev.sh aptus.sh
```

GitHub Actions runs database migrations, CMS/OTP tests, browser tests, light catalog comparison, dark-mode QA screenshots, and security integration checks. It also packages a candidate ZIP from tracked files with Git LFS hydrated. A ZIP being available does not imply CI passed. Check the workflow result and screenshots before deployment.

## Before going live

- Confirm every route and modal on desktop/mobile and in each enabled language.
- Check dark and light mode in Chromium and Safari/WebKit, keyboard focus, contrast and layout.
- Verify domain, TLS, environment, database credentials, backups and restore, OTP adapter, and manager roles.
- Complete dependency audit, email verification/recovery flow, protected media authorization, and framework-free migration.
- Never commit secrets, local databases, backup files, generated dependencies or server uploads.
