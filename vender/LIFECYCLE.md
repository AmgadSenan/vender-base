# Vender Base Development and Release Lifecycle

## 1. Scope and Principles

Vender Base is the technical platform derived from Odoo Community `20.0`, with an incrementally curated approved technical core (`approved_addon_closure_only`). The full upstream tree and Git history provide reference material; the working source retains only the approved native addon closure and explicitly required support addons. ERP product configuration and production deployments remain downstream.

The default roots and approved optional roots, their actual dependency closures, and explicitly required support addons define the source acceptance scope. Default installation remains the 15 default roots. Deferred technical candidates and all other unapproved native addons are absent until explicitly admitted. When excluding commercial services or changing shared code, review and adapt only the approved core and its dependencies. An unapproved module affected by a change is reviewed at admission, not preemptively modified. Admission requires a documented need, dependency and commercial-service review, necessary adaptation, and focused acceptance; update the approved scope only after review. Preserve applicable licenses and upstream ancestry.

This lifecycle uses standard Git, Docker Compose, PostgreSQL 17, `tar`, and native Odoo 20.0 CLI tools (`odoo-bin`, `odoo-bin module`, `migrations/`, `--test-tags`). It does not introduce custom release orchestrators or wrappers. Runtime hardening and security validation are documented in `#23` ([runtime/SECURITY_VALIDATION.md](runtime/SECURITY_VALIDATION.md)), and foundational technical release acceptance (`vender-base/20.0.1` candidate) in `#24` ([releases/20.0.1.md](releases/20.0.1.md)).

## 2. Branch and Pull Request Workflow

- **`vender/20.0`**: Approved platform integration branch preserving upstream Odoo `20.0` ancestry (`official-baseline` / `upstream`). Never rewrite or force-push `vender/20.0`.
- **Task branches**: Branch from the latest `origin/vender/20.0` using focused short-lived names (`vender/<task-slug>`). Keep each Pull Request scoped to one issue or technical change targeting `vender/20.0`.
- **Upstream sync**: Integrate upstream Odoo `20.0` fixes through reviewed Pull Requests against `vender/20.0` while preserving upstream ancestry, reviewing the approved core and its dependency closure, and keeping diffs minimal and inspectable. Unapproved addons remain absent. Resolve upstream additions or delete/modify conflicts to preserve the approved source set; do not reintroduce excluded directories inadvertently. Restore a future addon from a pinned compatible upstream revision and review its closure before acceptance.
- **PR review checklist**:
  1. Link the tracking issue and state the exact base commit SHA.
  2. Keep changes minimal; avoid modifying unrelated Odoo modules or `vender/technical-core.json` unless explicitly intended.
  3. Verify locally with `vender/dev/compose.yaml` using the safe `stop` -> `update`/`test` -> `start` sequence (never run `-u`/`-i` concurrently with a running server).
  4. Record verified commands, test results, and explicit limitations or boundaries.
  5. Do not merge without explicit owner review/approval.

## 3. Separation of Merge, Base Release, and Downstream Activation

Merging a PR, publishing a Base release, and activating a release in a downstream product are independent gates:

1. **Merge (`vender/20.0`)**: Integrates reviewed source changes into `vender/20.0`. A merge alone does **not** cut a release, rebuild a runtime image, or deploy to any product environment.
2. **Base Release (pinned revision)**: Select an immutable 40-character commit SHA on `vender/20.0` and mark it with an annotated Git tag following `vender-base/20.0.<n>`:

   ```bash
   git tag -a vender-base/20.0.1 <commit-sha> -m "Vender Base 20.0.1"
   ```

   Record the following release metadata in the tag/release notes:
   - Vender Base annotated tag and 40-character commit SHA.
   - Upstream Odoo `20.0` baseline SHA (`upstream_revision` in `technical-core.json`).
   - Compatible runtime image reference/digest and PostgreSQL major series (`17`).
   - Change classification: `code-only` vs `schema/data upgrade` (including modules requiring `-u`).
   - Any migration notes, preconditions, and known limitations.
3. **Downstream Product Activation**: Downstream repositories (such as Vender Business) independently pin the Vender Base release SHA, compose their own explicit product module closure (`explicit_product_roots_and_closure`), validate upgrades against an isolated or neutralized copy of their database and filestore, and schedule their own production maintenance window.

## 4. Runtime Compatibility and Source/Runtime Decoupling

Source revisions and runtime images evolve on separate lifecycles:

- **Source-only revisions** (Python, XML, QWeb, JS/SCSS assets, translations, Odoo module migrations that stay within existing OS, Python, and PostgreSQL requirements): deploy by updating the pinned source revision and restarting or upgrading Odoo without rebuilding the runtime image.
- **Runtime revisions** (OS packages, Python runtime/dependencies, `wkhtmltopdf`, `rtlcss`, `postgresql-client`, security patches): governed separately under `#23`.

### Current Baseline and Recorded Gaps

- **Odoo source series**: `20.0` (`MIN_PY_VERSION=(3, 12)`, `MAX_PY_VERSION=(3, 14)`, `MIN_PG_VERSION=16` in `odoo/release.py`).
- **Database**: PostgreSQL `17` (`postgres:17.11-bookworm`).
- **Standard runtimes**:
  - `vender/base-runtime:20.0` (`runtime` target): Python `3.12.3`, non-root UID `100:101`, `postgresql-client-17` (`17.12`), `phonenumbers` (`8.12.57`), `markdown2`, `wkhtmltopdf 0.12.6.1`, and `rtlcss 4.3.0`.
  - `vender/base-runtime:20.0-dev` (`dev` target): adds `python3-watchdog` (`3.0.0`) for native `--dev=reload` in local development.
- **Resolved and remaining boundaries**:
  - The `#21`/`#22` runtime compatibility gaps (`postgresql-client-17`, `phonenumbers`, `markdown2`, and dev `watchdog`) are resolved in `vender/runtime/Dockerfile` (`#23`).
  - Browser tour testing (`chromium`) remains excluded from the default images and isolated in [runtime/Dockerfile.browser](runtime/Dockerfile.browser) (see [runtime/BROWSER_TESTS.md](runtime/BROWSER_TESTS.md)). Foundational technical release acceptance is recorded in [releases/20.0.1.md](releases/20.0.1.md) (`#24`), while downstream CI/CD and production hardening remain gated before external activation.

## 5. Module Upgrades and Native Odoo Migrations

Before applying an update, classify it by **actual schema/data impact and backward compatibility**, not by file extension:

- **Code-only change**: Valid only when the change is fully backward-compatible with the existing database schema, stored data, views, asset bundles, and translations (for example, pure runtime method or controller logic requiring no schema/data update, translation import, or asset invalidation). Deploy by updating the pinned source revision and restarting `odoo` (`docker compose -f vender/dev/compose.yaml restart odoo`).
- **Upgrade-required change (schema, data, views, assets, or translations)**: Any change that modifies ORM fields/tables/constraints in Python files, security rules (`security/ir.access.csv`), XML views/data/templates, asset bundle definitions, manifest versions, or `.po` translations (which require `-u <module>`, plus `--i18n-overwrite` when overwriting existing translations, or explicit asset invalidation/regeneration). When in doubt, treat a change as upgrade-required: quiesce all writers, capture a consistent DB + filestore backup first, and run native Odoo module upgrades.

### Native Inspection, Dry-Run, and Upgrade Commands

Stop the running `odoo` service before running any upgrade or disposable-database test on the shared PostgreSQL instance (when `db_name` is unset, Odoo background cron workers enumerate databases on the server; stopping `odoo` prevents concurrent access):

```bash
docker compose -f vender/dev/compose.yaml stop odoo

# Inspect installed and pending modules
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf module list -d vender_base_dev

# Preview upgrades without modifying the database
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf module upgrade -d vender_base_dev --dry-run <module>

# Execute the upgrade and relevant native tests
docker compose -f vender/dev/compose.yaml run --rm odoo -c /etc/odoo/odoo.conf -d vender_base_dev -u <module> --test-tags /<module> --stop-after-init

docker compose -f vender/dev/compose.yaml up -d odoo web
```

Place schema or data transitions inside standard Odoo module migration scripts (`<module>/migrations/<20.0.x.y>/{pre,post,end}-*.py`) rather than ad-hoc manual SQL.

## 6. Consistent Database and Filestore Backup and Recovery

PostgreSQL rows (`ir.attachment`) reference content-addressed files in `/var/lib/odoo/filestore/<db>`. Before any backup or recovery:

- **Quiesce all writers**: stop `odoo` (`docker compose -f vender/dev/compose.yaml stop odoo`) and ensure no cron workers, one-shot `odoo-bin`/`shell` runs, or external clients are writing to the target database or filestore.
- **Verify target and matching metadata**: confirm the exact isolated local target database name, backup checksums (`sha256sum -c`), and that the backup's recorded pinned source SHA, compatible runtime image/digest, database name, and PostgreSQL major series match the target environment.
- **Fail closed**: run every step with `set -euo pipefail` (or verify exit code `0` after each command) before proceeding. If `dropdb`, `createdb`, `pg_restore`, or filestore extraction fails, **do not start `odoo` or `web`** against a partial or mismatched database/filestore; investigate and re-verify first.
- **Data-loss boundary**: full recovery replaces the target database and filestore with the backup snapshot and **discards all post-backup writes**. Store backup artifacts outside the Git repository.

### Capture Consistent Backup (Isolated Local Example)

With `postgresql-client-17` (`17.12`) included in `vender/base-runtime:20.0` and `20.0-dev`, native `odoo-bin db dump` produces a combined PostgreSQL 17 dump + filestore ZIP archive directly from the runtime container:

```bash
set -euo pipefail
TARGET_DB=vender_base_dev  # Verify target: isolated local dev database only; never Business/staging/prod
TAG="<release-or-snapshot-tag>"
BACKUP_DIR="/path/to/backups"

docker compose -f vender/dev/compose.yaml stop odoo
mkdir -p "${BACKUP_DIR}"
docker compose -f vender/dev/compose.yaml run --rm --no-deps -v "${BACKUP_DIR}:/backups" odoo db -c /etc/odoo/odoo.conf dump "${TARGET_DB}" "/backups/${TAG}.zip"
sha256sum "${BACKUP_DIR}/${TAG}.zip" > "${BACKUP_DIR}/${TAG}.sha256"
```

### Restore Consistent Backup (Isolated Local Example)

Verify checksums, confirm all writers are quiesced and source is checked out to the pinned revision matching the backup, and verify every command completes cleanly before starting services (any post-backup writes on `TARGET_DB` are discarded):

```bash
set -euo pipefail
TARGET_DB=vender_base_dev  # Verify target: isolated local dev database only; never Business/staging/prod
TAG="<release-or-snapshot-tag>"
BACKUP_DIR="/path/to/backups"

sha256sum -c "${BACKUP_DIR}/${TAG}.sha256"
docker compose -f vender/dev/compose.yaml stop odoo
docker compose -f vender/dev/compose.yaml run --rm --no-deps -v "${BACKUP_DIR}:/backups:ro" odoo db -c /etc/odoo/odoo.conf load --force --move "${TARGET_DB}" "/backups/${TAG}.zip"
docker compose -f vender/dev/compose.yaml up -d odoo web
```

*(Fallback for raw database-side dumps if needed without zip packaging: `docker compose -f vender/dev/compose.yaml exec -T db pg_dump -U vender -Fc "${TARGET_DB}"` plus `tar` on `/var/lib/odoo/filestore/${TARGET_DB}`, restored fail-closed with `dropdb --if-exists --force`, `createdb`, `pg_restore --exit-on-error`, and `tar -xzf` while `odoo` is stopped.)*

After startup, verify `/web/health?db_server_status=1`, installed module versions, representative records, and attachment payload readability.

## 7. Rollback Policy

| Change Type | Rollback Strategy | Action |
|---|---|---|
| **Code-only regression** (verified backward-compatible with existing DB schema, data, views, assets, and translations; no `-u` applied) | **Code-only rollback** | Check out the previous pinned source SHA and run `docker compose -f vender/dev/compose.yaml restart odoo`. Preserves post-deploy database and filestore data with zero runtime rebuild. |
| **Upgrade-required regression** (after `-u`, schema/field, view, asset, or translation changes) | **Full consistent rollback** | Quiesce all writers (`stop odoo`), verify matching pre-upgrade pinned source SHA, runtime image, and target database, execute fail-closed restore of the pre-upgrade database dump and filestore archive (Section 6 — **discards all post-backup writes**), and start `odoo` and `web` only after every restore step succeeds. Never perform a code-only rollback across an incompatible schema, data, view, or translation change. |
