#!/usr/bin/env python3
"""Normalize literal CostTable arguments, never execute source expressions.
Output stays local: records identify source occurrences, not unique upgrades.
"""
import argparse
import collections
import json
import math
import re
from pathlib import Path

SUFFIX = dict(zip(('', 'k', 'm', 'b', 't', 'q', 'qi', 'sx', 'sp', 'oc', 'no', 'dc', 'udc', 'ddc', 'tdc', 'qadc', 'qidc', 'sxdc', 'spdc', 'ocdc', 'nvdc'), range(0, 63, 3)))

def number(s):
    m = re.fullmatch(r'\s*(\d+(?:\.\d*)?|\.\d+)([A-Za-z]*)\s*', s)
    if not m or m[2].lower() not in SUFFIX:
        raise ValueError('unsupported numeric expression')
    v = float(m[1]) * 10 ** SUFFIX[m[2].lower()]
    if not math.isfinite(v):
        raise ValueError('nonfinite number')
    return v

def integer(s):
    v = number(s)
    if v != int(v) or v > 10000:
        raise ValueError('unsupported integer bound')
    return int(v)

def overrides(s, offset, cap, parse):
    out = {}
    for item in s.split(','):
        level, sep, value = item.partition('=')
        if not sep:
            raise ValueError('invalid override')
        k = integer(level)
        if k <= offset or (isinstance(cap, int) and k > cap) or k in out:
            raise ValueError('override level outside bounds or duplicate')
        out[k] = parse(value.strip())
    return out

def normalize(row):
    f = [s.strip() for s in row['fields']]
    result = {'id': str(row['revision']) + ':' + str(row['offset']), 'title': row['title'], 'revision': row['revision'], 'line': row['line'], 'name': f[0] if f else None, 'status': 'unsupported', 'executablePurchase': False}
    try:
        if len(f) < 8:
            raise ValueError('missing fields')
        kind = f[4]
        if kind not in ('linear', 'exponential'):
            raise ValueError('unsupported formula kind')
        m = re.fullmatch(r'\{\{GetWorkshopCap\|(\d+)\}\}', f[1])
        cap = {'operator': 'explicitWorkshopCapBonus', 'base': int(m[1])} if m else integer(f[1])
        scaling = number(f[2]); args = {}; positional = []
        for field in f[5:]:
            m = re.match(r'^(\w+)\s*=(.*)$', field, re.S)
            if m:
                if m[1] in args:
                    raise ValueError('duplicate option')
                args[m[1]] = m[2].strip()
            else:
                positional.append(field)
        allowed = {'rounding', 'startingLevelOffset', 'maxCost', 'overrideLevel', 'overrideScaling', 'overrideCostType', 'showTotalCost'}
        if set(args) - allowed:
            raise ValueError('unsupported option: ' + ','.join(sorted(set(args)-allowed)))
        if len(positional) % 3 or not 3 <= len(positional) <= 15:
            raise ValueError('unsupported currency vector')
        rounding = args.get('rounding', 'floor')
        if rounding not in ('floor', 'round', 'ceil', 'none'):
            raise ValueError('unsupported rounding')
        offset = integer(args.get('startingLevelOffset', '0'))
        if isinstance(cap, int) and cap <= offset:
            raise ValueError('invalid cap/offset')
        costs = []
        for i in range(0, len(positional), 3):
            base, sprite, currency = positional[i:i+3]
            if not currency or not sprite or any(c in currency for c in '{}[]<>'):
                raise ValueError('unresolved currency label')
            costs.append({'base': number(base), 'sourceCurrency': currency, 'sourceSprite': sprite})
        if 'overrideLevel' in args:
            def price_values(s):
                values = re.split(r':|\{\{!\}\}', s)
                if len(values) != len(costs):
                    raise ValueError('override vector length differs')
                return [number(v) for v in values]
            levels = overrides(args['overrideLevel'], offset, cap, price_values)
            for i, cost in enumerate(costs):
                cost['overrideLevel'] = {k: v[i] for k, v in levels.items()}
        if 'overrideScaling' in args:
            scaling_overrides = overrides(args['overrideScaling'], offset, cap, number)
        else:
            scaling_overrides = {}
        currency_overrides = {}
        if 'overrideCostType' in args:
            if len(costs) != 1:
                raise ValueError('ambiguous vector currency override')
            def label(s):
                if not s or any(c in s for c in '{}[]<>'):
                    raise ValueError('unresolved currency override')
                return s
            currency_overrides = overrides(args['overrideCostType'], offset, cap, label)
        max_cost = None
        if 'maxCost' in args:
            # Lua tonumber only, unlike the base/suffix parser.
            if not re.fullmatch(r'\d+(?:\.\d+)?', args['maxCost']):
                raise ValueError('unsupported maxCost')
            max_cost = number(args['maxCost'])
        result.update(status='normalized-price-only', kind=kind, cap=cap, offset=offset, scaling=scaling, rounding=rounding, maxCost=max_cost, costs=costs, overrideScaling=scaling_overrides, overrideCostType=currency_overrides)
    except (ValueError, OverflowError) as e:
        result['reason'] = str(e)
    return result

def audit(index):
    records = [normalize(row) for row in index['cost_tables']]
    if len({r['id'] for r in records}) != len(records):
        raise ValueError('Duplicate source occurrence IDs')
    return {'schemaVersion': 1, 'sourceSha256': index['sha256'], 'occurrences': len(records), 'normalizedPriceOnly': sum(r['status'] == 'normalized-price-only' for r in records), 'unsupported': sum(r['status'] == 'unsupported' for r in records), 'reasons': dict(collections.Counter(r['reason'] for r in records if 'reason' in r)), 'records': records}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('index', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    data = audit(json.loads(args.index.read_text(encoding='utf-8')))
    args.output.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in data.items() if k != 'records'}, indent=2))
