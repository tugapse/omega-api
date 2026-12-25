# omega-api

The REST API behind the Omega editor, in PHP (Symfony 7.4): users, projects,
assets and project templates.

To run it on your own server, see [deploy/README.md](deploy/README.md).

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
- For editor development, `npm start` in omega-editor proxies `/api` to `:8080`
  (`OMEGA_API` to change it).

## Configuration (`.env`, overridden by `.env.local` and real env vars)
| Variable | Default | |
|---|---|---|
| `DATABASE_URL` | `sqlite:///…/var/data.db` | MySQL/MariaDB in production |
| `JWT_SECRET` | – | HS256 secret, 32+ chars |
| `JWT_ISSUER` / `JWT_AUDIENCE` | `OmegaApi` / `OmegaClient` | checked on every token |
| `JWT_TTL` | `604800` | seconds (7 days) |
| `OMEGA_PROJECTS_STORAGE_ROOT` | `~/omega-storage` | project files |
| `TEMPLATES_ROOT` | `templates/projects` | project templates |

## Routes
All under `/api`, JSON. Everything except `health`, `auth/*`,
`oauth/register` and `oauth/token` needs `Authorization: Bearer <token>`. Errors are `{"detail": "..."}`; validation
errors also carry `errors: {Field: [messages]}`. Another user's project or
asset is a 404.

| | |
|---|---|
| `GET health` | |
| `POST auth/register`, `auth/login`, `auth/logout` | login returns `{token, accessToken, tokenType}` |
| `GET/PATCH users/me`, `GET/PUT users/me/preferences` | |
| `GET/POST users/me/tokens`, `DELETE users/me/tokens/{id}` | the user's API tokens, for programs |
| `GET project-templates` | `[{id, name, description, order}]` |
| `GET project-templates/{id}/preview` | its picture |
| `GET/POST projects`, `GET/PATCH/DELETE projects/{id}` | `template` on create seeds the project |
| `POST projects/{id}/duplicate`, `GET projects/{id}/export`, `POST projects/import` | copy, download and upload a whole project |
| `GET projects/{id}/revision`, `POST projects/{id}/opened`, `GET projects/{id}/thumbnail` | |
| `GET/POST projects/{id}/assets` | upload: multipart `file`, `virtual_path` (a folder or a full path), `asset_type` |
| `GET/PATCH/DELETE projects/{id}/assets/{assetId}` | GET streams the file; PATCH `{virtualPath?, assetType?}` |
| `GET/PUT projects/{id}/assets/{assetId}/text` | PUT `{text}` |
| `PUT projects/{id}/assets/{assetId}/raw` | multipart `file`: replaces the bytes |
| `GET/PUT projects/{id}/assets/{assetId}/thumbnail` | |
| `GET projects/{id}/assets/{assetId}/usages` | the files that use it |
| `GET/DELETE projects/{id}/assets/trash`, `POST projects/{id}/assets/{assetId}/restore` | what was deleted: list, empty, bring back |
| `POST/PATCH/DELETE projects/{id}/assets/folders` | |
| `GET/POST packages`, `PATCH/DELETE packages/{id}` | the user's library of asset packages; POST `{projectId, assetIds, name, description?}` makes one from files of a project |
| `PUT packages/{id}/contents` | `{projectId, assetIds, description?}`: its next version |
| `GET/PUT packages/{id}/thumbnail` | |
| `GET projects/{id}/packages`, `POST projects/{id}/packages/{packageId}` | the packages a project has; put one in it, or update it |
| `POST oauth/register`, `GET oauth/clients/{id}`, `POST oauth/authorize`, `POST oauth/token` | OAuth 2.1 for MCP clients; its metadata is at `/.well-known/oauth-authorization-server`, outside `/api` |

Project templates live in [templates/projects](templates/projects/README.md).
`./import-example.sh game.omega.zip` makes one from a game exported by the editor.

## Tests
```sh
./run-tests.sh            # local php, or the docker image if php isn't installed
```
Functional tests (`tests/Api`) run against SQLite, a temporary storage folder
(the editor compiles user scripts in the browser; scripts are assets under
`Scripts/` and the bundle is `Build/scripts.js`).

## License
[MIT](LICENSE). The editor is [omega-editor](https://github.com/tugapse/omega-editor)
and the engine [omega-game-engine](https://github.com/tugapse/omega-game-engine).
