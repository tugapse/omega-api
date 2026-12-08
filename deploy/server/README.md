# Deploying on your own server (Debian / Raspberry Pi OS)

nginx serves the editor build at `BASE_PATH` (default `/`). It also sends `BASE_PATH` + `api/` to the API through a dedicated php-fpm pool. The database is SQLite. The settings are in [`config.env`](config.env); set at least `SSH_HOST`.

```
/opt/omega-api/          git checkout of this repo (root, read-only for the app) + vendor/ + .env.local
/opt/omega-api-data/     data.db + storage/ (owner omega, 700)
/opt/omega-api-backups/  dated .tar.gz of the data, taken before every install
/opt/omega-editor/omega/ editor build (owner: the user who ran sudo, so rsync needs no root)
/etc/default/omega-api   secrets and overrides (root, 600)
/var/cache/omega-api/    Symfony cache       /var/log/omega-api/  php-fpm error log
```

## First install

Clone the repo on the server (a private fork needs credentials, such as a GitHub token or a deploy key):

```sh
ssh my-server
sudo git clone https://github.com/tugapse/omega-api /opt/omega-api
```

Then, from the dev machine, with `SSH_HOST=my-server` in `deploy/server/config.local.env`:

```sh
deploy/server/remote.sh install    # PHP + Composer, user, folders, secrets, composer, migrations, php-fpm
deploy/server/remote.sh nginx      # snippet in NGINX_SITE + health check (once)
deploy/server/remote.sh editor     # editor build -> EDITOR_ROOT + BASE_PATH (after `npx ng build`)
```

The commands open `ssh -t` and ask for the sudo password in your terminal. To run the same steps on the server itself, use `sudo ./deploy/server/install.sh` and `sudo ./deploy/server/setup-nginx.sh`.

## Updates

```sh
deploy/server/remote.sh update     # git pull --ff-only + install.sh
deploy/server/remote.sh editor     # when the editor changed
deploy/server/remote.sh status     # deployed commit, php-fpm/nginx, /api/health
```

## Settings

Defaults are in `config.env`. Override them in `config.local.env` (same syntax, not committed) or as environment variables. A private fork can commit its own defaults in `config.site.env` (between the two), for example `SSH_HOST=other deploy/server/remote.sh status`. `remote.sh` passes the settings on to the server, so local overrides apply there too. Use the same values every time.

| Variable | Default | |
| --- | --- | --- |
| `SSH_HOST` | – | ssh alias or `user@host` (remote.sh, required) |
| `EDITOR_DIST` | `../omega-editor/dist/omega-editor/browser` | local editor build |
| `TARGET_DIR` | `/opt/omega-api` | checkout on the server |
| `DATA_DIR` | `/opt/omega-api-data` | SQLite + project files |
| `BACKUP_DIR` / `BACKUP_KEEP` | `/opt/omega-api-backups` / `10` | |
| `EDITOR_ROOT` | `/opt/omega-editor` | the build goes in `EDITOR_ROOT` + `BASE_PATH` |
| `BRANCH` | `master` | branch pulled by `update` |
| `SERVICE_USER` | `omega` | php-fpm pool user |
| `BASE_PATH` | `/` | URL of the editor; the API is at `BASE_PATH` + `api/` |
| `NGINX_SITE` | `/etc/nginx/sites-available/omega-api` | server block that gets the include (created if missing) |

The editor must be built for the same base. With the default `BASE_PATH=/`, use the editor's defaults and an empty API URL. With, say, `BASE_PATH=/omega/`, build with `ng build --base-href /omega/` and set its API URL to `/omega` (the API is then at `/omega/api/`).

App settings, such as the secrets, `DATABASE_URL` and `JWT_TTL`, go in `/etc/default/omega-api` on the server. The first install creates it with new `APP_SECRET` and `JWT_SECRET` values. `install.sh` merges it into the checkout's `.env.local` and compiles that into `.env.local.php`, so run `install.sh` again after you edit it.

## What the scripts do

**install.sh**
1. Installs `php-fpm`, `php-sqlite3`, `php-zip`, `php-mbstring`, `php-xml`, `php-intl` and `composer`.
2. Creates the `omega` system user.
3. Saves the data folder to the backup folder and keeps the newest 10 backups.
4. Creates the folders. If the editor has no `index.html` yet, it writes a placeholder.
5. Writes `.env.local` from the managed defaults plus `/etc/default/omega-api`.
6. Runs `composer install --no-dev` and `composer dump-env prod`.
7. Runs the migrations and `cache:clear` as `omega`.
8. Writes the php-fpm pool (`ondemand`, at most 4 workers, 100M uploads) and reloads php-fpm, which also clears OPcache.
9. Checks `/api/health` if nginx is already set up.

**setup-nginx.sh** writes `/etc/nginx/snippets/omega-api.conf` and includes it in `NGINX_SITE`. If `NGINX_SITE` does not exist, it creates a minimal server on port 80. It checks every change with `nginx -t` and rolls it back if nginx rejects it. Regex locations are nested inside the editor location, so they don't catch other apps' files (`/hub/...`). To see the snippet without applying it, run `setup-nginx.sh --print-snippet`.

## Restoring a backup

```sh
sudo mv /opt/omega-api-data /opt/omega-api-data.old
sudo tar -xzf /opt/omega-api-backups/omega-api-data-<date>.tar.gz -C /opt
sudo systemctl reload php8.4-fpm
```

## Moving data from MySQL

Copy the project files into `/opt/omega-api-data/storage/`. For the database, an existing SQLite file can be used as is. Copy it to `/opt/omega-api-data/data.db` and `chown omega:`. For MySQL / MariaDB, copy the rows of `Users`, `Projects` and `Assets` into the SQLite file that the migration created. To keep existing tokens valid, set the same `JWT_SECRET` in `/etc/default/omega-api`.
