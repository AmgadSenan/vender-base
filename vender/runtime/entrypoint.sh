#!/bin/sh
set -eu
if [ ! -r /opt/odoo/odoo-bin ]; then
    echo "Mount a compatible Odoo source at /opt/odoo (readable by UID 100:101)." >&2
    exit 78
fi
exec python3 /opt/odoo/odoo-bin "$@"
