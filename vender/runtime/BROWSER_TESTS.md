# Optional Browser-Test Environment (Not Runtime)

Odoo's native `HttpCase` / tour test harness locates a browser via `ODOO_BROWSER_BIN`. Keep browser binaries and GUI shared libraries out of both the production (`vender/base-runtime:20.0`) and standard development (`vender/base-runtime:20.0-dev`) runtime images.

One supported option on Ubuntu 24.04 is Google's signed Linux Chrome stable `.deb` package (Ubuntu's `chromium-browser` APT package is a Snap transition wrapper and will not run inside containers). It is an optional third-party test tool and is never committed to Git.

1. Obtain `google-chrome-stable_159.0.8154.58-1_amd64.deb` (`151,925,020` bytes, SHA-256 `5ab9d93f3a84a2b1d9b5f40ef0561a5f67a242c073988054654f97ba2fa98e9a`, per signed Google APT metadata dated `2026-12-12`) from Google's official repository and verify its SHA-256 in a separate local directory (`browser_package`).
2. Build the optional browser-test image atop `vender/base-runtime:20.0-dev`:

```bash
docker build --pull=false \
  --build-arg VENDER_RUNTIME_IMAGE=vender/base-runtime:20.0-dev \
  --build-context browser_package=/path/to/browser_package \
  -f vender/runtime/Dockerfile.browser -t vender/base-runtime:browser-tests .
```

3. Use `VENDER_RUNTIME_IMAGE=vender/base-runtime:browser-tests` only in an isolated test Compose project (`stop odoo` before running `--test-tags`), and verify actual tour execution in test logs (`ODOO_BROWSER_BIN=/usr/bin/google-chrome` is set in the image). Never use this image in Business or production.

*Status*: `Dockerfile.browser` syntax-checked (`docker build --check` passed); browser package download and full tour execution remain optional and were not executed during `#23`.
