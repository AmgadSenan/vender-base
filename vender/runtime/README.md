# Vender Base Runtime

Source-independent `amd64` dependency images for Vender Base on Odoo Community `20.0`. The Odoo source tree is mounted read-only at runtime (`/opt/odoo:ro`) and is never embedded inside the image.

## Targets and Environment Separation

`vender/runtime/Dockerfile` separates production, development, and optional browser testing:

| Target / Recipe | Image Tag Convention | Included / Excluded |
|---|---|---|
| `Dockerfile --target runtime` (default) | `vender/base-runtime:20.0` | Official Odoo 20.0 Debian/Python deps (`setup/debinstall.sh -l` + `debian/control`, primary Noble alternatives), pinned PGDG `postgresql-client-17`, `python3-phonenumbers`, `python3-markdown2`, `python3-ldap`, `python3-serial`, `python3-usb`, `python3-odf`, `python3-pdfminer`, `python3-slugify`, locked `rtlcss@4.3.0`, patched-Qt `wkhtmltox 0.12.6.1-3`. Excludes `watchdog`, `pip`, `npm`, `gnupg`, Chromium, and Odoo source. |
| `Dockerfile --target dev` | `vender/base-runtime:20.0-dev` | Extends `runtime` with `python3-watchdog` for native `odoo-bin --dev=reload`. |
| `Dockerfile.browser` (optional) | `vender/base-runtime:browser-tests` | Extends `20.0-dev` with verified `google-chrome-stable` and `ODOO_BROWSER_BIN=/usr/bin/google-chrome` for isolated browser tour testing only. |

## Build Inputs and Commands

- **Base image**: `ubuntu:24.04@sha256:78d4744ead1f5b19b04d0df558ab182a5300903900755e515b2ca4d10eb2044d`, pinned to Ubuntu APT snapshot `20261213T000000Z` after CA certificate bootstrap.
- **PGDG PostgreSQL 17 client**: `vender/runtime/pgdg.asc` (SHA-256 `0144068502a1eddd2a0280ede10ef607d1ec592ce819940991203941564e8e76`, fingerprint `B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8`), scoped via `signed-by` with pinned `postgresql-client-17=17.12-1.pgdg24.04+1`, `postgresql-client-common=297.pgdg24.04+1`, and `libpq5=19.0-2.pgdg24.04+1`. If a pinned version leaves the live PGDG suite, override `--build-arg PGDG_URI=https://apt-archive.postgresql.org/pub/repos/apt --build-arg PGDG_SUITE=noble-pgdg-archive`.
- **RTL compiler**: `rtlcss@4.3.0` installed in an isolated `rtl-builder` stage via `npm ci --omit=dev --ignore-scripts --no-audit --no-fund` against `vender/runtime/package-lock.json` (`npm` does not enter `runtime`).
- **Patched-Qt wkhtmltox**: Supply `wkhtmltox_0.12.6.1-3.jammy_amd64.deb` (SHA-256 `4f723b2691ad8638a9df960e0421d346d7315083e3583a334f33362280ddba15`, matching upstream Odoo's SHA-1 `967390a759707337b46d1c02452e2bb6b2dc6d59`) from a separate local directory via `--build-context report_package=...` (never commit `.deb` artifacts to Git).

```bash
# Verify the local report package checksum
sha256sum /path/to/report_package/wkhtmltox_0.12.6.1-3.jammy_amd64.deb
# Expected: 4f723b2691ad8638a9df960e0421d346d7315083e3583a334f33362280ddba15

# Build production-oriented runtime target
docker build --pull=false --target runtime \
  --build-context report_package=/path/to/report_package \
  -f vender/runtime/Dockerfile -t vender/base-runtime:20.0 .

# Build development target (adds python3-watchdog)
docker build --pull=false --target dev \
  --build-context report_package=/path/to/report_package \
  -f vender/runtime/Dockerfile -t vender/base-runtime:20.0-dev .
```

## Runtime Contract and Security

- Executes as non-root UID/GID `100:101` (`odoo:odoo`); requires readable mounted Odoo source at `/opt/odoo/odoo-bin` (exits `78` otherwise).
- Records build inventories at `/usr/share/vender-runtime/{dpkg.tsv,dpkg-source.tsv,python.json,rtl-package-lock.json}` using standard `dpkg-query` and Python `importlib.metadata`.
- Reproducibility/availability limits: initial uncached `base` builds fetch `ca-certificates` unpinned from `archive.ubuntu.com` before switching to `UBUNTU_SNAPSHOT`, and live `noble-pgdg` requires `apt-archive.postgresql.org` (`PGDG_URI`/`PGDG_SUITE`) or pin updates once a pinned PGDG release is superseded.
- See [SECURITY_VALIDATION.md](SECURITY_VALIDATION.md) and [evidence/](evidence/) ([rebuild-inventory-diff.txt](evidence/rebuild-inventory-diff.txt), [ubuntu-osv-20.0.tsv](evidence/ubuntu-osv-20.0.tsv), [pypi-osv-20.0.tsv](evidence/pypi-osv-20.0.tsv), [external-packages-review.tsv](evidence/external-packages-review.tsv)) for verified uncached rebuild comparison, vulnerability disposition, material risk mitigations, and `#24` acceptance boundaries, and [BROWSER_TESTS.md](BROWSER_TESTS.md) for optional browser test setup.
