# Shared technical admission (#39)

Base: 0a8bbe3e82f89502b7ed27cdb6444c3b3c1c9a89. Restore only ten native directories from the previous complete-source Vender audit baseline 642229fced8a5f8080efaa77e6e92a5b77d54c58, which precedes the commercial exclusions. No business addon source is copied into Vender Base.

## Evidence and decisions

Vender Business main 3e6ddec38f487244b44f27ecc49b04308572388e matched remote main at review. 50 manifests in product addons, including eight native overrides, with 29 native names in declared closure. Accepted local Staging checkpoint from 2026-12-11 had 79 installed modules on read-only inspection: 50 native and 29 Vender/OCA. The following owner-approved optional roots provide shared capabilities.

| Optional root | Reason |
| --- | --- |
| base_address_extended | Extended address fields used by contacts/portal |
| web_hierarchy | Hierarchical views used by contacts and logistics |
| portal | Shared portal foundation |
| resource | Generic calendars and resource scheduling |
| onboarding | Generic setup flows |
| auth_totp_portal | Portal two-factor authentication |
| attachment_indexation | Attachment indexation |
| mail_tracking | Change history; 149902 tracking values in staging snapshot |
| resource_mail | Resource/mail integration |
| html_builder | Generic HTML content infrastructure |

All ten are approved source, not default installation. With default roots installed, their explicit installation needs http_routing (already retained). rpc remains server-wide support, not DB-installed by default. Both auto-install bridges auth_totp_portal and resource_mail are kept explicit by the existing skip-auto-install policy. No other addon added. Business-specific account/payment/product/sale/purchase/spreadsheet/digest/utm modules and mail_bot remain deferred, along with base_automation, SMS and IAP. Existing DB migration must resolve removed installed modules, records and ownership without blindly deleting data.

Static review: all 27 manifests have resolved declared dependencies; no Python imports from absent addons in the ten new trees; targeted IAP/vendor endpoint scan found documentation links and a portal Powered by Odoo link, not a required IAP/service runtime call. Branding links are deferred to the shared identity cleanup. No new declared external Python dependency. This is not a complete network egress audit.

## Ownership and migration boundaries

Vender Business has native copies of web, mail, base_setup, http_routing and portal (plus sale, sale_management and spreadsheet_dashboard_sale). This change restores reference portal, not the product-specific implementation. Consolidation of shared changes and one effective runtime owner are separate reviewed work. Do not overlay older product copies and silently undo Vender Base commercial-service exclusions. No product repository changes, production activation, or migration of existing records.

## Verified acceptance

Isolated Compose project vender-admission-qa, standard 20.0-dev runtime, fresh Arabic ar_001 database. Default profile installed exactly 15 modules with 27 catalog entries. Installing the ten optional roots explicitly added them and http_routing; exactly 26 installed, rpc remained uninstalled, zero commercial placeholders. Focused native suites TestStreetFields, TestPager, TestPortalWizard, TestResourceCalendar, TestOnboarding, TestMailTracking and TestCaseIndexation: 34 tests, zero failures/errors. Separate persistent Odoo server healthy; login HTTP 200. Test resources removed; exit code 0. Shutdown health probes logged cursor-closed/HTTP 500 after successful tests, consistent with prior one-shot tests. No browser-tour or full downstream compatibility test claimed.

The ten restored source directories are byte-identical to the historical reference. Full staged whitespace check reports inherited whitespace in restored upstream files; no unrelated formatting edits were made. The Vender documentation/tooling diff passes its whitespace check. Catalog regenerated twice with identical SHA-256 87c83447e1e851489c76033dd1e68b75afbf06679cadb804d97bb508dbb61c13.
