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

Before applying an update, classify it:

- **Code-only change** (Python/controller/JS/CSS/translation adjustments without manifest version bumps, schema changes, or XML data/view changes): switch source revision and restart `odoo` (`docker compose -f vender/dev/compose.yaml restart odoo`).
- **Schema/data/view upgrade** (field/table changes, `ir.model.access.csv`, views, security rules, or manifest version increments): capture a consistent DB + filestore backup first, stop `odoo`, and run native Odoo upgrades.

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

PostgreSQL rows (`ir.attachment`) reference content-addressed files in `/var/lib/odoo/filestore/<db>`. Always capture and restore the database dump and filestore together while `odoo` is stopped so no writes occur between them. Store backup files outside the Git repository.

### Capture Consistent Backup

```bash
docker compose -f vender/dev/compose.yaml stop odoo
mkdir -p /path/to/backups
docker compose -f vender/dev/compose.yaml exec -T db pg_dump -U vender -Fc <db_name> > /path/to/backups/<tag>.dump
docker compose -f vender/dev/compose.yaml run --rm --no-deps --entrypoint tar odoo -czf - -C /var/lib/odoo/filestore <db_name> > /path/to/backups/<tag>.filestore.tar.gz
sha256sum /path/to/backups/<tag>.dump /path/to/backups/<tag>.filestore.tar.gz > /path/to/backups/<tag>.sha256
```

*(Note: Once `#23` provides `postgresql-client-17` in the runtime image, native `odoo-bin db dump` and `odoo-bin db load --force --move` can produce and restore combined zip archives directly from the runtime container.)*

### Restore Consistent Backup

Verify `sha256sum -c /path/to/backups/<tag>.sha256`, ensure `odoo` is stopped and source is checked out to the matching pinned revision, then restore the database and replace the filestore cleanly (removing any post-backup orphan files):

```bash
docker compose -f vender/dev/compose.yaml stop odoo
docker compose -f vender/dev/compose.yaml exec -T db dropdb -U vender --if-exists --force <db_name>
docker compose -f vender/dev/compose.yaml exec -T db createdb -U vender -O vender <db_name>
docker compose -f vender/dev/compose.yaml exec -T db pg_restore -U vender -d <db_name> --no-owner --exit-on-error < /path/to/backups/<tag>.dump
docker compose -f vender/dev/compose.yaml run --rm --no-deps --entrypoint sh odoo -c "rm -rf /var/lib/odoo/filestore/<db_name> && tar -xzf - -C /var/lib/odoo/filestore" < /path/to/backups/<tag>.filestore.tar.gz
docker compose -f vender/dev/compose.yaml up -d odoo web
```

After startup, verify `/web/health?db_server_status=1`, installed module versions, representative records, and attachment payload readability.

## 7. Rollback Policy

| Change Type | Rollback Strategy | Action |
|---|---|---|
| **Code-only regression** (no `-u`, no schema/data migration) | **Code-only rollback** | Check out the previous pinned source SHA and run `docker compose -f vender/dev/compose.yaml restart odoo`. Preserves post-deploy database and filestore data with zero runtime rebuild. |
| **Schema / data / view upgrade regression** (after `-u`) | **Full consistent rollback** | Stop `odoo`, check out the pre-upgrade pinned source SHA, restore the consistent pre-upgrade database dump and filestore archive (Section 6), then start `odoo` and `web`. Never perform a code-only rollback across an incompatible schema or data upgrade. |
