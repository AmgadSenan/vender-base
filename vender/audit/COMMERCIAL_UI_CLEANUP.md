# Commercial UI cleanup (#41)

Base revision: 0d8b11d35df3a0a8c986594a7e2538c3e84f4a93.

- Remove the native app/theme marketplace menus and their URL actions; retain local app management.
- Remove the hidden Enterprise inter-company settings toggle; retain its legacy field for potential reviewed future extensions.
- Keep the upgrade_boolean compatibility widget but replace its promotion with a local unavailable-feature message; remove the commercial label badge, external video, external purchase URL and user-count transfer. Update related JS tests.
- Remove the unused Odoo Accounts session route (no callers found in the retained source); preserve normal local authentication/session and MFA routes. Set the legacy support_url session key to false rather than an Odoo purchase link.
- Remove the upstream online-services notice in the database creation form and unused subscription-expiration calculation in the About widget. Keep the existing Vender edition text, Odoo attribution, LGPL and public technical documentation links.
- Use the existing Vender mark in the optional portal record sidebar.

No module-set change, no new dependency, no product or trial checkout changes. This is targeted cleanup, not a general ban on external URLs or a complete egress audit. Absent-module settings and broader identity/defaults are a separate review. Historical database upgrades and product override consolidation still require acceptance. Browser JS tests were revised but the browser test image is not available in the current local runtime; no authenticated visual acceptance is claimed.

## Verified acceptance

Fresh Arabic database in isolated Compose project vender-vb41-qa, standard 20.0-dev runtime: 27 catalog records, 15 default installed, zero commercial placeholders, zero external-store menu/action XML IDs. Native TestSessionInfo and TestUpdateNotification: 5 tests, zero failures/errors. Explicit portal installation (18 installed including its two missing dependencies), TestPager and TestPortalWizard: 8 tests, zero failures/errors. Persistent server healthy and login HTTP 200; exit 0, QA containers, network and volumes removed. Temporary test server logged rejected health probes during tests and cursor-closed/HTTP 500 probes on shutdown, after successful test summaries. Original local trial login HTTP 200; unchanged. Static targeted assertions, Python/XML syntax and git diff --check passed; HTML parsed as HTML. Catalog has no missing declared dependencies or targeted vendor endpoint signals; this does not certify absence of every possible external link or egress.
