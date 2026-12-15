# Vender technical core

Vender is an independent technical platform based on Odoo Community 20.0. Vender Base is curated incrementally: only the approved technical roots in the profile and their resolved dependencies are in the current compatibility and acceptance scope. The full upstream tree is available in upstream Git and historical revisions, not in the current curated checkout. Product applications and their configurations remain downstream; admission of additional native modules requires a focused compatibility review.

## Development

Use Odoo's [source installation](https://www.odoo.com/documentation/20.0/administration/on_premise/source.html) instructions for operating system dependencies, Python and PostgreSQL. Run Odoo from its source with `odoo-bin`. Product addons may be supplied through `addons_path`. Keep a single effective source for each addon name.

### Local Docker Compose environment

A minimal local development stack is provided under `vender/dev/` (`vender/dev/compose.yaml`, `vender/dev/compose.external.yaml`, and `vender/dev/odoo.conf`). It mounts only the Odoo runtime source (`odoo-bin`, `odoo/`, `addons/`, `vender/dev/odoo.conf`, and `vender/technical-core.json` for `init-db`) read-only inside the standard development runtime (`vender/base-runtime:20.0-dev`, built from [runtime/Dockerfile](runtime/Dockerfile) as documented in [runtime/README.md](runtime/README.md)) paired with PostgreSQL 17 (`postgres:17.11-bookworm`). `.git`, `vender/dev/.env`, and untracked root files are not mounted.

By default, `db`, `odoo`, and `init-db` run on an isolated `internal: true` Docker network with no outbound external access; the `web` reverse proxy (`caddy:2.11.7-alpine`) bridges `internal` and `ingress` to expose Odoo strictly on host loopback `http://127.0.0.1:18069`.

Because the runtime container executes as non-root UID `100:101` (`odoo:odoo`), ensure only the mounted tracked source files and their directories are readable if checked out with a restrictive `umask` (leaving `.git`, `vender/dev/.env`, and private or untracked local files untouched; grant read access only to any new untracked files you add under `odoo/` or `addons/`):

```bash
git ls-files -z -- odoo-bin odoo addons vender/technical-core.json vender/dev/odoo.conf \
  | xargs -0 chmod a+rX --
git ls-files -- odoo addons \
  | awk -F/ '{p=""; for (i=1; i<NF; i++) {p=(p ? p "/" $i : $i); print p}}' \
  | sort -u | xargs -r -d '\n' chmod a+rx --
```

Start PostgreSQL, initialize a fresh database using `vender/technical-core.json`, and launch the persistent stack (`db`, `odoo`, and `web`):

```bash
docker compose -f vender/dev/compose.yaml up -d db
docker compose -f vender/dev/compose.yaml run --rm init-db
docker compose -f vender/dev/compose.yaml up -d
```

- PDF reports: the local `init-db` step sets native `report.url` to `http://127.0.0.1:8069` inside the Odoo container, not the host proxy port. It preserves any already configured value and leaves `web.base.url` unchanged. Override the initialization value with `VENDER_REPORT_URL` (empty disables initialization of this parameter). For an existing local Compose database, review the current value in Settings > Technical > System Parameters and set `report.url` to the same internal URL if missing and appropriate. For other deployments, use an address reachable by the PDF renderer and test the actual assets; do not blindly copy the local loopback value to a different topology. Back up the database and filestore before changes. See [document acceptance](audit/DOCUMENTS_AND_DATA_EXCHANGE.md).
- Web UI / login: `http://127.0.0.1:18069/web/login` (redirects to `/vender` after login; default Odoo dev credentials `admin` / `admin`).
- Code-edit cycle without image rebuild: edit source files on the host, then restart only the `odoo` service:

```bash
docker compose -f vender/dev/compose.yaml restart odoo
```

- Safe module updates (XML/data/schema changes): stop `odoo` before running `-u` or `-i` so module upgrades never run concurrently against a database served by the running server, then start `odoo` and `web`:

```bash
docker compose -f vender/dev/compose.yaml stop odoo
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev -u <module> --stop-after-init
docker compose -f vender/dev/compose.yaml up -d odoo web
```

- Safe native Odoo tests (stop `odoo` before running tests against `vender_base_dev`, then start `odoo` and `web`):

```bash
docker compose -f vender/dev/compose.yaml stop odoo
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev --test-tags /web:TestIcons --stop-after-init
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev -u web --test-tags /web:TestWebController --stop-after-init
docker compose -f vender/dev/compose.yaml up -d odoo web
```

- Explicit opt-in for external connectivity (when a development task requires outbound network access from `odoo` or `init-db`, while keeping `db` on `internal`):

```bash
docker compose -f vender/dev/compose.yaml -f vender/dev/compose.external.yaml up -d
```

  Return to the isolated default with `docker compose -f vender/dev/compose.yaml up -d`.
- Optional overrides via environment variables or a local `vender/dev/.env` file (ignored by `.gitignore`): `VENDER_HTTP_PORT` (default `18069`), `VENDER_DB_NAME` (default `vender_base_dev`), `VENDER_DB_USER` (default `vender`), `VENDER_DB_PASSWORD` (default `vender`), `VENDER_RUNTIME_IMAGE` (default `vender/base-runtime:20.0-dev`), `VENDER_RUNTIME_PULL_POLICY` (default `never`), `VENDER_DEV_MODE` (set e.g. to `reload` for native `watchdog` auto-reload on Python edits), `VENDER_POSTGRES_IMAGE`, `VENDER_PROXY_IMAGE` (default `caddy:2.11.7-alpine`).

#### Known limitations (development only)

- Browser tour tests are excluded from the default runtime (`vender/base-runtime:20.0` / `20.0-dev`); an optional test-only Chrome image is defined in [runtime/Dockerfile.browser](runtime/Dockerfile.browser) (see [runtime/BROWSER_TESTS.md](runtime/BROWSER_TESTS.md)).
- `postgresql-client-17` (`pg_dump`/`psql` `17.12`), `phonenumbers` (`8.12.57`), `markdown2`, and dev-only `python3-watchdog` (`3.0.0`) are included in the standard runtime targets (`20.0` / `20.0-dev`); foundational acceptance is recorded in [releases/20.0.1.md](releases/20.0.1.md), while downstream CI/CD, production hardening, and external exposure sign-off remain gated outside Vender Base.
- `list_db = False` disables the web database manager; manage databases with `init-db`, `psql`, or `odoo-bin`. Default credentials (`admin`/`admin`, `vender`/`vender`) are strictly for loopback local development.

## Runtime

See [runtime/README.md](runtime/README.md) for the clean source-independent runtime definition (`runtime` and `dev` targets), [runtime/SECURITY_VALIDATION.md](runtime/SECURITY_VALIDATION.md) for rebuildability, compatibility, dependency inventory, and OSV vulnerability validation, and [runtime/BROWSER_TESTS.md](runtime/BROWSER_TESTS.md) for optional browser testing.

## Foundational Release

See [releases/20.0.1.md](releases/20.0.1.md) for the `vender-base/20.0.1` foundational technical release acceptance candidate (`#24`), exact compatible source/runtime revisions, verified security controls, and carried-forward production/downstream deployment boundaries.

## Development and release lifecycle

See [LIFECYCLE.md](LIFECYCLE.md) for the branch and Pull Request workflow on `vender/20.0`, separation of merge, pinned Base releases (`vender-base/20.0.<n>`), and downstream product activation, source/runtime decoupling, safe module upgrades (`odoo-bin module upgrade --dry-run` and `-u`), consistent PostgreSQL 17 database and filestore backup/recovery, and the code-only vs. full consistent rollback policy.

## Independent extensions

Use native addon composition with independently pinned downstream sources. See [composition contract and verified lifecycle](audit/INDEPENDENT_EXTENSIONS.md).

## Agent and API integration

Use native JSON-2 with scoped user credentials and standard ORM permissions. See [native agent API contract and acceptance](audit/NATIVE_AGENT_API.md).

## Technical profile

The approved core starts with the 15 default roots in `technical-core.json`. The deferred technical candidates are not present in this checkout or pre-approved additions. The ten shared technical addons in optional_approved_roots are available on explicit installation, but not enabled by the default profile. Remove unwanted commercial services and dependencies from the approved core without adapting every unapproved native addon. If a future module needs an excluded service, review and adapt that module and its actual dependency closure when it is admitted. Do not install unapproved modules as part of core acceptance merely because their files are present.

The source checkout contains only approved native addon closures and necessary support addons (15 default roots, 10 approved optional roots, rpc and http_routing). Standalone test addons are deferred; tests embedded in retained modules and the engine remain. See [audit/CURATED_SOURCE.md](audit/CURATED_SOURCE.md) for the exact restoration and validation process. Product repositories still supply their own addons separately. Existing databases and downstream products must not be switched to this source without dependency and migration review.

`technical-core.json` defines the default technical modules and optional technical extensions. On a new, isolated development database, disable automatic installation with Odoo's `skip_auto_install` configuration option (or `--skip-auto-install` for the installation command). Install the listed default roots explicitly, without demo data if desired. Resolve dependencies and inspect the actual installed modules. Do not use this profile to uninstall modules from an existing database. Product modules and bridges must be selected explicitly by the product.

The default profile has been smoke-tested on a fresh Arabic database with 15 installed modules and a successful HTTP login-page request. Full browser, security, migration and production acceptance are separate requirements. This is a development foundation, not a production release.

Keep code revisions independent of runtime rebuilds when dependencies remain compatible. Use pinned source revisions for releases and preserve consistent database and filestore backups for upgrades.
