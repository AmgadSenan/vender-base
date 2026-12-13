# Vender technical core

Vender is an independent technical platform based on Odoo Community 20.0. The complete native Odoo source is retained. Product applications and their configurations are selected and maintained by downstream projects.

## Development

Use Odoo's [source installation](https://www.odoo.com/documentation/20.0/administration/on_premise/source.html) instructions for operating system dependencies, Python and PostgreSQL. Run Odoo from its source with `odoo-bin`. Product addons may be supplied through `addons_path`. Keep a single effective source for each addon name.

## Technical profile

`technical-core.json` defines the default technical modules and optional technical extensions. On a new, isolated development database, disable automatic installation with Odoo's `skip_auto_install` configuration option (or `--skip-auto-install` for the installation command). Install the listed default roots explicitly, without demo data if desired. Resolve dependencies and inspect the actual installed modules. Do not use this profile to uninstall modules from an existing database. Product modules and bridges must be selected explicitly by the product.

The default profile has been smoke-tested on a fresh Arabic database with 15 installed modules and a successful HTTP login-page request. Full browser, security, migration and production acceptance are separate requirements. This is a development foundation, not a production release.

Keep code revisions independent of runtime rebuilds when dependencies remain compatible. Use pinned source revisions for releases and preserve consistent database and filestore backups for upgrades.
