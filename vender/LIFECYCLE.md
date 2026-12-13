# Vender Base Development and Release Lifecycle

## 1. Scope and Principles

Vender Base is the technical platform derived from Odoo Community `20.0`, retaining the complete native source (`complete_native_source`) while keeping ERP product applications, product configuration, and production deployments downstream.

This lifecycle uses standard Git, Docker Compose, PostgreSQL 17, `tar`, and native Odoo 20.0 CLI tools (`odoo-bin`, `odoo-bin module`, `migrations/`, `--test-tags`). It does not introduce custom release orchestrators or wrappers. Runtime hardening and security validation are tracked separately under `#23`, and foundational technical release acceptance under `#24`.

## 2. Branch and Pull Request Workflow

- **`vender/20.0`**: Approved platform integration branch preserving upstream Odoo `20.0` ancestry (`official-baseline` / `upstream`). Never rewrite or force-push `vender/20.0`.
- **Task branches**: Branch from the latest `origin/vender/20.0` using focused short-lived names (`vender/<task-slug>`). Keep each Pull Request scoped to one issue or technical change targeting `vender/20.0`.
- **Upstream sync**: Integrate upstream Odoo `20.0` fixes through reviewed Pull Requests against `vender/20.0` while preserving `complete_native_source` and keeping diffs minimal and inspectable.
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
- **Local development runtime**: `vender/base-runtime:bae05-offline-qa` (Python `3.12.3`, non-root UID `100:101`, `wkhtmltopdf 0.12.6.1`, `rtlcss`) — development-only pending `#23`.
- **Known runtime compatibility gaps deferred to `#23`**:
  - `bae05-offline-qa` ships `pg_dump`/`psql` `16.15`, which cannot dump a PostgreSQL `17.11` server (`odoo-bin db dump` inside the runtime container fails until `postgresql-client-17` is included in `#23`). Use the `db` container's `pg_dump` / `pg_restore` (`17.11`) as documented in Section 6.
  - Optional `phonenumbers` is absent in `bae05-offline-qa` (tracked under `#23`); `watchdog`/`inotify` and Chromium are development-only non-goals.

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

```bash
set -euo pipefail
TARGET_DB=vender_base_dev  # Verify target: isolated local dev database only; never Business/staging/prod
TAG="<release-or-snapshot-tag>"
BACKUP_DIR="/path/to/backups"

docker compose -f vender/dev/compose.yaml stop odoo
mkdir -p "${BACKUP_DIR}"
docker compose -f vender/dev/compose.yaml exec -T db pg_dump -U vender -Fc "${TARGET_DB}" > "${BACKUP_DIR}/${TAG}.dump"
docker compose -f vender/dev/compose.yaml run --rm --no-deps --entrypoint tar odoo -czf - -C /var/lib/odoo/filestore "${TARGET_DB}" > "${BACKUP_DIR}/${TAG}.filestore.tar.gz"
sha256sum "${BACKUP_DIR}/${TAG}.dump" "${BACKUP_DIR}/${TAG}.filestore.tar.gz" > "${BACKUP_DIR}/${TAG}.sha256"
```

*(Note: Once `#23` provides `postgresql-client-17` in the runtime image, native `odoo-bin db dump` and `odoo-bin db load --force --move` can produce and restore combined zip archives directly from the runtime container.)*

### Restore Consistent Backup (Isolated Local Example)

Verify checksums, confirm all writers are quiesced and source is checked out to the pinned revision matching the backup, and verify every command completes cleanly before starting services (any post-backup writes on `TARGET_DB` are discarded):

```bash
set -euo pipefail
TARGET_DB=vender_base_dev  # Verify target: isolated local dev database only; never Business/staging/prod
TAG="<release-or-snapshot-tag>"
BACKUP_DIR="/path/to/backups"

sha256sum -c "${BACKUP_DIR}/${TAG}.sha256"
docker compose -f vender/dev/compose.yaml stop odoo
docker compose -f vender/dev/compose.yaml exec -T db dropdb -U vender --if-exists --force "${TARGET_DB}"
docker compose -f vender/dev/compose.yaml exec -T db createdb -U vender -O vender "${TARGET_DB}"
docker compose -f vender/dev/compose.yaml exec -T db pg_restore -U vender -d "${TARGET_DB}" --no-owner --exit-on-error < "${BACKUP_DIR}/${TAG}.dump"
docker compose -f vender/dev/compose.yaml run --rm --no-deps --entrypoint sh odoo -c 'rm -rf "/var/lib/odoo/filestore/$1" && tar -xzf - -C /var/lib/odoo/filestore' sh "${TARGET_DB}" < "${BACKUP_DIR}/${TAG}.filestore.tar.gz"
docker compose -f vender/dev/compose.yaml up -d odoo web
```

After startup, verify `/web/health?db_server_status=1`, installed module versions, representative records, and attachment payload readability.

## 7. Rollback Policy

| Change Type | Rollback Strategy | Action |
|---|---|---|
| **Code-only regression** (verified backward-compatible with existing DB schema, data, views, assets, and translations; no `-u` applied) | **Code-only rollback** | Check out the previous pinned source SHA and run `docker compose -f vender/dev/compose.yaml restart odoo`. Preserves post-deploy database and filestore data with zero runtime rebuild. |
| **Upgrade-required regression** (after `-u`, schema/field, view, asset, or translation changes) | **Full consistent rollback** | Quiesce all writers (`stop odoo`), verify matching pre-upgrade pinned source SHA, runtime image, and target database, execute fail-closed restore of the pre-upgrade database dump and filestore archive (Section 6 — **discards all post-backup writes**), and start `odoo` and `web` only after every restore step succeeds. Never perform a code-only rollback across an incompatible schema, data, view, or translation change. |
