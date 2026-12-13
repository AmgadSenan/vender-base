# Runtime candidate validation — 2026-12-13

Source base: 2a1e0266; recipe: 509c71e7. Candidate image:
`sha256:b590edb5056d22ccf3e039548db3f0a7e92226122f9f32c5be8c6bedf4fc2683`.
Local image, not published. Final inspected size: 1,516,025,309 bytes.

- Clean Ubuntu build used signed snapshot and PGDG repositories. Build command timed out during final unpack, but the tagged image was subsequently inspected and executed successfully. Package/download caches were reused on retry.
- Passed: UID/GID 100:101; no embedded Odoo source; Python 3.12.3; pg_dump/psql 17.12; patched Qt wkhtmltopdf 0.12.6.1; rtlcss 4.3.0; Arabic HTML-to-PDF single-page smoke; RTL CSS conversion; phonenumbers 8.12.57 and watchdog imports.
- Isolated Compose QA: exact 15 installed technical modules, HTTP health, Arabic RTL login, five native phone validation tests passed.
- Native Odoo ZIP dump with filestore and load into a distinct database completed. Final attachment equality assertion failed; restored content integrity is not yet established. Test script corrected CLI argument order and Odoo 20 attachment raw field during testing. Do not treat recovery as accepted.
- Optional markdown2 absent (attachment controller warning). Browser package metadata verified, but browser image and tours not run.
- Security inventory: 312 binary OS package entries, 242 source/version entries, 81 Python distributions. OSV version-specific Ubuntu scan: 238 Ubuntu sources, 50 with matches, 384 distinct advisory IDs; four external sources excluded (PGDG and wkhtmltox). Seven locked npm packages had zero matches. Sampled 18 advisory/package pairs: 16 medium and 2 negligible Ubuntu ratings. These results require further disposition; not an assertion of exploitability or absence of vulnerabilities. Prioritize Node/Undici, PDF parsing libraries and the legacy Qt renderer; assess supported security updates/backports and exposure. Review external packages separately.
- Existing Base development health remained pass; temporary QA containers and volumes removed. No Business or production changes. No release or security acceptance.
