# Standard Runtime and Security Validation (#23)

Validation date: `2026-12-13` (against `vender/20.0` base `2a1e0266cef817a5b3c251d9eb29287df362bd44`).

## Built Images and Rebuild Verification

| Target | Tag | Image ID | Size (bytes) | Non-Root User | Layers |
|---|---|---|---|---|---|
| `runtime` | `vender/base-runtime:20.0` | `sha256:9e2b61016d3219ad3385ffee5b7208f75db4c090b6ffc3643fba474b9f8499ca` | `1,222,212,337` | `100:101` | `14` |
| `dev` | `vender/base-runtime:20.0-dev` | `sha256:aa19e2927abde949ee19c0250b2965db679e74a515585258ffb963ee540e8a84` | `1,226,531,286` | `100:101` | `15` |

- **Rebuildability**: Re-running `docker build --pull=false --target runtime ...` hit 100% BuildKit layer cache (`0.9s`) and produced identical image config (`sha256:fb2a7cc76ffc`) and manifest (`sha256:8d689cf37536`).
- **Pending snapshot upgrades (`apt-get -s upgrade`)**: `0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded`.

## Compatibility and Hardening Checks Passed

1. **Non-root & source separation**: `id` is `uid=100(odoo) gid=101(odoo)`; `/opt/odoo` contains `0` files inside the image; running without a mounted source exits `78`.
2. **Production image minimalism (`20.0`)**: `pip`, `pip3`, `npm`, `gpg`/`gnupg`, `watchdog`, `pypdf` (duplicate), and Chromium/Chrome are absent from `vender/base-runtime:20.0`. `20.0-dev` adds only `python3-watchdog` (`3.0.0-1` + Debian deps) for native `--dev=reload`.
3. **PGDG 17 + Native DB/Filestore Recovery (`vender/base-runtime:20.0` against `postgres:17.11-bookworm`)**:
   - `pg_dump` / `psql` `17.12 (Ubuntu 17.12-1.pgdg24.04+1)` verified.
   - Fresh technical-profile DB (`vender_runtime23_qa`) initialized with exact `15` modules and `ar_001` with `0` warnings (resolved `markdown2` warning).
   - Native `odoo-bin db dump` created a 17-entry ZIP (`dump.sql`, `manifest.json`, `15` filestore entries); `odoo-bin db load --force` restored `vender_runtime23_restore` and byte-level `ir.attachment.raw.content` (`b'vender-runtime-23-native-zip-payload'`) and filestore path matched identically.
4. **`phonenumbers` + PDF/RTL**:
   - `phonenumbers` `8.12.57` verified; official `phone_validation` suite (`-u phone_validation --test-tags /phone_validation --stop-after-init`) passed (`31` test cases / `23` top-level tests, `0 failed, 0 error(s)`).
   - `wkhtmltopdf 0.12.6.1 (with patched qt)` generated a 1-page PDF from RTL Arabic HTML (`PyPDF2.PdfReader`); `rtlcss 4.3.0` converted `margin-left: 10px` to `margin-right: 10px`.

## Dependency Inventory and OSV Vulnerability Scan

Extracted from `/usr/share/vender-runtime/` on `vender/base-runtime:20.0`:
- **Debian binary packages (`dpkg.tsv`)**: `287` (`292` in `20.0-dev`)
- **Debian source packages (`dpkg-source.tsv`)**: `228` (`233` in `20.0-dev`)
- **Python distributions (`python.json`)**: `75` (`77` in `20.0-dev`)
- **Locked npm packages (`rtl-package-lock.json`)**: `7` (`rtlcss@4.3.0` + 6 runtime dependencies)

### OSV Scan Results (`api.osv.dev`, 2026-12-13)

1. **Ubuntu `24.04` LTS source packages** (`224` Ubuntu sources queried; `4` external sources excluded for separate review):
   - Matched sources: `47 / 224` (`363` distinct Ubuntu advisories).
   - **Priority breakdown**: `critical: 0`, `high: 0`, `medium: 344`, `low: 16`, `negligible: 3`.
   - Top matched packages (all `medium` / `low` / `negligible` per Canonical Ubuntu Security priority): `nodejs` `18.19.1+dfsg-6ubuntu5` (`90` medium), `node-undici` `5.26.3+dfsg1+~cs23.10.12-2` (`75` medium), `pypdf2` `2.12.1-4` (`56` medium), `python3.12` `3.12.3-1ubuntu0.18` (`21` medium), `libsass` `3.6.5+20231221-3` (`5` medium, `6` low), `libxml2` `2.9.14+dfsg-1.3ubuntu3.10` (`9` medium, `1` negligible), `soupsieve` `2.5-1` (`9` medium), `gnutls28` `3.8.3-1.1ubuntu3.6` (`8` medium).
2. **Locked npm packages (`rtlcss` graph)**: `0 / 7` matches (`[]`).
3. **PyPI unadjusted exact-version matches**: `19 / 75` distributions have upstream PyPI advisories (top: `pillow 10.2.0`, `urllib3 2.0.7`, `cryptography 41.0.7`, `Werkzeug 3.0.1`, `Jinja2 3.1.2`); Ubuntu Noble maintains security backports on distro packages (`10.2.0-1ubuntu1.5`, etc.), so upstream PyPI version numbers alone do not establish unpatched exposure — review Ubuntu CVE status alongside exposure.
4. **Excluded external packages (reviewed separately)**:
   - PGDG (`postgresql-17` `17.12-1.pgdg24.04+1`, `postgresql-19` `19.0-2.pgdg24.04+1`, `postgresql-common` `297.pgdg24.04+1`): current PG 17 client line from official PGDG APT; client tools only, no PostgreSQL server daemon.
   - `wkhtmltox` (`1:0.12.6.1-3.jammy`): upstream QtWebKit 0.12.6.1 release is legacy/unmaintained upstream. Treat report templates as trusted server-side inputs, disable external network fetches from untrusted HTML (`vender/dev` defaults to an `internal: true` network), and restrict exposure.

## Acceptance Boundary

This validation covers clean runtime construction, dependency completeness, hardening, compatibility, and baseline vulnerability inventory. Full foundational technical release and production security acceptance remain gated under `#24` and downstream deployment security reviews.
