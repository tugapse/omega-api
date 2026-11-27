# omega-api-php

PHP (Symfony 7.4) port of omega-api-cs: the REST API behind the Omega editor
(users, projects, assets, project templates, and the script workspace proxied
to omega-code-service). It is a drop-in replacement: same routes, same JSON,
same database tables and the same storage layout. The C# API's database,
passwords, tokens (same `JWT_SECRET`) and project files keep working.

Production runs behind the same nginx that serves the editor's build; see
[deploy/README.md](deploy/README.md).

## Run locally
Needs Docker (or PHP 8.2+ and Composer locally).

```sh
composer install                              # or: docker compose run --rm app composer install
cp .env .env.local                            # then set APP_SECRET / JWT_SECRET
docker compose run --rm app php bin/console doctrine:migrations:migrate -n
docker compose up -d                          # http://localhost:8080 (editor + /api)
```

- `docker compose` serves the editor build from `../omega-editor/dist/omega-editor/browser`
  (`EDITOR_DIST` to change it) and mounts `~/omega-storage` (`OMEGA_STORAGE`).
- Start omega-code-service on the host (`npm start`, port 3000) with the same storage root.
- For editor development, `npm start` in omega-editor proxies `/api` to `:8080`
  (`OMEGA_API=http://localhost:5000` for the C# API).

## Configuration (`.env`, overridden by `.env.local` and real env vars)
| Variable | Default | |
|---|---|---|
| `DATABASE_URL` | `sqlite:///…/var/data.db` | MySQL/MariaDB in production |
| `JWT_SECRET` | – | HS256 secret, 32+ chars |
| `JWT_ISSUER` / `JWT_AUDIENCE` | `OmegaApi` / `OmegaClient` | checked on every token |
| `JWT_TTL` | `604800` | seconds (7 days) |
| `OMEGA_PROJECTS_STORAGE_ROOT` | `~/omega-storage` | shared with omega-code-service |
| `CODE_SERVICE_URL` | `http://localhost:3000/api` | |
| `TEMPLATES_ROOT` | `templates/projects` | project templates |

## Routes
All under `/api`, JSON. Everything except `health` and `auth/*` needs
`Authorization: Bearer <token>`. Errors are `{"detail": "..."}`; validation
errors also carry `errors: {Field: [messages]}`. Another user's project or
asset is a 404.

| | |
|---|---|
| `GET health` | |
| `POST auth/register`, `auth/login`, `auth/logout` | login returns `{token, accessToken, tokenType}` |
| `GET/PATCH users/me`, `GET/PUT users/me/preferences` | |
| `GET project-templates` | `[{id, name, description, order}]` |
| `GET/POST projects`, `GET/PATCH/DELETE projects/{id}` | `template` on create seeds the project |
| `GET/POST projects/{id}/assets` | upload: multipart `file`, `virtual_path` (a folder or a full path), `asset_type` |
| `GET/PATCH/DELETE projects/{id}/assets/{assetId}` | GET streams the file; PATCH `{virtualPath?, assetType?}` |
| `GET/PUT projects/{id}/assets/{assetId}/text` | PUT `{text}` |
| `PUT projects/{id}/assets/{assetId}/raw` | multipart `file`: replaces the bytes |
| `projects/{id}/code/…` | `tree`, `files` (GET/POST/PUT/DELETE), `engine-typings`, `workspace-typings`, `compile`, `bundle`: proxied to omega-code-service |
| `POST projects/{id}/scripts/compile` | legacy |

Project templates live in [templates/projects](templates/projects/README.md).

## Tests
```sh
./run-tests.sh            # local php, or the docker image if php isn't installed
```
Functional tests (`tests/Api`) run against SQLite, a temporary storage folder
and a fake code service.
