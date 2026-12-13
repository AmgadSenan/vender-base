# VB-01: native addon and commercial-service audit

Tracking issue: [#30](https://github.com/AmgadSenan/vender-base/issues/30).
Baseline: `f5cd59fe2e03e77b63770534a230796ebab01704` on `vender/20.0`, checked against the remote on 2026-12-13. No Odoo runtime or addon changes are included.

## Current curated inventory

Issue #39 admits ten optional shared technical roots after the Vender Business review. The source now contains 27 native addons, while default installation remains 15. The optional dependency closure also contains http_routing, already retained as support. See [SHARED_TECHNICAL_ADMISSION.md](SHARED_TECHNICAL_ADMISSION.md).

### Historical initial curation (#37)

The initial curated source retained the 15 default technical roots and two necessary support addons (rpc and http_routing). The other 632 addons from the VB-02 candidate are removed; no standalone test addon is retained. The CSV is generated from the current curated source, not the historical upstream tree. The original 660-addon inventory remains in Git at the VB-01 merge commit, and the intermediate 649-addon inventory is retained in PR #36. See [CURATED_SOURCE.md](CURATED_SOURCE.md).

## Historical intermediate inventory after VB-02 source exclusions

The intermediate catalog in PR #36 reflected the checkout after removing 11 Odoo subscription/IAP-specific addons. The original 660-row catalog is preserved in Git at the VB-01 merge commit `642229fced8a5f8080efaa77e6e92a5b77d54c58`. The current scan lists 649 source manifests; the approved closure is still 15 and has no missing declared dependencies. Seven reference addons have direct missing dependencies (l10n_fr_pdp, l10n_in, l10n_pk_edi, l10n_pk_edi_pos, sms, test_crm_full, test_website_modules). Their repair is explicitly out of scope until admission. The generator reports unresolved references in the unapproved inventory and fails if an approved dependency is missing. The IAP reverse count after exclusion is only a residual declared-reference signal, not the original full dependency closure.

## Historical reproducible inventory (VB-01 baseline)

Run `python3 vender/audit/addon_catalog.py` from a clean checkout with the full tracked source. The generated CSV has 660 data rows, 34 application flags, all manifests declare LGPL-3, no missing declared dependencies, and one non-installable addon (iot_drivers). This is not a separate audit of bundled third-party assets or their licenses. The catalog records paths, dependencies, reverse closure including self, installability, auto-install, classification, rationale and source signal files.

| Proposed classification | Count |
|---|---:|
| keep_provisional | 334 |
| optional | 245 |
| adapt_review | 70 |
| remove_candidate | 11 |

The initial issue counts were refined using source signals: 17 more modules entered review. Repeated generation yielded identical SHA-256 `5fa6c9573048ce222e9b700f5cadb7643694839812b98799326aad6aee5bcafa`. 41 addons have targeted source signals. The scan is intentionally conservative: it detects literal IAP references, selected commercial links and Odoo subdomains in tracked Python, XML and JS, omitting translations, test directories and bundled libraries; it does not prove lack of dynamically constructed endpoints, indirect calls or references outside those files. All catalog entries are provisional, not approved uninstall decisions. A name prefix alone does not establish optionality or cost. Examples such as l10n_sa demo URLs are review signals, not service dependencies.

## Targeted source findings and disposition

| Component | Evidence and proposed treatment |
|---|---|
| mysubscription | No manifest reverse dependency. Auto-install true; models/mysubscription.py checks iap.account; user-menu/dashboard JS directs users to pricing, upgrade and Odoo accounts. First isolated removal candidate, with fresh and existing DB handling. |
| iap, iap_mail, iap_crm | Account models, credit links and JSON-RPC transport. iap/models/iap_account.py and tools/iap_tools.py contact Odoo. Declared reverse closure 55 including iap, iap_mail 38. Do not delete before shared helpers and retained dependents are decoupled. |
| crm | models/crm_lead.py imports iap_tools and uses mail_prepare_for_domain_search for email-domain criterion. Preserve local behavior and relocate/reuse helper independently. crm_iap_enrich, crm_iap_mine, website_crm_iap_reveal are commercial-service candidates; remove only once callers, tests and auto-install references are handled. |
| website | models/website.py imports iap_tools without declared dependency. _api_rpc delegates to website.api.odoo.com and olg.api.odoo.com (industry/theme suggestions and generated text); controllers/main.py has image-service signal. Preserve manual building, local themes and content; replace or disable remote-only suggestions with explicit fallback. |
| sms and dependent modules | sms/tools/sms_api.py defines SmsApiBase and IAP provider SmsApi; it sends account token and DB UUID. sms/data/ir_cron_data.xml schedules dispatch. mass_mailing_sms has IAP credit links. sms_twilio provides separate provider implementation. sms reverse closure is 28 incl. base_automation; keep local SMS models/provider interface and non-SMS automation. No default Odoo provider or credit purchases. Verify configured provider path and clean no-provider failure without claiming delivery. |
| partner_autocomplete, pos_partner_autocomplete | Dedicated commercial autocomplete and its POS bridge. Preserve ordinary manual partner creation and search. |
| snailmail, snailmail_account | Remote printing/postage service and accounting bridge. Preserve local report/print/email. |
| base, base_import_module, payment, mass_mailing_themes | Paid upsell/pricing references in base module views, import model, payment views, email templates. Remove promotion, not free installation/payment/import functionality; retain license notices and access/security controls. |
| mail and platform config | mail/data/ir_cron_data.xml has module update notification job; odoo/tools/config.py declares publisher_warranty_url at services.odoo.com. Inspect actual call paths and distinguish update/security information from subscription or telemetry before changing. Not fully audited by the addon-only catalog. |
| auth_oauth, web, google_gmail, microsoft_outlook | Odoo Accounts and provider proxy domain references; preserve direct OAuth/mail options; inspect exact call paths before choosing replacements. |
| payment_stripe, payment_payu, payment_razorpay, payment_mercado_pago | Odoo API intermediary constants; distinguish assisted onboarding from direct payment transaction paths. Keep native payment engine and direct providers where supported; no mandatory Odoo intermediary. |
| account_peppol and l10n_fr_pdp, l10n_in, l10n_pk*, l10n_dk, l10n_it_edi, l10n_my_edi, l10n_gr_edi_e_invoo, l10n_eu_account_vies | Statutory or jurisdiction-specific proxy services. Do not discard accounting localization simply because a proxy is present. Preserve local accounting; isolate or disable unsupported remote workflows with clear status. No claim of legal compliance for modified connectors. |
| marketing_card, iot_drivers | Odoo social API / device proxy/download signals; inspect and separate optional functions in VB-04. iot_drivers is non-installable in current manifests. |

None of the 15 default technical roots is in the declared IAP closure; this is not a runtime guarantee (CRM and website show why). Source-level targeted review above is complete for scoping the next batches, but individual provider and all transitive Python/XML/JS/data/cron paths must be verified in their implementing issue. Do not claim complete egress inventory or final per-module approval.

## Scope correction (owner-approved 2026-12-13)

This catalog is historical discovery evidence, not a plan to adapt all 660 addons. The owner approved the 15 default technical roots and their actual dependencies as the current scope. The baseline closure is exactly those 15 names, with no declared IAP dependency. Optional roots are candidates. The classification and implementation batches below are historical proposals, superseded where they imply adapting unapproved modules. CRM #32/#33 is deferred and closed unmerged; Website, SMS, POS, accounting and other unapproved modules will be reviewed when admitted.

Active implementation issue: [#34](https://github.com/AmgadSenan/vender-base/issues/34). Within the approved core, the first targeted scan identifies commercial upgrade links in base module views and the publisher-warranty call in mail/models/update.py plus its core configuration. The next implementation must review those and other approved-core call paths and exclude IAP/subscription without requiring all upstream dependents to work. Source presence does not equal approval; actual runtime/catalog exclusion is not yet implemented.

## Historical proposed source policy (superseded by scope correction)

Replace `complete_native_source` with a curated Vender distribution policy only in an implementation PR after approval; leave current profile unchanged in this audit. Preserve Git upstream ancestry and original license notices. Retain useful native modules and optional integrations; adapt shared functionality before excluding purely commercial addons. Record every excluded addon and replacement in a maintained allow/exclusion decision ledger, and re-run the catalog and check for reintroduced services on upstream sync. Keep existing explicit product roots and dependency closure. No new repository or separate runtime orchestrator. Source exclusions from future installations are distinct from supported migration/uninstall for previously installed addons; never delete files while an existing database still requires those modules.

## Historical implementation batches (superseded by scope correction)

- VB-02a: decouple local IAP helpers used by CRM/website, then eliminate dedicated lead enrichment/mining and autocomplete/postage bridges; inspect import, registry, XML IDs, JS assets, scheduled jobs and test dependencies for each removal. Use local isolated CRM, website, contacts, POS and invoice PDF/email checks.
- VB-02b: separate SMS provider interface/automation from the default Odoo IAP path; confirm no provider configured fails clearly without network, and an explicitly configured test provider can dispatch and report status. Test native non-SMS automation and affected bridges. Remove remaining IAP core only after retained localizations and callers no longer need it; record any unsupported statutory connector.
- VB-03: subscription/upsell cleanup (mysubscription is a small independent early candidate); test Apps, settings, payment provider selection and module import security. Coordinate shared IAP references with VB-02.
- VB-04: external proxy review including auth, mail, payments, website, statutory integrations, core warranty/notification calls and optional services. Explicit opt-in to legitimate providers, no unrequested Odoo traffic. Add targeted offline/egress checks for actual paths.
- VB-05/06: Vender identity and sensible platform defaults. VB-07: acceptance on pinned source, fresh Arabic technical profile and representative downstream flows, then separate release/activation decisions.

Each implementation batch requires a focused PR, fresh isolated database and upgrade/migration check where applicable, preserved licenses, no missing declared/implicit retained dependencies and no live chargeable service calls during tests. No production deployment authorized.

## Validation and limits

The audit is documentation and a read-only source-analysis script. No runtime, profile, module, DB or production changes; no runtime tests claimed. The generated list is reproducible but not a complete manual review of 660 modules or a guarantee that every commercial call has been found.
