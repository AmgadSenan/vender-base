# VB-02: approved-core commercial exclusions

Issue [#34](https://github.com/AmgadSenan/vender-base/issues/34); approved source baseline `a451bab9aadfcb2303e2bb2cbe8aa8b0f731135f`. The scope is the 15 approved default technical roots and their declared dependency closure. The remaining native addons are unapproved reference source.

## Removed source

- iap, iap_mail, iap_crm
- crm_iap_enrich, crm_iap_mine, website_crm_iap_reveal
- partner_autocomplete, pos_partner_autocomplete
- snailmail, snailmail_account
- mysubscription

The historical upstream and Vender Git revisions retain their source. Reintroduction of an excluded addon or service requires explicit review. No repair of unapproved reference addons is performed.

## Approved core adjustments

- base: stop seeding the 20 unavailable Enterprise module placeholders; remove two Odoo commercial upgrade links without changing normal native installation or upgrade controls.
- mail: disable publisher update notification cron for fresh databases and replace its network call with an empty local notification result, retaining model/method/XML-ID compatibility. The ordinary email queue, messaging and mail gateway are unchanged.
- audit: report missing dependencies for unapproved source while rejecting missing approved dependencies; catalog distinguishes approved scope.

## Boundaries

The source exclusions target Odoo commercial IAP and subscription modules, not every third-party or Odoo-mediated service. Remaining approved-core external calls and promotional links need targeted review. Native discovery of other unapproved modules is not blocked by this change; some cannot be installed as-is. Do not install them before admission. This is not a migration procedure for existing databases: installed excluded modules must be reviewed and removed/migrated on a compatible revision first; existing commercial placeholder cleanup and inactive cron state need upgrade verification. The publisher call itself is now offline even if the legacy cron remains active. No downstream activation or production changes are authorized.

## Verified fresh-core acceptance (2026-12-13)

Isolated Docker Compose project `vender-vb02-core-qa`, runtime `vender/base-runtime:20.0-dev`, fresh DB, explicit 15 roots, skip auto-install, no demo, `ar_001`. Native test filter `/mail:TestUpdateNotification`: 2 tests, 0 failures/errors, including a mocked-network regression. PostgreSQL assertions: exactly 15 installed modules, zero rows for the 11 excluded modules, zero commercial placeholders (`to_buy`), publisher cron inactive. Exit code 0. Health-check requests produced cursor-closed/HTTP 500 messages during one-shot shutdown after the test summary; Compose also reported a jobs-extension cleanup warning, but removed the isolated containers, volumes and network. No existing database migration or downstream deployment tested.

Updated catalog regenerated twice with matching SHA-256 `55a666b4aa7ddd7dfdc2289f1d062ee831cfbd1ce6ea994800cd6adc7b0469b8`. The historical full catalog remains in the VB-01 commit.
