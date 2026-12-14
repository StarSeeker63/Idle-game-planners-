"""Index private C01-C06 OOXML backups without evaluating or publishing cells."""
import hashlib, json, pathlib, sys, zipfile
from xml.etree import ElementTree as ET

def extract(folder):
    for i in range(1,7):
        key = f'C{i:02}'
        path = folder / (key+'.xlsx')
        book = dict(id=key, sha256=hashlib.sha256(path.read_bytes()).hexdigest(), sheets=[])
        with zipfile.ZipFile(path) as z, (folder/(key+'.jsonl')).open('w',encoding='utf8') as out:
            rels = {r.get('Id'):r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
            strings = []
            if 'xl/sharedStrings.xml' in z.namelist():
                strings = [''.join(t.text or '' for t in s.findall('.//{*}t')) for s in ET.fromstring(z.read('xl/sharedStrings.xml'))]
            for sheet in ET.fromstring(z.read('xl/workbook.xml')).findall('.//{*}sheet'):
                target = rels[sheet.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')]
                name = sheet.get('name')
                counts = dict(name=name, formulas=0, values=0)
                book['sheets'].append(counts)
                with z.open(target[1:] if target.startswith('/') else 'xl/'+target) as stream:
                    for _,c in ET.iterparse(stream):
                        if not c.tag.endswith('}c'): continue
                        f,v,t = c.find('{*}f'),c.findtext('{*}v'),c.get('t')
                        if t=='s' and v: v = strings[int(v)]
                        if t=='inlineStr': v = ''.join(s.text or '' for s in c.findall('.//{*}t'))
                        if f is not None or v is not None:
                            counts['formulas'] += int(f is not None)
                            counts['values'] += int(v is not None)
                            print(json.dumps(dict(sheet=name, cell=c.attrib['r'], type=t, value=v,
                                formula=None if f is None else dict(text=f.text,attributes=f.attrib))),file=out)
                        c.clear()
        yield book

if __name__=='__main__':
    folder = pathlib.Path(sys.argv[1]).resolve()
    if pathlib.Path(__file__).resolve().parents[1] in folder.parents or folder==pathlib.Path(__file__).resolve().parents[1]:
        sys.exit('Use a private directory outside the repository')
    print(json.dumps(list(extract(folder)),indent=2))
