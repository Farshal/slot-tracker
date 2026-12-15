<!-- threat-model-format: 1 -->

# Threat model — Slot Tracker (media-kontrak)

> **Draft.** Written by an agent from the code as it stands, not by the owners. The
> entries marked `(assumed)` are inference; an owner must read this file and correct
> them before it is treated as the owners' statement.

## System

An internal register for recording media contract slot usage and producing a
"remaining slots" recap to paste into WhatsApp. One Express API (`server/`) serves
one Vite/React SPA (`src/`). Data is a single JSON file (`data/db.json`) written
atomically, with full-file backups in `data/backups/` and evidence screenshots in
`data/bukti/`. The API binds `127.0.0.1` and is expected to sit behind a reverse
proxy in production (README: "Produksi"). There is one role: every account is an
admin. Tests (`test/`) and the sample data (`server/seed.js`) do not ship as
production behaviour.

## Principals

- P1 **Anonymous network client**: anyone who can reach the API through the proxy.
  Controls: the body and query of `/api/auth/login`, `/api/health`, and any other
  unauthenticated route; the bytes of a request. Trusted for: nothing.
- P2 **Authenticated admin**: a holder of a valid `ms_session` cookie. Controls:
  every field of every business mutation (contracts, media, themes, slot types,
  usage mutations, evidence uploads, quota changes), plus reset/restore/backup for
  the whole store. Trusted for: all data. There is no per-user scoping; all P2 are
  equivalent. (assumed: the deployment is a small trusted team, so P2-vs-P2
  authorization is out of scope for most defects but is in scope for anything that
  lets a *less* trusted party become P2.)
- P3 **Deployer / operator**: sets `PORT`, the reverse proxy, TLS and the
  `X-Forwarded-Proto` header, the filesystem permissions under `data/`, and whether
  seed passwords were changed. Controls: deployment configuration. Trusted for:
  the host. A defect that requires P3 to act maliciously is not a finding; a defect
  that survives P3 following the README *is*.
- P4 **Local filesystem party**: another process or user on the host that can read
  or write `data/`. Controls: the bytes of `db.json`, the backup files, and the
  evidence folder. (assumed) Out of scope for a network attacker, in scope where
  code writes files at a path built from untrusted input.

## Assets

- A1 The contract register (`db.json`): all contract, quota, and usage records.
  Loss or forgery corrupts the recap sent to clients.
- A2 Admin accounts and password hashes (`users[].salt`, `users[].hash`).
- A3 Live sessions (`sessions[]` tokens in `ms_session`).
- A4 Evidence images and the evidence links attached to usage records.
- A5 Backups in `data/backups/`, including pre-restore snapshots.

## Wanted

- W1 Authentication or session bypass: reaching a `requireAuth` route without a
  valid session, forging/guessing a token, reviving an expired or restored session,
  or escalating from P1 to P2. Where: S1. Why: it is the only control between P1
  and every asset.
- W2 Cross-boundary write or read through a business route: a field, type, id, or
  query value that is trusted where it should be validated, so a P1 or a limited
  caller changes or reads data it should not. Where: S2. Why: A1 integrity.
- W3 Path traversal, arbitrary file read/write/delete, or serving attacker content
  from the evidence or backup subsystem. Where: S3, S4. Why: file APIs take names
  that originated as request data.
- W4 Session and credential lifecycle defects: no expiry, no invalidation on
  logout/password change/restore, tokens that survive a restore, predictable
  tokens, weak hashing or comparison, seed credentials that reach production.
  Where: S1, S4. Why: A2, A3.
- W5 Resource exhaustion that stops a shared service: unbounded body/field/file,
  quadratic work on a query, a synchronous read on every request that grows
  without bound. Where: S1, S2, S3. Why: one internal user must not be able to
  stop the register for everyone.
- W6 Stored or reflected script execution reaching another admin: a value that is
  later rendered as HTML, an evidence file served with a script-capable type, or a
  CSP/header gap that makes it exploitable. Where: S2, S3, S5. Why: A1, A4 and
  session theft.
- W7 Client-side trust: a check that exists only in the SPA (hidden buttons,
  disabled inputs, client-side validation) and is missing on the API. Where: S2,
  S5. Why: the SPA is not a boundary.

## Not wanted

- N1 Cosmetic or best-practice-only observations with no boundary crossed (missing
  header that no reachable path makes exploitable, naming, style).
  Reason: the owners asked for defects with a real result. Source: audit request.
- N2 Defects that require P3 to deliberately sabotage the host, or that require
  write access to `data/` already. Reason: that principal is already trusted.
  Source: (assumed).
- N3 Multi-tenant isolation between P2 accounts: the product has one role and no
  per-user data. Reason: `server/index.js` has no ownership field on any record.
  Source: code.
- N4 The seed accounts sharing one password in a development install.
  Reason: the README states the seed accounts are development-only and must be
  changed before real use, and `/api/admin/readiness` reports unrotated passwords.
  Source: README "Akun contoh". *(Note: a path that puts that password in a
  production build, or that keeps the default reachable after the documented
  rotation, is W4 and is **not** covered by this entry.)*

## Validation

- V1 A finding names the principal, the route or function, the input, the missing
  or bypassed control with `file:symbol`, and the concrete result on A1–A5.
- V2 A finding is a source claim with a path. `npm test` (`node --test`) exercises
  `test/evidence.test.js` and `test/readiness.test.js`; a reviewer may cite them
  but must not run, install, or modify anything.
- V3 A control that is present in one route and absent in a sibling route is a
  finding only when the sibling has the same asset and principal.
- V4 For a file-path sink, a finding shows the exact request value that reaches the
  path and which validation rejects or fails to reject it.

## Surfaces

### S1 Authentication and session lifecycle
- paths: `server/index.js`, `server/security.js`
- reached by: P1, P2, P3
- input: login body (`email`, `password`), the `ms_session` cookie, `Origin` and
  `Referer` headers, `X-Forwarded-Proto`, request rate.
- invariants:
  - I1 A route declared `requireAuth` runs only with a session whose token exists
    and whose age is within `SESSION_TTL_MS`. Enforced: `server/index.js`
    `currentUser`, `requireAuth`.
  - I2 The session cookie is `httpOnly`, `sameSite=strict`, and `secure` whenever
    the request arrived over TLS. Enforced: `server/index.js` `res.cookie` in the
    login handler.
  - I3 Unknown email and wrong password are indistinguishable in body and in
    timing. Enforced: `server/index.js` `AUTH_FAILED`, `DUMMY_SALT`,
    `DUMMY_HASH`, `timingSafeEqual`.
  - I4 Login attempts are throttled per address. Enforced: `server/security.js`
    `loginThrottle`.
  - I5 Cookie-authenticated mutations come from the same origin. Enforced:
    `server/security.js` `sameOriginOnly`.
  - I6 Passwords are stored as scrypt hashes with a per-user salt. Enforced:
    `server/index.js` `hash`, `makeUser`.
- sinks: `save()` of the session list; the whole store, once authenticated.

### S2 Business data API
- paths: `server/index.js`, `server/db.js`
- reached by: P2 (and P1 through any route that lacks `requireAuth`)
- input: JSON bodies for tema/media/jenis-slot/kontrak/item/mutasi, path `:id`
  values, query (`until`, `bulan`, `tema`, `hideEnded`), mutation fields including
  `bukti`, `kuota`, `alasan`, `judul`, dates.
- invariants:
  - I7 Every business route requires a valid session. Enforced: `requireAuth` on
    each `app.<method>('/api/...')` registration.
  - I8 Every string field is length-bounded and typed before it is stored.
    Enforced: `server/security.js` `LIMITS`, `take`, `takeDate`, `takeUrl`.
  - I9 Server-side business rules hold regardless of what the client sent: one
    contract per media per theme, unique names, end date not before start, no
    delete with history, quota change needs a reason, usage needs a title.
    Enforced: `server/index.js` route bodies; `server/db.js` `diffKontrak`,
    `recordKontrak`.
  - I10 Derived values (`sisa`, `terpakai`, `kuota`) are computed from stored
    mutations, never taken from the request. Enforced: `server/db.js`
    `itemState`, `buildOverview`, `buildRecap`.
- sinks: `save()` / `tulisAtomik` of `db.json`; `formatRecapText`.

### S3 Evidence images
- paths: `server/bukti.js`, `server/index.js`
- reached by: P2 (upload), P1 if a route is unguarded
- input: raw image bytes (`POST /api/bukti`), the `:nama` path segment
  (`GET`/`DELETE /api/bukti/:nama`), a `link` field on a usage record.
- invariants:
  - I11 A stored file name is server-generated (`bukti-<uuid>.<ext>`); a client
    name is never used in a path. Enforced: `server/bukti.js` `simpanBukti`.
  - I12 A read or delete name must match `NAMA_SAH` before it is joined to a path.
    Enforced: `server/bukti.js` `namaSah`, `bacaBukti`, `hapusBukti`.
  - I13 Stored bytes are a real PNG/JPEG/WebP, checked by magic bytes, not by the
    declared type or the extension. Enforced: `server/bukti.js` `tebakMime`.
  - I14 An image is served with the detected image type and cannot be interpreted
    as HTML or script. Enforced: `server/index.js` `GET /api/bukti/:nama`, the
    CSP in `server/security.js` `securityHeaders`.
- sinks: `fs.writeFileSync` / `fs.renameSync` / `fs.unlinkSync` /
  `fs.readFileSync` under `data/bukti/`.

### S4 Backup, restore, reset
- paths: `server/backup.js`, `server/index.js`
- reached by: P2, P3
- input: the backup file name in `POST /api/admin/restore`, the confirmation
  phrases `RESET` / `PULIHKAN`, the contents of a backup file.
- invariants:
  - I15 A backup name must match `NAMA_SAH` before it is joined to a path.
    Enforced: `server/backup.js` `pulihkan`, `bacaIsi`.
  - I16 Restore takes a pre-restore snapshot and drops every session. Enforced:
    `server/backup.js` `pulihkan`; `server/index.js` `POST /api/admin/restore`
    (`lupakan`).
  - I17 Reset and restore both require their own confirmation word. Enforced:
    `server/index.js` `RESET_PHRASE`, `RESTORE_PHRASE`.
  - I18 Retention is bounded per backup kind. Enforced: `server/backup.js`
    `SIMPAN`, the prune function.
- sinks: `tulisAtomik`, `fs.renameSync`/`unlinkSync` under `data/backups/`.

### S5 SPA client
- paths: `src/**`
- reached by: P2 in a browser
- input: server JSON rendered into the DOM, route params, pasted recap text.
- invariants:
  - I19 Server data is rendered as text or through React escaping; a field is not
    placed into `dangerouslySetInnerHTML` or an HTML string. Enforced: (assumed)
    `src/pages/*`, `src/components/*`.
  - I20 A link stored on a usage record is rendered as a safe anchor, and a
    non-http(s) URL never becomes one. Enforced: `server/security.js` `takeUrl`
    plus the render site.
- sinks: DOM insertion, `window.open`/`location`.

## Global invariants

- G1 No request-controlled value reaches a filesystem path without passing a
  whole-string whitelist. Enforced: `server/bukti.js` `namaSah`,
  `server/backup.js` `NAMA_SAH`.
- G2 Every route that reads or writes A1–A5 outside `/api/auth/*` and
  `/api/health` is behind `requireAuth`. Enforced: `server/index.js` registrations.
- G3 The store is written atomically and never left half-written. Enforced:
  `server/backup.js` `tulisAtomik`, `server/db.js` `save`.
