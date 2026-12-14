"""Emit ONLY schema labels, never slot data, account values or identifiers."""
import json, re, sys, zipfile

with zipfile.ZipFile(sys.argv[1]) as z:
    doc = json.loads(z.read('Idle_Obelisk_Source_Pack/source_originals/obelisk-export-coverage.json'))
fields = {}
for row in doc['fields']:
    key = row['field']
    if not re.fullmatch('[A-Za-z0-9_]+',key) or key in fields or row['type'] not in ('number','array','boolean'):
        raise ValueError('Review unexpected schema')
    fields[key] = [row['type'],row['module']]
print(json.dumps(dict(source='D02',version=doc['game_version'],fields=fields),sort_keys=True))
