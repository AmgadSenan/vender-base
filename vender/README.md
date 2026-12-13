# Vender technical core

Vender is an independent technical platform based on Odoo Community 20.0. The complete native Odoo source is retained. Product applications and their configurations are selected and maintained by downstream projects.

## Development

Use Odoo's [source installation](https://www.odoo.com/documentation/20.0/administration/on_premise/source.html) instructions for operating system dependencies, Python and PostgreSQL. Run Odoo from its source with `odoo-bin`. Product addons may be supplied through `addons_path`. Keep a single effective source for each addon name.

### Local Docker Compose environment

A minimal local development stack is provided under `vender/dev/` (`vender/dev/compose.yaml` and `vender/dev/odoo.conf`). It runs directly from the repository source mounted read-only at `/opt/odoo` inside the local development runtime (`vender/base-runtime:bae05-offline-qa`, dev-only pending clean runtime acceptance in `#23`) paired with PostgreSQL 17 (`postgres:17.11-bookworm`) and binds Odoo HTTP strictly on `http://127.0.0.1:18069`.

Because the runtime container executes as non-root UID `100:101` (`odoo:odoo`), ensure the working tree is world-readable if checked out with a restrictive `umask`:

```bash
chmod -R a+rX .
```

Start PostgreSQL, initialize a fresh database using `vender/technical-core.json`, and launch the persistent server:

```bash
docker compose -f vender/dev/compose.yaml up -d db
docker compose -f vender/dev/compose.yaml run --rm init-db
docker compose -f vender/dev/compose.yaml up -d odoo
```

- Web UI / login: `http://127.0.0.1:18069/web/login` (redirects to `/vender` after login; default Odoo dev credentials `admin` / `admin`).
- Code-edit cycle without image rebuild: edit source files on the host, then restart only the `odoo` service:

```bash
docker compose -f vender/dev/compose.yaml restart odoo
```

- Module updates (XML/data/schema changes):

```bash
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev -u <module> --stop-after-init
docker compose -f vender/dev/compose.yaml restart odoo
```

- Native Odoo tests:

```bash
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev --test-tags /web:TestIcons --stop-after-init
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev -u web --test-tags /web:TestWebController --stop-after-init
```

- Optional overrides via environment variables or a local `vender/dev/.env` file (ignored by `.gitignore`): `VENDER_HTTP_PORT` (default `18069`), `VENDER_DB_NAME` (default `vender_base_dev`), `VENDER_DB_USER` (default `vender`), `VENDER_DB_PASSWORD` (default `vender`), `VENDER_RUNTIME_IMAGE`, `VENDER_RUNTIME_PULL_POLICY` (default `never`), `VENDER_POSTGRES_IMAGE`.

#### Known limitations (development only)

- Uses the local development runtime `vender/base-runtime:bae05-offline-qa` pending clean runtime and security validation (`#23`).
- `watchdog` and `inotify` are not installed in the runtime image, so `--dev=reload` is unavailable; use `docker compose -f vender/dev/compose.yaml restart odoo` after Python edits.
- Chromium is not installed in the runtime image, so JS browser tour tests cannot execute inside this container.
- Optional Python packages not installed in `bae05-offline-qa` (such as `phonenumbers` for `phone_validation`) are skipped gracefully at runtime.
- `list_db = False` disables the web database manager; manage databases with `init-db`, `psql`, or `odoo-bin`. Default credentials (`admin`/`admin`, `vender`/`vender`) are strictly for loopback local development.

## Technical profile

`technical-core.json` defines the default technical modules and optional technical extensions. On a new, isolated development database, disable automatic installation with Odoo's `skip_auto_install` configuration option (or `--skip-auto-install` for the installation command). Install the listed default roots explicitly, without demo data if desired. Resolve dependencies and inspect the actual installed modules. Do not use this profile to uninstall modules from an existing database. Product modules and bridges must be selected explicitly by the product.

The default profile has been smoke-tested on a fresh Arabic database with 15 installed modules and a successful HTTP login-page request. Full browser, security, migration and production acceptance are separate requirements. This is a development foundation, not a production release.

Keep code revisions independent of runtime rebuilds when dependencies remain compatible. Use pinned source revisions for releases and preserve consistent database and filestore backups for upgrades.
