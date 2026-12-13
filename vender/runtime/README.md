# Vender Base runtime

This is a source-independent, amd64 dependency image for the Odoo Community 20.0 source. Build it from the repository root. It contains no Odoo application source and does not install or deploy Business. It is an **unaccepted candidate** until the build, runtime and security evidence is reviewed.

## Inputs and build

- Ubuntu 24.04 LTS base image pinned in the Dockerfile, with the Ubuntu APT snapshot set to 2026-12-13 UTC. The initial CA bootstrap uses the signed noble release; subsequent packages and base updates use the snapshot.
- Odoo's native `setup/debinstall.sh -l` and `debian/control` determine the packaged dependencies. Additional packages cover the official Odoo container/report/RTL requirements and supported integrations. The generic PostgreSQL client is replaced by the explicit PGDG 17 client.
- PGDG packages are version-pinned, with its repository signing key scoped via `signed-by`. If a pinned version leaves the live repository, use the official archive (`--build-arg PGDG_URI=https://apt-archive.postgresql.org/pub/repos/apt --build-arg PGDG_SUITE=noble-pgdg-archive`).
- npm dependencies are pinned in `package-lock.json`; use `npm ci` (no lifecycle scripts).
- The patched-Qt report package is the same amd64 release referenced by the upstream Odoo 20.0 Dockerfile. The verified local artifact must be available in a separate directory; do not add the binary to Git.

```bash
# report_package is a local directory containing only the verified package.
sha256sum report_package/wkhtmltox_0.12.6.1-3.jammy_amd64.deb
# Expected: 4f723b2691ad8638a9df960e0421d346d7315083e3583a334f33362280ddba15
docker build --pull=false --build-context report_package=report_package \
  -f vender/runtime/Dockerfile -t vender/base-runtime:clean-candidate .
```

The report package is available from [the upstream release](https://github.com/wkhtmltopdf/packaging/releases/tag/0.12.6.1-3). Its SHA-1 also matches the upstream Odoo Docker recipe (`967390a759707337b46d1c02452e2bb6b2dc6d59`). BuildKit cache mounts preserve APT indexes/archives and npm downloads across builds; the cached archives remain subject to APT/package integrity verification. The image is not a bit-for-bit reproducibility claim: record the resulting image ID, base digest, build input hashes, installed versions, and the actual repository metadata used. Refresh snapshots and pinned versions deliberately after security review.

## Development compatibility

Use the existing `vender/dev/compose.yaml` with an explicit `VENDER_RUNTIME_IMAGE` override in a new isolated Compose project and fresh synthetic database; do not replace the accepted local development image or use real product data for acceptance. The image keeps the existing UID/GID 100:101, entrypoint, source mount paths, and data directory. Python code changes still require only a service restart; module upgrades use the approved lifecycle.

Use native `odoo-bin db dump` / `db load` against the isolated PostgreSQL 17 database after confirming the new client and matching source/runtime. Verify the filestore attachment contents after restore. Use the official phone-validation tests, check patched Qt PDF/RTL rendering, and confirm the non-root user and absence of source in the image.

The optional browser test environment is separate from the runtime. Odoo's `odoo/tests/common.py` supports `ODOO_BROWSER_BIN` and automatically locates Chrome/Chromium. Use a compatible Linux amd64 browser from a verified official package, with its required shared libraries, only in the isolated test container. Ubuntu's `chromium-browser` apt package is a Snap transition package, not a usable container browser. See `BROWSER_TESTS.md` for the optional build. Browser tours must not be reported as passed when the browser is missing or tests are skipped.

## Security and acceptance

Use signed repositories, pinned external inputs, a non-root runtime and read-only source mounts. Retain a package inventory including source-package/version for Ubuntu security advisory matching, Python distribution versions and npm lock entries. Check the **actual built image**, not the proposed package list, against current Ubuntu security advisories and OSV or an equivalent scanner; review distro backports and unresolved findings. PGDG and wkhtmltox need their own upstream advisory review. Patched Qt is necessary for report compatibility but not a guarantee of security; treat reports as trusted templates and restrict external access. Do not expose development credentials or publish a release until the separate acceptance gate in #24.

References: [Odoo source install](https://www.odoo.com/documentation/20.0/administration/on_premise/source.html), [official Odoo Dockerfile](https://github.com/odoo/docker/blob/5e49be1d5df773e6d07df0b51eee54fde8091c56/20.0/Dockerfile), [Ubuntu snapshots](https://ubuntu.com/server/docs/how-to/software/snapshot-service/), [PGDG APT](https://wiki.postgresql.org/wiki/Apt).
