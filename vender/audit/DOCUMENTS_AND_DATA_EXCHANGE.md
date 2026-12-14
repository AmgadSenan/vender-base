# Standalone documents and data exchange (#52)

Review base: 04a3baa662113f776daa833e752dca2abe544090.

Keep native ir.attachment storage, access rules, QWeb reports, company layouts, paper formats, base_import and web export. Do not introduce a document management product or change model access rules. Keep the database and its matching filestore together in consistent backups. Attachment garbage collection and storage migration remain native operations; never remove files directly on assumptions about references.

## Verified

Fresh Arabic database vender_documents_qa, standard Base runtime, isolated port 18132. Initial targeted native suite 28/29 passed; one expected English validation string mismatched the Arabic exception when an unauthorized binary attachment URL write was rejected. Pin the language only for that test, retaining the exact native validation assertions. The corrected individual test passed. Coverage: database/filestore storage, deduplication and garbage collection, rollback, attachment permission boundaries, PDF merging/reloading, report session and error handling, company logos/colors and layouts.

Synthetic CSV and XLSX files each with a single Arabic partner name and reserved example.invalid address: native import wizard preview, dry-run rollback, actual import and ORM export succeeded. Authenticated native HTTP CSV/XLSX export returned 200; parsed both outputs and verified the exact Arabic names. Native authenticated attachment download matched original bytes. No actual business records used.

## PDF defect and correction

wkhtmltopdf 0.12.6.1 patched Qt returned an HTTP 200 PDF but logged ConnectionRefusedError because the public host loopback/proxy URL is not reachable from the renderer inside the container. Set native report.url to http://127.0.0.1:8069 on the isolated database. Authenticated Arabic external preview regenerated successfully, one PDF page, 21,157 bytes; logs show both RTL report asset bundles returned HTTP 200 and no wkhtmltopdf network warning for the corrected request.

Use the same internal report.url in the local Compose init-db workflow, configurable via VENDER_REPORT_URL. Preserve an already configured value. This is dev-only provisioning; no renderer rewrite, no change to web.base.url, no forced existing database update. Different deployment topologies require their own reachable report URL. Existing local databases may need explicit configuration after reviewing current settings.

## Limits

One native test was rerun individually, not the entire 29-case suite after that test-only correction. No exhaustive visual/print-layout comparison, large-volume performance testing, optional attachment indexation acceptance, full import browser tour, or downstream product reports tested. Full database+filestore restore acceptance was outside this review; the existing backup/rollback lifecycle remains authoritative. Initial output parser hit a permission error on a docker-copied temporary file; verified exact bytes via stdin instead. Shutdown-only health probe cursor errors did not persist once services restarted. Persistent trial and product databases were not modified.

Fresh Compose init-db provisioning was then executed successfully in a separate disposable stack: all 15 modules installed, report.url persisted as http://127.0.0.1:8069. Only the new provisioning QA stack and its volumes were removed. The primary document QA remains available.
