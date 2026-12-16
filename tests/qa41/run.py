"""Offline QA baseline on a checked-out repo; Python stdlib + Node + npm only."""
from html.parser import HTMLParser
from pathlib import Path
import collections, json, subprocess, sys, tempfile
ROOT = Path(__file__).resolve().parents[2]
class Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts, self.ids, self.current = [], [], None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            self.ids.append({'id':a['id'], 'class':a.get('class',''), 'value':a.get('value',''), 'checked':'checked' in a})
        if tag == 'script':
            self.current = [a, '']
    def handle_data(self, data):
        if self.current is not None:
            self.current[1] += data
    def handle_endtag(self, tag):
        if tag == 'script' and self.current is not None:
            self.scripts.append(self.current)
            self.current = None
def run(args, **kwargs):
    print('+', ' '.join(map(str,args)), flush=True)
    subprocess.run(args, check=True, **kwargs)
def main():
    p=Parser()
    p.feed((ROOT/'index.html').read_text(encoding='utf-8'))
    duplicates=[k for k,v in collections.Counter(d['id'] for d in p.ids).items() if v>1]
    if duplicates: raise SystemExit('Duplicate IDs: '+str(duplicates))
    print(f'PASS: {len(p.ids)} unique static IDs')
    with tempfile.TemporaryDirectory(prefix='read-reveal-qa-') as tmp:
        tmp=Path(tmp); modules=[]
        for i,(a,s) in enumerate(p.scripts):
            if 'src' in a:
                print('SKIP external script: offline test')
                continue
            typ=a.get('type','').lower()
            if typ not in ('','module','text/javascript','application/javascript','text/ecmascript','application/ecmascript'):
                continue
            path=tmp/f'script-{i}{".mjs" if typ=="module" else ".js"}'
            path.write_text(s,encoding='utf-8')
            run(['node','--check',str(path)])
            if typ=='module': modules.append(path)
        if len(modules)!=1: raise SystemExit('Expected one inline module; update harness for changed architecture.')
        (tmp/'ids.json').write_text(json.dumps(p.ids),encoding='utf-8')
        run(['node','--input-type=module','--check'],input=(ROOT/'firebase-config.js').read_text(encoding='utf-8'),text=True)
        run(['npm','run','lint','--prefix',str(ROOT/'functions')])
        run(['node',str(Path(__file__).with_name('regression.cjs')),str(modules[0]),str(tmp/'ids.json')])
if __name__=='__main__': main()
