# Standard Runtime and Security Validation (#23)

Validation date: `2026-12-13` (against `vender/20.0` base `2a1e0266cef817a5b3c251d9eb29287df362bd44`).

## Inspectable Evidence Artifacts

- [evidence/rebuild-inventory-diff.txt](evidence/rebuild-inventory-diff.txt): Uncached `--no-cache` build comparison (`sha256sum`, line counts, BuildKit cache-mount behavior, and `diff -u` on all 4 inventories).
- [evidence/ubuntu-osv-20.0.tsv](evidence/ubuntu-osv-20.0.tsv): Full `365`-row Ubuntu `24.04:LTS` OSV table (`source_package`, `advisory_id`, `cve_ids`, `ubuntu_priority`, `ubuntu_status`, `fixed_version`, `cvss_v3_score`, `cvss_v3_severity`, vectors, `disposition`, `notes`).
- [evidence/pypi-osv-20.0.tsv](evidence/pypi-osv-20.0.tsv): Full `209`-row PyPI exact-version OSV table mapped to Ubuntu `dpkg` sources and cross-referenced against open `ubuntu-osv-20.0.tsv` CVEs.
- [evidence/external-packages-review.tsv](evidence/external-packages-review.tsv): Targeted upstream/OSV/Debian security review for the `4` excluded external source packages (`postgresql-17`, `postgresql-19`, `postgresql-common`, `wkhtmltox`).

## Built Images and Rebuild Verification

| Target | Tag | Image ID | Size (bytes) | Non-Root User | Layers |
|---|---|---|---|---|---|
| `runtime` | `vender/base-runtime:20.0` | `sha256:9e2b61016d3219ad3385ffee5b7208f75db4c090b6ffc3643fba474b9f8499ca` | `1,222,212,337` | `100:101` | `14` |
| `dev` | `vender/base-runtime:20.0-dev` | `sha256:aa19e2927abde949ee19c0250b2965db679e74a515585258ffb963ee540e8a84` | `1,226,531,286` | `100:101` | `15` |

### Uncached-Layer Rebuild (`--no-cache --pull=false`)

Executed at `2026-12-13T14:14:21Z` (duration `1325s`, exit code `0`, `0` BuildKit RUN layer cache hits) while retaining persistent BuildKit download cache mounts (`vender-base-noble-archives`, `vender-base-noble-lists`, `vender-base-npm`) and local verified `wkhtmltox`:

```bash
docker build --no-cache --pull=false --progress=plain --target runtime \
  --build-context report_package=/home/amgad/projects/vender-base-package-cache/external/report-package-verified \
  -f vender/runtime/Dockerfile -t vender/base-runtime:20.0-rebuild-check .
```

- **Temporary rebuilt image**: `vender/base-runtime:20.0-rebuild-check` (`sha256:11ff88610098122672393feda681bf29f4d6fb7955dd2bbe08f57be2e6f5afce`, `1,222,209,474` bytes, `14` layers, `100:101`; removed after verification). Exact image-ID equality across uncached rebuilds is not expected or required due to timestamps, fontconfig caches, and OCI attestation metadata.
- **Cache-mount reuse observed in plain build log**: `npm ci` reused `/root/.npm` (`added 7 packages in 2s`); APT reused cached archives partially (`12.5 MB/15.4 MB`, `120 MB/152 MB`, `9492 kB/26.8 MB`) alongside snapshot/PGDG fetches (`1161 kB`, `48.1 MB`, `10.6 MB`).
- **Full 4-inventory comparison (`/usr/share/vender-runtime/*`)**: **`ALL_4_IDENTICAL`** (`diff -u` returned zero differences across all 4 files — `dpkg.tsv` `287` lines `8d3e4002...`, `dpkg-source.tsv` `228` lines `3d055ded...`, `python.json` `302` lines `b3b698c5...`, `rtl-package-lock.json` `108` lines `e2df60a3...`). Sanity checks on the rebuilt image confirmed `uid=100(odoo) gid=101(odoo)`, `OPT_ODOO_COUNT=0`, `pg_dump (PostgreSQL) 17.12`, `wkhtmltopdf 0.12.6.1 (with patched qt)`, and `rtlcss version: 4.3.0`. Full diff: [evidence/rebuild-inventory-diff.txt](evidence/rebuild-inventory-diff.txt).
- **Syntax checks**: `docker build --check` passed on both `Dockerfile` and `Dockerfile.browser`.

### Reproducibility and Availability Limits

1. **Unpinned `ca-certificates` bootstrap**: `base` temporarily enables `http://archive.ubuntu.com/ubuntu noble main` (frozen 24.04 GA pocket) to install `ca-certificates` before HTTPS `snapshot.ubuntu.com` is usable; `runtime` then upgrades `ca-certificates` to `20261130ubuntu0.24.04.1` from snapshot `20261213T000000Z`. Requires `archive.ubuntu.com` reachability during initial uncached `base` builds.
2. **Live rolling PGDG repository with exact version pins**: `noble-pgdg` (`https://apt.postgresql.org/pub/repos/apt`) drops superseded versions as new point releases appear, causing `PG_CLIENT_VERSION=17.12-1.pgdg24.04+1`, `PG_COMMON_VERSION=297.pgdg24.04+1`, or `LIBPQ_VERSION=19.0-2.pgdg24.04+1` to fail closed once superseded unless overridden via `--build-arg PGDG_URI=https://apt-archive.postgresql.org/pub/repos/apt --build-arg PGDG_SUITE=noble-pgdg-archive` or explicitly bumped.
3. **External infrastructure & out-of-band binary**: Uncached rebuilds with cold BuildKit caches depend on `snapshot.ubuntu.com`, `registry.npmjs.org` (integrity-checked via SHA-512 in `package-lock.json`), and local out-of-band `wkhtmltox_0.12.6.1-3.jammy_amd64.deb` (`4f723b2691ad8638a9df960e0421d346d7315083e3583a334f33362280ddba15`).

## APT Package Index and Pending Upgrade Verification

The shipped image intentionally clears `/var/lib/apt/lists` (`IMAGE_LISTS_COUNT=0` via BuildKit cache mount), so running `apt-get -s upgrade` without `apt-get update` proves nothing about current patch status. Both checks below ran inside disposable root containers at **`2026-12-13T14:18:03Z`**:

- **Check A (Configured sources: pinned Ubuntu `Snapshot: 20261213T000000Z` + live `noble-pgdg`)**:
  - `0` Ubuntu packages upgradable (snapshot matches installed Ubuntu packages).
  - `1 upgraded, 0 newly installed, 0 to remove and 0 not upgraded`: `python3-psycopg2` (`2.9.9-1build1` Ubuntu Noble -> `2.9.10-1.pgdg24.04+1` `noble-pgdg`) because `pgdg.list` is added after the Ubuntu install step and `python3-psycopg2` is not pinned to PGDG.
- **Check B (Unpinned live Ubuntu `noble` / `noble-updates` / `noble-security` + live `noble-pgdg`)**:
  - Produced the same simulation (`1 upgraded`: `python3-psycopg2` from `noble-pgdg`; `0` newer Ubuntu security or update releases beyond snapshot `20261213T000000Z` at `2026-12-13T14:18:03Z`).
- **Live `apt-cache policy` for PGDG binaries**: Confirmed installed versions match the latest `noble-pgdg` candidates for `postgresql-client-17` (`17.12-1.pgdg24.04+1`), `postgresql-client-common` (`297.pgdg24.04+1`), and `libpq5` (`19.0-2.pgdg24.04+1`).
- **Index & date limitations**: Checks reflect Ubuntu main/universe (`noble`, `noble-updates`, `noble-security`), `noble-pgdg`, and OSV/upstream feeds as indexed on `2026-12-13` (`14:18Z–14:27Z`); Ubuntu Pro / ESM pockets are not enabled. Checking against a pinned snapshot verifies only consistency with that snapshot, not newly published CVEs.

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

## Dependency Inventory and Vulnerability Review (`2026-12-13`)

Extracted from `/usr/share/vender-runtime/` on `vender/base-runtime:20.0`:
- **Debian binary packages (`dpkg.tsv`)**: `287` (`292` in `20.0-dev`)
- **Debian source packages (`dpkg-source.tsv`)**: `228` (`233` in `20.0-dev`)
- **Python distributions (`python.json`)**: `75` (`77` in `20.0-dev`; all `75` map cleanly to Ubuntu `dpkg` source packages)
- **Locked npm packages (`rtl-package-lock.json`)**: `7` (`rtlcss@4.3.0` + 6 runtime dependencies)

### 1. Ubuntu `24.04:LTS` OSV Scan (`224` Ubuntu Sources, Excludes 4 External)

Queried `https://api.osv.dev` (`querybatch` + full `/v1/vulns/<id>` metadata) at `2026-12-13T14:20:53Z`: **`47 / 224`** matched source packages, **`365` rows** (`363` distinct OSV IDs), **`0` applicable Ubuntu 24.04 LTS fixes available** (`ubuntu_status=unfixed_in_ubuntu_24.04_lts` on every row). Full evidence: [evidence/ubuntu-osv-20.0.tsv](evidence/ubuntu-osv-20.0.tsv).

| Metric | Counts |
|---|---|
| **Canonical Ubuntu Security Priority** | `medium: 346`, `low: 16`, `negligible: 3`, `high: 0`, `critical: 0` |
| **Global CVSS v3 Base Severity** | `CRITICAL: 8`, `HIGH: 123`, `MEDIUM: 161`, `LOW: 45`, `UNKNOWN: 28` (`25` CVSS v4 only, `3` unrated) |
| **Priority × Global CVSS Matrix** | `medium\|CRITICAL: 8`, `medium\|HIGH: 114`, `medium\|MEDIUM: 156`, `medium\|LOW: 40`, `medium\|UNKNOWN: 28`, `low\|HIGH: 6`, `low\|MEDIUM: 5`, `low\|LOW: 5`, `negligible\|HIGH: 3` |

- **Distinction between Canonical priority and global CVSS**: Canonical assigns `medium`/`low`/`negligible` based on Ubuntu exploitability/impact context; many upstream records still carry `HIGH` (`123`) or `CRITICAL` (`8`) base CVSS v3 scores without an Ubuntu 24.04 LTS fix.
- **Packages with Global CVSS `CRITICAL` (`8` rows)**: `node-undici` (`5`: `CVE-2026-109383`, `CVE-2026-109829`, `CVE-2026-13697`, `CVE-2026-1525`, `CVE-2026-84961`), `nodejs` (`2`: `CVE-2025-55130`, `CVE-2026-48930`), and `pillow` (`1`: `UBUNTU-CVE-2026-112902` / `CVE-2026-112902`, `9.1`, Ubuntu `medium`).
- **Top packages with Global CVSS `HIGH` (`123` rows)**: `node-undici` (`31`), `nodejs` (`31`), `pypdf2` (`23`), `libsass` (`8`), `soupsieve` (`4`), `cbor2` (`4`), `python-markdown2` (`3`), `glibc` (`3`), `python-urllib3` (`2`), and `1` each across `acl`, `icu`, `libfontenc`, `libxml2`, `libxslt`, `lxml-html-clean`, `node-busboy`, `openjpeg2`, `perl`, `pyasn1`, `python-certifi`, `python-docutils`, `systemd`, `util-linux`.
- **Usage context**: `nodejs`/`node-undici`/`libsass` are invoked only synchronously by Odoo asset bundling (`rtlcss` / SCSS) on local codebase assets—never as an internet-facing Node HTTP server or `undici` client—whereas `pillow`, `pypdf2`, `libxml2`, `libxslt`, `lxml-html-clean`, `python-markdown2`, and `python-urllib3` execute in Odoo request/attachment/PDF flows and require defense-in-depth controls.

### 2. Locked npm (`7` Packages) & PyPI Exact-Version Cross-Reference (`19 / 75`)

- **Locked npm (`rtlcss@4.3.0` graph)**: `0 / 7` OSV matches (`[]` at `2026-12-13T14:20:53Z`).
- **PyPI (`19 / 75` distributions, `209` rows)**: Upstream PyPI matches reflect unadjusted upstream version strings (`pillow 10.2.0` `81`, `urllib3 2.0.7` `16`, `Werkzeug 3.0.1` `14`, `cryptography 41.0.7` `14`, `soupsieve 2.5` `12`, `pyasn1 0.4.8` `12`, `lxml-html-clean 0.1.1` `10`, `Jinja2 3.1.2` `10`, `cbor2 5.6.2` `6`, `requests 2.31.0` `6`, etc.). Cross-referencing against [evidence/ubuntu-osv-20.0.tsv](evidence/ubuntu-osv-20.0.tsv) shows **`44 / 209`** overlap open Ubuntu 24.04 LTS CVEs (e.g., `soupsieve` `12/12`, `lxml-html-clean` `8/10`, `cbor2` `6/6`, `pillow` `5/81`, `urllib3` `2/16`, `Werkzeug` `2/14`), while **`165 / 209`** are not open in Ubuntu `24.04:LTS` OSV due to Canonical security backports or Canonical triage. Full table: [evidence/pypi-osv-20.0.tsv](evidence/pypi-osv-20.0.tsv).

### 3. Targeted Review of the 4 Excluded External Source Packages

Full table: [evidence/external-packages-review.tsv](evidence/external-packages-review.tsv).

- **`postgresql-17` (`17.12-1.pgdg24.04+1` -> `postgresql-client-17`)**: Latest PG 17 minor (`17.12`, released `2026-11-12`, EOL `2029-11-08`). `postgresql.org/support/security/` shows `0` unfixed CVEs for PG 17 on `2026-12-13` (`47` fixes applied in `17.12`, including client CVEs `CVE-2026-116330`, `CVE-2026-116325`, `CVE-2026-116314`, `CVE-2026-16240`). Client binaries only; no PG server daemon installed.
- **`postgresql-19` (`19.0-2.pgdg24.04+1` -> `libpq5`)**: Current PG major line (`19.0`, released `2026-11-19`, EOL `2031-11-19`). `0` unfixed upstream CVEs and `0` OSV matches; `python3-psycopg2` (`2.9.9-1build1` Ubuntu Noble) links dynamically against PGDG `libpq5`.
- **`postgresql-common` (`297.pgdg24.04+1` -> `postgresql-client-common`)**: Latest `noble-pgdg` candidate; `0` open issues in Debian Security Tracker and `0` OSV matches.
- **`wkhtmltox` (`1:0.12.6.1-3.jammy`)**: Final upstream release (`0.12.6.1-3`; upstream project archived January 2023). Carries unfixed **`CVE-2022-35583`** (`UBUNTU-CVE-2022-35583` / `DEBIAN-CVE-2022-35583`, SSRF — **Ubuntu `medium`** vs **global NVD CVSS 3.1 `9.8 CRITICAL`**) and bundles unmaintained legacy Qt 4.8.7 / QtWebKit 2.x (for scale context, Ubuntu 22.04 `qtwebkit-opensource-src` lists `744` OSV advisories).

## Material Unresolved Risks for Owner Acceptance & Mitigations

| Risk Area | Status / Scope | Mitigations & Acceptance Conditions |
|---|---|---|
| **`wkhtmltox` (`0.12.6.1-3`) & QtWebKit (`CVE-2022-35583`, `9.8 CRITICAL`)** | Unpatched upstream (project archived Jan 2023); required for Odoo QWeb PDF reports | Render only trusted server-side QWeb report templates; isolate container egress (`vender/dev` uses `internal: true` Docker network); disallow/sanitize untrusted HTML iframes/external asset fetches; run non-root (`100:101`). **Pending owner acceptance (`#23`/`#24`).** |
| **Unfixed Ubuntu 24.04 LTS CVEs with Global CVSS `CRITICAL`/`HIGH` (`8`/`123`)** | No Ubuntu 24.04 LTS patch released as of `2026-12-13` (notably `pillow` `CVE-2026-112902` `9.1 CRITICAL`, `pypdf2`, `libxml2`/`libxslt`/`lxml-html-clean`, `python-markdown2`, `urllib3`) | Restrict image/PDF/HTML/Markdown upload sizes and untrusted-user input paths; terminate TLS & rate-limit at reverse proxy; disable non-essential external fetches; keep `nodejs`/`node-undici`/`libsass` restricted to offline `rtlcss`/asset builds; re-scan regularly and bump `UBUNTU_SNAPSHOT` when Canonical ships fixes. **Pending owner acceptance.** |
| **Third-party PGDG client repository & `psycopg2` skew** | Trusts PGDG signing key (`pgdg.asc`); pulls `libpq5` from PG 19 line; Ubuntu `python3-psycopg2` (`2.9.9`) trails PGDG `2.9.10` | Key pinned by SHA-256 + `signed-by` scoping; versions explicitly pinned (`17.12`, `297`, `19.0-2`); monitor PGDG security announcements and decide in `#24` whether to track `python3-psycopg2` from PGDG or keep Ubuntu's package. **Pending owner acceptance.** |
| **External build availability (`archive.ubuntu.com`, `snapshot.ubuntu.com`, `noble-pgdg`, `wkhtmltox`)** | Initial uncached builds require online mirrors + local `report_package`; rolling PGDG drops superseded pins | Retain private BuildKit/mirror cache (`apt-archive.postgresql.org` fallback documented); archive verified `wkhtmltox` `.deb` internally for `#24` CI/CD pipelines. **Pending owner acceptance.** |

Full foundational technical release, CI/CD mirroring, and production deployment security sign-off remain gated under `#24`.
