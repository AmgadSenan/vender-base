#!/bin/sh
set -eu
if [ ! -f /opt/odoo/odoo-bin ]; then
    echo "Mount a compatible Odoo source at /opt/odoo." >&2
    exit 78
fi
exec python3 /opt/odoo/odoo-bin "$@"
