# Deploying the editor and the API on one nginx

One nginx site serves the editor's production build at `/` and this API at
`/api/` through php-fpm. Same origin, so no CORS. The editor calls the
relative `/api`.

```
/var/www/omega/
  editor/        omega-editor/dist/omega-editor/browser (static files)
  api/           this repo (nginx points at api/public/index.php)
  code-service/  omega-code-service (Node, only if it runs on this host)
/var/lib/omega/storage/   project files, shared by the API and the code service
```

## Requirements
- nginx and PHP 8.2+ (php-fpm) with the `pdo_mysql` (or `pdo_sqlite`), `ctype`,
  `iconv` and `mbstring` extensions, plus Composer.
- omega-code-service reachable from the API (`CODE_SERVICE_URL`). It can run on
  the same host (`deploy/omega-code-service.service`) or anywhere the API can
  reach privately. It has no auth of its own, so don't expose it publicly.
  **It must see the same storage folder as the API.**

## 1. API
```sh
cd /var/www/omega/api
composer install --no-dev --optimize-autoloader
```

Create `.env.local` (not committed):
```sh
APP_ENV=prod
APP_SECRET=<random 32+ chars>
JWT_SECRET=<random 32+ chars>   # same as omega-api-cs JwtSettings:SecretKey to keep its tokens valid
DATABASE_URL="mysql://USER:PASS@HOST:3306/DB?serverVersion=8.0.36&charset=utf8mb4"
OMEGA_PROJECTS_STORAGE_ROOT=/var/lib/omega/storage
CODE_SERVICE_URL=http://127.0.0.1:3000/api
```

Then:
```sh
composer dump-env prod            # compiles .env* into .env.local.php (faster)
php bin/console doctrine:migrations:migrate -n
php bin/console cache:clear
```

Give the php-fpm user write access to `var/` and to the storage folder:
```sh
chown -R www-data: var /var/lib/omega/storage
```

PHP settings for uploads (php.ini or the pool config):
`upload_max_filesize = 100M`, `post_max_size = 110M`, `memory_limit = 256M`.
Raw replacements (`PUT .../raw`) are read into memory, so keep `memory_limit`
above the largest asset.

## 2. Editor
```sh
cd omega-editor && npm ci && npx ng build
rsync -a --delete dist/omega-editor/browser/ /var/www/omega/editor/
```
The build expects the engine bundle at `node_modules/omega-game-engine/dist/omega-game-engine.js`.
With a linked local engine, run `npx rollup -c` in omega-engine first.

## 3. nginx
Copy `deploy/nginx/omega.conf` to `/etc/nginx/sites-available/`, adjust
`server_name`, the two paths and the php-fpm socket, enable it, then
`nginx -t && systemctl reload nginx`. Add TLS (for example `certbot --nginx`).

## 4. Check
```sh
curl https://omega.example.com/api/health      # {"status":"Healthy",...}
curl -I https://omega.example.com/some/route   # 200, the editor's index.html
```

## Moving data over from omega-api-cs
- **Database:**
  - SQLite: copy `omega-api-cs/Data/database.db` and point `DATABASE_URL` at it
    (`sqlite:///%kernel.project_dir%/var/data.db`). The tables are identical,
    and the migration recognises them and leaves them alone.
  - MySQL: run the migration on the empty database, then copy the rows of
    `Users`, `Projects` and `Assets` across (same columns). Passwords (bcrypt)
    and ids carry over unchanged.
- **Files:** copy the storage folder (`~/omega-storage` by default) to
  `OMEGA_PROJECTS_STORAGE_ROOT`.
