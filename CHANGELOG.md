# Changelog

## 1.0.1 (2026-11-29)

### Changed

- CI: `actions/checkout` v7 (Node 24 runtime), so the deploy no longer warns that Node 20 is deprecated.

## 1.0.0 (2026-11-29)

First release of the PHP API (Symfony 7.4), replacing omega-api-cs.

### Added

- Same routes and JSON as omega-api-cs 1.0.0: auth (JWT HS256), users and preferences, projects with templates (empty, sample, showcase), assets (upload into folders, replace, move, text, raw, delete with folder cleanup) and health.
- Compatible with the C# data: database schema, BCrypt passwords and storage layout.
- `PUT /api/projects/{pid}/assets/{aid}/raw`, which the editor uses.
- SQLite locally, MySQL/MariaDB in production, chosen by `DATABASE_URL`.
- Deploy: an nginx vhost example, and Hostinger shared hosting (`deploy/hostinger`: `.htaccess`, front-controller shim, `deploy.sh`, GitHub Actions on push to `master`).

### Removed

- The omega-code-service gateway (`/code/*`, `/scripts/compile`): the editor now compiles scripts in the browser.
