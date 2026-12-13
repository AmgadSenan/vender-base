# Curated General Settings (#43)

Base 0941031d765b8ef04cd1e1d01f67e23f2569d1c6 (#42 merged).

Remove seven install controls from base_setup (OAuth, LDAP, Unsplash, geolocation, reCAPTCHA, Cloudflare Turnstile, Google Places autocomplete) and two from mail (Gmail and Outlook authentication modules). These native addons are absent from the approved source. This is a view-level change: retain the legacy model fields, and a named integration div as an extension anchor. Any future addon relying on a removed setting or an XPath targeting the previous integration block must restore/adapt its view at admission. No module admitted or installed by this change.

Keep company, users, access, API keys, languages, currency, document layout, password/MFA, email server and alias management, activity configuration, email template controls, and optional portal settings. Direct provider features already implemented by mail (Klipy GIFs, Google translation, custom ICE/SFU and Twilio ICE) remain explicit opt-in configurations. Their service policies are separate from this absent-module control review; no new provider is configured.

Static validation: every module_* field referenced by the retained settings XML resolves to an existing native addon. Python and XML checks and git diff --check. The added regression checks the fully inherited settings view, presence of retained settings, absence of references to unavailable modules, and save without changing module states. No browser visual review or downstream migration is implied. The local trial remains unchanged.

## Verified acceptance

Isolated Compose project vender-vb43-qa, standard 20.0-dev runtime, Arabic ar_001 fresh database. TestResConfig.test_no_install plus TestCuratedSettings: 2 passed, no failures/errors; 15 default modules installed. Explicit portal installation and base_setup update on that disposable database: TestCuratedSettings rerun passed, 18 installed including portal dependencies. Combined view includes portal API-key setting; settings save did not change module states. Persistent server healthy, login HTTP 200, command exit 0; isolated containers, volumes and network removed. One-shot shutdown health probes logged cursor-closed/HTTP 500 after successful summaries. Three targeted test executions, not a complete native suite; no existing product database upgrade or authenticated browser rendering verified.
