# Curated native addon source

Historical initial curation (#37). For the subsequent optional admission of ten shared addons, see [SHARED_TECHNICAL_ADMISSION.md](SHARED_TECHNICAL_ADMISSION.md).

Issue #37. Parent candidate: PR #36, commit `0541cf9997069b65dfe16adac13ab75e6f2a5c6c`. The current source is intentionally not the entire Odoo distribution. Preserve upstream Git history, engine code and legal notices.

## Retention decisions

- Retain the 15 default roots in `vender/technical-core.json`: their complete declared dependency closure is the same 15.
- Retain rpc (native server-wide startup module) and http_routing (MockRequest import required for web test discovery), without installing either by default. Defer the six remaining candidates (api_doc, base_address_extended, web_hierarchy, portal, auth_oauth, auth_ldap). Their names are recorded as deferred candidates, not installed roots.
- Defer standalone upstream test addons. No need for them was established by the current acceptance procedure; keep tests embedded in retained addons and engine tests/code. Tests requiring absent fixtures must wait for explicit fixture admission.
- Remove every other top-level native addon directory under addons/ and odoo/addons/ with a manifest. Do not modify the absent business modules to make them compatible.

## Restore and admit a native addon

1. Identify a compatible pinned upstream revision (the baseline upstream revision is recorded in the technical profile) and inspect the addon and all transitive dependencies. Inspect imports, assets, XML IDs, external-service calls, optional bridges and auto-install behavior beyond manifests.
2. Restore only the selected paths from Git, for example `git restore --source=<reviewed-upstream-sha> -- addons/<addon>` in a task branch. Restore required dependency paths in the same reviewed change. Do not restore an unreviewed entire upstream addons tree.
3. Adapt incompatible or commercial-service-dependent functionality only for admitted scope. Preserve notices and document changes.
4. Update the default or approved optional roots/profile and regenerate the catalog. Validate exact source set (default closure plus required support), dependencies and representative fresh/upgrade tests. Merge after review.

Upstream sync must preserve the curated set rather than automatically reintroducing deleted addon directories. This is not a history rewrite and does not reduce existing Git object storage. Existing database and downstream activation remain separate decisions; do not switch a database with installed absent modules to the curated source. No downstream migrations are implied by this change.

## Validation scope

Native source-only curation; no runtime image rebuild or production deployment. Standalone test addon support is not claimed. Current default core and targeted native tests are the acceptance scope.

## Verified fresh-core acceptance (2026-12-13)

The initial 15-source-only attempt identified two implicit requirements: rpc is loaded by the native server-wide defaults, and web test discovery imports http_routing.tests.common.MockRequest. Restored both from the parent candidate; neither is installed by default.

Second isolated Compose run (vender-curated-qa, standard 20.0-dev runtime): fresh Arabic ar_001 database, exactly 17 catalog records, 15 installed, rpc/http_routing uninstalled, zero Enterprise placeholders. Native TestUpdateNotification and TestIcons: 3 tests, zero failures/errors. Persistent test server healthy and login HTTP 200. Exit code 0. The one-shot test server logged cursor-closed/HTTP 500 health probes during shutdown after the successful test summary; the separate persistent server was healthy. Test containers, volumes and network removed. No downstream upgrade or existing database migration tested.

Source inventory: 17 top-level native manifests, no missing declared dependencies, 643 fewer modules than original VB-01 baseline (97.4% reduction). The parent candidate contained 649 manifests. No retained native module code modified by this curation step.
