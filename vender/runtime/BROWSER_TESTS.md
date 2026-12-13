# Optional browser-test environment (not runtime)

Odoo's native HttpCase/tour harness locates a browser using `ODOO_BROWSER_BIN`. Keep the browser and its shared-library dependencies out of the production dependency image. One supported option is Google's signed Linux Chrome stable package (not Chromium's Ubuntu Snap transition package). It is an optional third-party development tool, not a Vender dependency distributed in this repository.

The signed Google APT metadata dated 2026-12-12 identifies the amd64 package `google-chrome-stable_159.0.8154.58-1_amd64.deb` (151,925,020 bytes, SHA-256 `5ab9d93f3a84a2b1d9b5f40ef0561a5f67a242c073988054654f97ba2fa98e9a`). The verified metadata and package version must be refreshed deliberately when the browser is updated. Obtain the package from the [official repository](https://dl.google.com/linux/chrome/deb/pool/main/g/google-chrome-stable/google-chrome-stable_159.0.8154.58-1_amd64.deb), verify it against signed Google repository metadata and the recorded SHA-256, and place it in a dedicated local directory (never in Git).

```bash
docker build --pull=false \
  --build-arg VENDER_RUNTIME_IMAGE=vender/base-runtime:clean-candidate \
  --build-context browser_package=browser_package \
  -f vender/runtime/Dockerfile.browser -t vender/base-runtime:browser-tests .
```

Select the test image using the existing Compose runtime override in an isolated test project and fresh database. Stop the running server before one-shot module/test commands, set `ODOO_BROWSER_BIN=/usr/bin/google-chrome`, and select a real native browser test via `--test-tags`. Inspect the result for test execution, not only an exit code: Odoo skips browser tests if its executable cannot be found. Do not attach this browser-test image to Business/production.

The browser package metadata has been verified, but the browser artifact/build and tour execution still require validation. This is a proposed optional setup rather than a passed browser test.
