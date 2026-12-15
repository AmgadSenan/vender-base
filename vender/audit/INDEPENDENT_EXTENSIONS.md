# Independent addon composition (#54)

Reviewed Base SHA: 785f82509ffb436ee757f3c73ad317f617771b3d.

## Contract

Pin an approved Base release and a compatible runtime digest in the downstream repository. Supply product addons in their own directory (and their own runtime dependency declarations, if needed). Use native Odoo addons_path and explicit installation roots. The engine automatically includes its built-in odoo/addons directory. For the tested local Compose topology, a downstream copy of the native configuration uses:

```ini
addons_path = /opt/odoo/addons,/opt/vender/addons
```

Mount the product addon directory at /opt/vender/addons:ro and the downstream configuration at /etc/odoo/odoo.conf:ro using a Compose override. Keep all other required Base mounts and runtime settings. Initialize the Base profile first using its ordinary init-db service, then install the downstream roots with native -i and --skip-auto-install. Use the same combined paths for all later server, shell, test and upgrade commands. If composing during initial installation instead, explicitly supply the combined profile and mounts; Base's default init-db remains a Base-only initializer.

Exactly one effective source per technical module name. Check duplicate manifests and declared dependency closure across built-in, Base, downstream and any additional effective addon paths before deployment. Never rely on search-path order to override a Base addon. Optional Base modules may be explicitly installed or installed as dependencies; no need to expand the default profile. A module outside the curated Base is labelled extension in the catalogue; this is descriptive, not an authorization mechanism. An absent native functional addon needed by a product belongs to the downstream admission/ownership review. Do not add a full upstream fallback or force-uninstall previously installed modules.

Use native module upgrades (-u) and migrations, preserving the pinned Base revision unless a Base upgrade is intentional. Before changing a persistent instance stop all writers and take a consistent database and filestore backup. Follow LIFECYCLE.md for rollback. Test the actual downstream closure, permissions and data migration independently before activation.

## Acceptance

Isolated local project vender-base-extension-qa; Base source clean, exact SHA above; separate fixture directory outside Base. Standard runtime, PostgreSQL 17. Base initialization retained 15 installed roots. Static combined inventory: 28 unique manifests, all declared dependencies present. Synthetic vender_qa_extension depends on base, mail and approved optional resource. Native installation resulted in 17 installed modules, including resource and the extension. Extension scope and search filter confirmed; created one synthetic record, chatter message and activity. Native upgrade from 20.0.1.0.0 to 20.0.1.1.0 added a selection field and preserved the record, existing reference, message and activity. New field value was writable; ordinary employee without permission was denied read access. Persistent composed runtime healthy on loopback port 18142.

First fixture install failed because its CSV headers used model/group instead of model_id/group_id/id. Corrected only the fixture to match the retained native ir.access CSV format. The resource dependency was already installed; retry succeeded. Initial failure also exposed a secondary rollback assertion in native loading, not investigated as a separate engine defect here. No engine or permission changes. Fixture not shipped in Base; no real downstream repository, business records or full product migration tested. No new module, runtime rebuild, custom loader or product deployment.
