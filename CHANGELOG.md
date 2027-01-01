# Changelog

## 1.21.0 (2027-01-01)

### Fixed

- MCP: `project_update` did not set or clear the start scene.
- MCP: names, versions, environments and states of projects follow the same rules as in the API.

## 1.20.0 (2026-12-31)

### Added

- Projects through links that work once and for ten minutes, for the new MCP tools `project_export` and `project_import`: `POST projects/{id}/export-link` and `POST projects/import-link` give a `transfers/{ticket}` that downloads or takes the zip without a token.

## 1.19.1 (2026-12-31)

### Fixed

- `/mcp` refused every signed-in request on a host name other than `localhost` ("Forbidden: Invalid Host header").

## 1.19.0 (2026-12-31)

### Added

- **Embedded MCP server (`/mcp`)**: integrates `tugapse/omega-mcp` directly as a Composer package with an in-process `DirectApiBackend` (no HTTP loopback), `EmbeddedMcpController` (`/mcp`, `/mcp/health`, `/.well-known/oauth-protected-resource`), and RFC 9728 `McpAuthEntryPoint` enforcing JWT, PAT/OAuth scopes, and project restrictions.
  The package library asks for `assets:read` to list it and `assets:write` to change it.
- Updated `docker/nginx/default.conf`, `deploy/nginx/omega.conf`, and `deploy/server/setup-nginx.sh` to route `/mcp` and `/.well-known/oauth-protected-resource` through the API front controller.

## 1.18.0 (2026-12-30)

### Added

- The example "Canyon Village": a village by a river in a canyon, by day and by night, with sculpted ground, grass, trees and cliffs of its own, lanterns and windows that light up at dusk and a campfire. It takes a lighter quality by itself on slower machines. Needs the editor on engine 10.

### Changed

- "Drift" is for engine 10: `SeeThrough` sets `writeToDepthBuffer`, as the engine spells it now. Needs the editor that has it.

## 1.17.0 (2026-12-28)

### Added

- Cubemaps: `.cubemap` files are assets of their own type, `cubemap`.

## 1.16.0 (2026-12-27)

### Added

- Visual scripts: `.vscript` files are assets of their own type, `vscript`.

### Changed

- **Every example is made in the editor**, to be taken apart: its interface and its world are objects and prefabs of the scenes, not made by scripts, and its scripts are shorter and written to be read. They use the project's `Input` actions, the engine's UI, particles and post-processing. Needs editor 0.34.0.
- "2D Starter" is a small platformer in two levels, a meadow and crystal caves: Bit runs and jumps past enemies, springs, spikes, moving platforms and checkpoints. The camera keeps still in small jumps and on low platforms.
- "Drift": the tracks, their buildings and their landscape are in the scenes, piece by piece, and each kind of track has its own look.
- "Bowling" and "Mini RPG" are played by Bit and robots like Bit.
- "Platformer": the ground and the stones are prefabs of 1 to 16 metres, to put side by side.
- "Golf": the balls of the players who wait are a prefab of the scenes.

## 1.15.0 (2026-12-27)

### Changed

- "Platformer" (Omega Run) uses the engine's newer parts. Its interface is made with the engine's UI, the keyboard and controllers are read through the project's `Input` actions, and what flies about is made of particle systems, in the prefab `Effects`. Each world has air and post-processing of its own, a boss has a bar with what is left of it, and the fields of the scripts have sliders and descriptions in the inspector. Needs engine 9.10.0.

### Fixed

- "Platformer": the arrow keys and Shift work again, and at the end of a level the camera comes down the pole with Bit.

## 1.14.0 (2026-12-27)

### Added

- "Effects", an example: Bit around a campfire at dusk, with fire, coins, debris, snow and fireworks made of particles, and post-processing for the whole scene and for places with a mood of their own (contact shadows, depth of field that follows Bit, automatic exposure, a colour table). Needs engine 9.10.0.
- "Golf": particles for the grass, the sand, the water, the leaves and the bark, confetti in the cup and fireworks for the best shots. They are in one prefab, `Effects`. Needs engine 9.10.0.

### Changed

- "Golf", with more than one player: everyone plays a first shot, then it is the turn of the ball farthest from the flag, and the best on a hole starts the next one. The balls of the others are seen on the course and on the minimap, in their colours.
- "Golf": its scripts are easier to read, and the camera stays above the water when the ball sinks.

## 1.13.0 (2026-12-26)

### Changed

- "Golf" is played by Bit, with a minimap, a power bar in metres and a camera that watches the ball leave and then catches up. Its interface is made with the engine's UI, it reads the keyboard or a controller through the project's `Input` actions, the ball has a shader graph, and the fields of its scripts have sliders, units and descriptions in the inspector. Needs editor 0.31.0.

## 1.12.1 (2026-12-26)

### Changed

- "Character Controller" is an example now, with more to try: a tower with a route in the air, drops and an elevator, steps the character walks up, lights, and a sky with sun, moon, stars and clouds. It plays with the keyboard or a controller, through the engine's `Input` actions: needs editor 0.31.0.

## 1.12.0 (2026-12-26)

### Added

- A backoffice at `/api/admin`, for the admins of the server: make a template or example from a project exported by the editor, edit, hide and delete templates, and set the limits of each account (projects, storage, largest file). It has a sign-in of its own, for 2 hours: the editor's token and API tokens do not work there.
- `app:user:promote <email>` and `app:user:demote <email>` make an account an admin, or not. New column `Users.IsAdmin` and new table `Settings`: run the migrations.
- "Character Controller" template: a 3D character that runs, jumps, dashes and climbs ledges, with a camera that follows it, on a test level.
- Imported templates are kept in `<storage>/templates`, not with the API's code. One with the id of a template of the API comes before it.

### Changed

- Importing a template no longer keeps the whole project in memory, and replaces the files that were there only when all the new ones are written.

### Fixed

- Projects, templates and packages answered 500 where PHP is 32-bit, such as Raspberry Pi OS on armhf: the storage quota, 2 GiB by default, does not fit an integer there. Broken since 1.10.0.

## 1.11.1 (2026-12-25)

### Fixed

- Tests: the tables are dropped in any order, so the suite no longer depends on the machine it runs on. The API is the same as 1.11.0, which was never deployed.

## 1.11.0 (2026-12-25)

### Added

- Packages: a user's library of assets made from files of a project (`/api/packages`), put in any project with new ids and the references between them kept, and updated in place (`/api/projects/{id}/packages`). New tables `Packages` and `PackageInstalls`; packages count in the storage quota.
- `./import-example.sh game.omega.zip` (`app:template:import`) makes an example for new projects from a game exported by the editor.

## 1.10.1 (2026-12-24)

### Changed

- nginx (`deploy/server/setup-nginx.sh`, `deploy/nginx/omega.conf`): the editor's scripts, styles and WebAssembly go compressed, with the `.gz` beside a file when there is one.

## 1.10.0 (2026-12-24)

### Added

- Asset type `animation`: a clip made in the editor's Animation panel (`.anim`, text JSON).

## 1.9.0 (2026-12-23)

### Changed

- The examples' and the 2D Starter's scripts extend the engine's `ScriptBehaviour` (engine 9.5, editor 0.27) and use its `Signal`, `Smooth`, `Prefabs.spawn` and scene lookups, instead of copies of their own (`GameBehaviour`, `Signal`, `Ease`, `Spawner` are gone from `Scripts/core`).
- Drift: cars are classes with their own handling, a chase camera, easier driving, and menus and HUD made with the engine's UI. Drifting is held with the wheel and the throttle: more throttle opens the angle and widens the line, too much spins the car; the engine keeps pulling a moment after the throttle is let go; countersteer, the brake or a handbrake flick bring the car back or swing it to the other side.
- Drift: the menu's car prefab is a prefab slot in the inspector.

## 1.8.1 (2026-12-22)

### Fixed

- When the database refuses a connection (shared hosting allows only a few new connections per second), the API now answers 503 with `Retry-After: 1`, so clients can try again, instead of a 500.

## 1.8.0 (2026-12-22)

### Added

- Asset type `project` (`Settings/Project.project`): the project's settings, such as whether it makes a 2D or a 3D game (text JSON).
- Templates say what they are for: `dimension` in `template.json` and in `GET /api/project-templates` (`2d`, `3d` or `both`; `3d` when left out). The empty template is `both`.
- Template `starter-2d` (2D Starter): a small platformer to build on, with a character that runs and jumps, a tilemap, a sprite shape hill, a 2D light and a camera that follows.
- Example `mini-rpg` (Mini RPG): a small top-down 2D adventure with villagers to talk to, slimes to fight with a sword, mushrooms and coins to collect and a quest that ends at a treasure chest, in an evening lit by a campfire that casts 2D shadows.
- `app:template:export --dimension=2d|3d|both` writes the template's kind into `template.json`.

### Removed

- Templates `sample` and `showcase`: early 3D demos that no longer show what the editor does (new examples will replace them).

## 1.7.0 (2026-12-21)

### Added

- Asset type `shadernode`: a shader graph node written by the user (text JSON).
- "Shader Graph Examples" template: the Water graph rebuilt close to the engine's water (two subgraphs, a crested wave and a layer of ripples; scene reflection, sky, glints, foam in cells, fog on the water only) with a water volume under it for the view from below; and a Glass graph (refraction with dispersion, tint by thickness, fresnel reflection, frost) on a clear ball and a frosted cube.

## 1.6.0 (2026-12-21)

### Changed

- The Sample and Showcase templates are examples now: the empty project is the only starting point.

### Added

- Asset types `shadergraph` (`.shadergraph`, a shader graph as a JSON document) and `material` (`.mat`, now a JSON text document): their `project://` references are rewritten when a project is made from a template.
- Shader graphs can have a thumbnail (`PUT /assets/{id}/thumbnail`), like scenes and prefabs: the editor stores the graph drawn on a ball.
- Project template "Shader Graph Examples" (example): eight shader graphs with their materials and a scene showing them (hologram, lava, an energy shield in two colours, dissolve, mossy rock, a checker floor, bands of colour by height and brushed metal).

## 1.5.0 (2026-12-18)

### Added

- Asset type `quality`: a project's quality profiles (`.quality`, a JSON document).

## 1.4.0 (2026-12-18)

### Added

- Personal Access Tokens (`omg_pat_...`, `GET/POST/DELETE /api/users/me/tokens`) with per-token scopes and optional project restrictions, authenticated alongside JWT sessions.
- OAuth 2.1 + PKCE (`S256`) authorization server endpoints for MCP clients (`/.well-known/oauth-authorization-server`, `POST /api/oauth/register`, `GET /api/oauth/clients/{clientId}`, `POST /api/oauth/authorize`, `POST /api/oauth/token`).
- Lightweight conditional project revision endpoint (`GET /api/projects/{projectId}/revision` with `ETag` / `304 Not Modified`).
- `app:template:export`: writes a project as a template, with its `asset://` references as `project://` paths.
- Templates have a `category` (`template` or `example`) and a `startScene`.
- Example projects: Bowling, Platformer, Golf and Drift, each a whole game whose scenes, scripts, models and sounds can be edited.

### Fixed

- Template files can refer to files with spaces in their path (percent-encoded) and to parts of a model (`project://Models/Bowler.dae#mesh/0`).

## 1.3.0 (2026-12-15)

### Added

- Asset types `relief` (`.relief`) and `prop` (`.prop`) for the editor's relief recipes and terrain details: JSON text, so `project://` references in them are rewritten. Their binary companions (`.relief.bin`, `.prop.bin`) stay `raw`.

### Fixed

- `deploy/server/remote.sh status` shows php-fpm's state again.
- Parallel uploads into a folder that does not exist yet no longer fail when they create it at the same time.

## 1.2.0 (2026-12-08)

### Added

- **Server deploy** (`deploy/server/`) for Debian and Raspberry Pi OS: `install.sh` installs or updates the API from the checkout (PHP and Composer, a system user, a data backup before every update, `.env.local` with generated secrets, migrations, cache, its own php-fpm pool, health check), `setup-nginx.sh` adds an nginx snippet that serves the API and the editor under a base path (`/` or a sub-path such as `/omega/`), and `remote.sh` runs them over SSH and copies an editor build to the server. Settings come from the environment, then `config.local.env`, then `config.site.env` (for forks), then `config.env`. See `deploy/server/README.md`.

## 1.1.1 (2026-12-08)

### Changed

- Open-source release under the MIT license.
- CI runs the tests on every push and pull request. Deployments to specific hosts are no longer part of this repository.

## 1.1.0 (2026-12-01)

### Added

- Asset trash: `DELETE /assets/{id}` moves the file to `.trash/<id>/` (`?permanent=1`, or deleting a trashed asset, removes it for good). `GET /assets/trash`, `POST /assets/{id}/restore` (old path, or "name (1).ext" when taken), `DELETE /assets/trash`.
- Folders: `POST /assets/folders {path}` (empty folders, table `AssetFolders`), `PATCH /assets/folders {from, to}` (rename/move with everything inside), `DELETE /assets/folders?path=` (trashes the files). The asset list returns `folders`.
- `GET /assets/{id}/usages`: text assets (scenes, materials…) that refer to it as `asset://<id>`.
- Uploads take `on_conflict` = `replace` (default, as before) | `rename` | `fail` (409); `PATCH` takes `onConflict` = `fail` (default) | `rename`.
- The asset list marks assets whose file is gone with `missing: true`.
- Projects hub: projects (list, get, create, update) include `stats` (`sceneCount`, `assetCount`, `sizeBytes` without the trash, `missingFiles` when the project's folder is gone), `lastOpenedAt`, `lastSceneId` and `lastSceneName` (its file name; null when it is in the trash or gone).
- **Thumbnails** of scenes and prefabs: `PUT /assets/{id}/thumbnail` (body: a JPEG, PNG or WebP image up to 512 KB) and `GET /assets/{id}/thumbnail`. Kept in the project's `.thumbnails/` (not assets: not listed, not counted; the folder name is reserved). The asset list gives scenes and prefabs `thumbnailAt`. Projects have `thumbnail` (`{assetId, updatedAt}`: the start scene's, else the last opened scene's, else the newest) and `GET /projects/{id}/thumbnail`.
- Templates can have a `preview.jpg` (Sample and Showcase do): the template list has `preview` and `GET /project-templates/{id}/preview` serves it.
- **Duplicate, export, import**: `POST /projects/{id}/duplicate {name?}` (default "<name> copy"), `GET /projects/{id}/export` (a zip: `manifest.json`, `files/`, `thumbnails/`), `POST /projects/import` (multipart `file`, optional `name`). Copies get new asset ids and the `asset://` references in text files follow (also JSON-escaped ones); folders, thumbnails, settings and the start scene come along, the trash does not. A failed import leaves nothing behind; paths are checked like uploads (no `..`).
- `POST /projects/{id}/opened {sceneId?}`: the editor reports the scene it opened (does not change `updatedAt`).
- `PATCH /projects/{id}` takes `status` (`active` | `archived`) and `settings.startScene` (a scene's id; `null` clears it). `settings` now includes `startScene`.
- Asset types `model` (fbx, dae, glb, gltf, obj), `prefab` (.prefab) and `font`; webp, svg, flac and m4a recognised. `asset_type` is optional: by default the type comes from the extension.

### Fixed

- A project's `updatedAt` now moves when its files change (upload, edit, rename, move, trash, restore, delete, folders), not only when the project itself is edited.
- Moving or renaming an asset onto an existing path overwrote the other file on disk before failing with a 500. It now answers 409 and touches nothing.
- Names are validated (no empty segments, no `<>:"|?*`, `.trash` reserved).

### Migration

- `Version20261130000000`: `Assets.DeletedAt`, `Assets.OriginalPath`, table `AssetFolders`.
- `Version20261201000000`: `Projects.LastOpenedAt`, `Projects.LastSceneId`.

## 1.0.1 (2026-11-29)

### Changed

- CI: `actions/checkout` v7 (Node 24 runtime), so it no longer warns that Node 20 is deprecated.

## 1.0.0 (2026-11-29)

First release of the PHP API (Symfony 7.4).

### Added

- Auth (JWT HS256), users and preferences, projects with templates (empty, sample, showcase), assets (upload into folders, replace, move, text, raw, delete with folder cleanup) and health.
- `PUT /api/projects/{pid}/assets/{aid}/raw`, which the editor uses.
- SQLite locally, MySQL/MariaDB in production, chosen by `DATABASE_URL`.
- Deploy: an nginx vhost example.

### Removed

- The script compilation endpoints (`/code/*`, `/scripts/compile`): the editor now compiles scripts in the browser.
