"""Reproducible static inventory; classifications are review proposals, not install policy."""
import ast
import csv
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'vender/audit/addon_catalog.csv'
REMOVE = set('mysubscription iap iap_mail iap_crm crm_iap_enrich crm_iap_mine website_crm_iap_reveal partner_autocomplete pos_partner_autocomplete snailmail snailmail_account'.split())
REVIEW = set('base web base_setup base_import_module crm website payment mass_mailing_themes l10n_pk'.split())
OPTIONAL = set('account_peppol auth_ldap auth_oauth base_geolocalize google_recaptcha google_gmail microsoft_outlook iot_drivers cloud_storage_azure cloud_storage_google google_account google_calendar google_address_autocomplete microsoft_account microsoft_calendar hr_calendar_google web_unsplash website_address_autocomplete website_google_map website_cf_turnstile sale_gelato sale_gelato_stock website_sale_gelato'.split())
PATTERN = r'(odoo\.addons\.iap|iap_tools\.|iap\.account|https?://[A-Za-z0-9.-]+\.odoo\.com|odoo\.com/(pricing|trial|upgrade))'
# Treat recognized vendor domains as review signals, not proof of a commercial service.
HOST = re.compile(r'https?://([A-Za-z0-9.-]+\.odoo\.com)')
DOC_HOSTS = {'www.odoo.com', 'translate.odoo.com', 'mycompany.odoo.com', 'yourcompany.odoo.com'}
mods = {}
for folder in ('addons', 'odoo/addons'):
    for p in sorted((ROOT / folder).glob('*/__manifest__.py')):
        name = p.parent.name
        if name in mods:
            raise ValueError(f'duplicate addon: {name}')
        mods[name] = (p.parent.relative_to(ROOT).as_posix(), ast.literal_eval(p.read_text()))
reverse = defaultdict(set)
missing = defaultdict(set)
for name, (_, manifest) in mods.items():
    for dep in manifest.get('depends', []):
        if dep not in mods:
            missing[name].add(dep)
        reverse[dep].add(name)

def closure(name):
    seen = {name}
    todo = [name]
    while todo:
        for dep in reverse[todo.pop()] - seen:
            seen.add(dep)
            todo.append(dep)
    return seen

signals = defaultdict(set)
hosts = defaultdict(set)
result = subprocess.run(['git','grep','-nI','-E',PATTERN,'--','addons','odoo/addons',
                         ':!**/tests/**', ':!**/static/tests/**', ':!**/i18n/**',
                         ':!**/static/lib/**'], cwd=ROOT, capture_output=True, text=True)
if result.returncode not in (0, 1):
    raise RuntimeError(result.stderr)
for line in result.stdout.splitlines():
    path, _, value = line.split(':', 2)
    if Path(path).suffix not in ('.py','.xml','.js'):
        continue
    parts = path.split('/')
    name = parts[2] if parts[0] == 'odoo' else parts[1]
    if name not in mods:
        continue
    domains = {h.lower() for h in HOST.findall(value)} - DOC_HOSTS
    hosts[name].update(domains)
    if domains or re.search(r'odoo\.addons\.iap|iap_tools\.|iap\.account|odoo\.com/(pricing|trial|upgrade)', value):
        signals[name].add(path)
iap = closure('iap') - {'iap'} if 'iap' not in mods else closure('iap')
profile = json.loads((ROOT / 'vender/technical-core.json').read_text())
# The administration labels must remain aligned with the admitted profile.
scope_tree = ast.parse((ROOT / 'odoo/addons/base/models/ir_module.py').read_text())
scope_labels = next(ast.literal_eval(node.value) for node in scope_tree.body
                    if isinstance(node, ast.Assign) and any(
                        isinstance(target, ast.Name) and target.id == 'VENDER_MODULE_SCOPES'
                        for target in node.targets))
expected_labels = {
    'core': sorted(profile['default_roots']),
    'optional': sorted(profile.get('optional_approved_roots', [])),
    'support': sorted(profile.get('required_support_addons', {})),
}
if scope_labels != expected_labels:
    raise SystemExit('Administration module scopes differ from the technical profile')

def forward_closure(roots):
    result = set(roots)
    todo = list(result)
    while todo:
        name = todo.pop()
        if name not in mods or missing[name]:
            raise ValueError(f'Approved addon {name}: missing source or dependencies {missing[name]}')
        for dep in mods[name][1].get('depends', []):
            if dep not in result:
                result.add(dep)
                todo.append(dep)
    return result

approved = forward_closure(profile['default_roots'])
optional = forward_closure(profile.get('optional_approved_roots', [])) - approved
support = set(profile.get('required_support_addons', {}))
expected = approved | optional | support
if profile['source_policy'] == 'approved_addon_closure_only':
    if set(mods) != expected:
        raise ValueError(f'Unexpected source set: extra={sorted(set(mods)-expected)}, missing={sorted(expected-set(mods))}')
    if any(missing[n] for n in expected):
        raise ValueError('Missing dependency in retained source')

rows = []
for name, (path, m) in sorted(mods.items()):
    if missing[name]:
        category, reason = 'adapt_review', 'Missing reference dependency; review only on admission'
    elif name in REMOVE:
        category, reason = 'remove_candidate', 'Odoo subscription/credit service or bridge; verify all references before exclusion'
    elif name in iap or name in REVIEW or signals[name]:
        category, reason = 'adapt_review', 'IAP dependency, vendor/upsell code signal or targeted review; preserve native functions'
    elif name.startswith(('l10n_', 'payment_', 'delivery_', 'auth_ldap', 'auth_oauth')) or name in OPTIONAL:
        category, reason = 'optional', 'Localization/provider/optional integration; inspect before enabling'
    else:
        category, reason = 'keep_provisional', 'No targeted signal in this scan; not a manual functional acceptance'
    rows.append(dict(name=name,path=path,license=m.get('license','LGPL-3 (default)'),
                     application=bool(m.get('application')),installable=m.get('installable',True),
                     auto_install=json.dumps(m.get('auto_install',False),sort_keys=True),
                     depends=';'.join(sorted(m.get('depends',[]))),
                     missing_dependencies=';'.join(sorted(missing[name])),
                     approved_core=name in approved,
                     approved_optional=name in optional,
                     required_support=name in support,
                     direct_reverse=';'.join(sorted(reverse[name])),
                     reverse_closure_including_self=len(closure(name)),
                     category=category,rationale=reason,review_status='static_provisional',
                     vendor_hosts=';'.join(sorted(hosts[name])),
                     signal_files=';'.join(sorted(signals[name]))))
with OUT.open('w', encoding='utf-8', newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
print(json.dumps({'modules':len(rows),'categories':dict(Counter(r['category'] for r in rows)),
                  'licenses':dict(Counter(r['license'] for r in rows)),
                  'applications':sum(r['application'] for r in rows),
                  'iap_closure':len(iap), 'approved_core':len(approved), 'approved_optional_closure':len(optional), 'required_support':len(support), 'missing_dependency_modules':sum(bool(v) for v in missing.values()),'signal_modules':len([n for n,s in signals.items() if s])},sort_keys=True))
