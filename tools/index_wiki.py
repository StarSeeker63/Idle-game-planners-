#!/usr/bin/env python3
"""Index a local MediaWiki XML snapshot without networking or code execution."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET

COST = re.compile(r'\{\{\s*CostTable\b', re.I)
TOKEN = re.compile(r'<!--|\{\{\{|\{\{|\}\}|\[\[|\]\]|\|')

def arguments(text, start):
    """Return end offset and raw top-level fields; preserve nesting."""
    stack, fields, field, pos = ['}}'], [], start + 2, start + 2
    while stack:
        match = TOKEN.search(text, pos)
        if not match:
            raise ValueError('unclosed invocation')
        pos, token = match.start(), match.group()
        if token == '<!--':
            end = text.find('-->', pos + 4)
            if end < 0:
                raise ValueError('unclosed comment')
            pos = end + 3
            continue
        if token == '}}' and stack[-1] == '}}}' and text.startswith('}}}', pos):
            token = '}}}'
        if token == stack[-1]:
            stack.pop()
            if not stack:
                fields.append(text[field:pos])
                return pos + len(token), fields
        elif token in ('{{{', '{{', '[['):
            stack.append({'{{{': '}}}', '{{': '}}', '[[': ']]'}[token])
        elif token == '|' and len(stack) == 1:
            fields.append(text[field:pos])
            field = pos + 1
        pos += len(token)
    raise ValueError('unclosed invocation')

def index(path):
    raw = Path(path).read_bytes()
    # Export is UTF-8. Reject DTD/entity declarations and non-UTF-8 encodings.
    decoded = raw.decode('utf-8-sig')
    if re.search(r'<!\s*(?:DOCTYPE|ENTITY)\b', decoded, re.I):
        raise ValueError('DTD/entity definitions are not accepted')
    root = ET.fromstring(decoded)
    ns = {'w': root.tag.split('}')[0][1:]}
    if not root.tag.endswith('}mediawiki'):
        raise ValueError('Expected MediaWiki XML')
    pages, costs, issues = [], [], []
    for page in root.findall('w:page', ns):
        def get(node, key):
            return node.findtext('w:' + key, default='', namespaces=ns)
        title = get(page, 'title')
        revisions = page.findall('w:revision', ns)
        if not revisions:
            issues.append({'page': title, 'error': 'missing revision'})
            continue
        rev = max(revisions, key=lambda x: (get(x, 'timestamp'), int(get(x, 'id') or 0)))
        rid, body = get(rev, 'id'), get(rev, 'text')
        redirect = page.find('w:redirect', ns)
        source = {'title': title, 'revision': rid, 'timestamp': get(rev, 'timestamp'),
                  'url': 'https://shminer.miraheze.org/wiki/Special:PermanentLink/' + rid}
        pages.append({**source, 'namespace': int(get(page, 'ns')), 'model': get(rev, 'model'),
                      'redirect': redirect.get('title') if redirect is not None else None,
                      'bytes': len(body.encode()), 'headings': re.findall(r'^={2,6}\s*(.*?)\s*={2,6}\s*$', body, re.M),
                      'math': re.findall(r'<math\b[^>]*>(.*?)</math>', body, re.S | re.I),
                      'links': sorted(set(re.findall(r'\[\[([^\]|]+)', body))),
                      'wip_marker': bool(re.search(r'\{\{\s*WIP\b', body, re.I))})
        for m in COST.finditer(body):
            line = body.count('\n', 0, m.start()) + 1
            try:
                end, fields = arguments(body, m.start())
                costs.append({**source, 'line': line, 'offset': m.start(),
                              'raw': body[m.start():end], 'fields': fields[1:],
                              'status': 'source-extracted-unvalidated'})
            except ValueError as exc:
                issues.append({'page': title, 'revision': rid, 'line': line, 'error': str(exc)})
    counts = {}
    for p in pages:
        k = str(p['namespace']); counts[k] = counts.get(k, 0) + 1
    return {'schema_version': 1, 'sha256': hashlib.sha256(raw).hexdigest(),
            'bytes': len(raw), 'page_count': len(pages), 'namespaces': counts,
            'redirect_count': sum(p['redirect'] is not None for p in pages),
            'cost_count': len(costs), 'issues': issues, 'pages': pages, 'cost_tables': costs}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('xml', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    data = index(args.xml)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in data.items() if k not in ('pages', 'cost_tables')}, indent=2))
    if data['issues']:
        raise SystemExit(1)

if __name__ == '__main__':
    main()
