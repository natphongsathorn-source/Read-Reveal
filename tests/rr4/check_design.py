"""Static editorial checks; browser rendering is checked separately."""
from pathlib import Path
from html.parser import HTMLParser
import re
root=Path(__file__).resolve().parents[2]
html=(root/'index.html').read_text()
css=(root/'assets/editorial.css').read_text()
class Markup(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.styles=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'): self.ids.append(a['id'])
        if tag=='link' and a.get('rel')=='stylesheet': self.styles.append(a.get('href'))
parser=Markup();parser.feed(html)
assert parser.styles.count('./assets/editorial.css')==1
for key in ('rr5Mode','rr4DailyHeading','rr4ReaderHint','rr5Mark','rr32History','rrNavHome','rrNavReader','rrNavLibrary','rrNavVocabulary','rrNavProgress','rrNavStudio'):
    assert parser.ids.count(key)==1,key
assert html.index('id="articleTabs"')<html.index('id="rr3LibraryExtra"')
assert not {'rr4RecommendArt','rrHomeMotion','rrScene','rr31ResumeArt'}.intersection(parser.ids)
assert 'url(' not in css, 'no added external resources'
assert css.count('{')==css.count('}')
assert 'prefers-reduced-motion:reduce' in css and 'prefers-reduced-transparency:reduce' in css
def luminance(h):
    rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return sum(x*y for x,y in zip([v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb],(.2126,.7152,.0722)))
def ratio(a,b):
    x,y=sorted([luminance(a),luminance(b)])
    return (y+.05)/(x+.05)
pairs=[('rr4-ink','rr4-paper'),('rr4-muted','rr4-paper'),('rr4-ink','rr4-white'),('rr4-muted','rr4-white'),('rr4-green','rr4-green-on')]+[(f'rr31-{k}',f'rr31-{k}-bg') for k in ('read','listen','word','ai','review','neutral')]
for theme,block in re.findall(r'(:root|html\.dark)\s*\{([^{}]+)\}',css)[:2]:
    colors=dict(re.findall(r'--([\w-]+):#([0-9a-fA-F]{6})\b',block))
    for a,b in pairs:
        r=ratio(colors[a],colors[b]);assert r>=4.5,(theme,a,b,r)
        print(theme,a,b,f'{r:.2f}:1')
print('PASS: stylesheet link, route and hook uniqueness, library order, motion and transparency support, 22 design-token contrasts')

folio=(root/'assets/minimal.css').read_text()
assert parser.styles[-1]=='./assets/minimal.css'
assert folio.count('{')==folio.count('}')
assert 'url(' not in folio
assert not re.search(r'<(?:svg|img|canvas)\b|data:image|[\U0001F300-\U0001FAFF]',html)
assert 'gradient(' not in folio
assert 'rr7.navFolded' in html
assert 'prefers-reduced-motion:reduce' in folio
for key in ('folioExample','folioAnswer','welcomeGuideTitle','startUsingReadRevealBtn'):
    assert parser.ids.count(key)==1,key
themes=re.findall(r'(html:root(?:\.dark)?)\s*\{([^{}]+)\}',folio)
themes=[(name,block) for name,block in themes if '--rr4-paper:' in block]
assert len(themes)==2
for theme,block in themes:
    colors=dict(re.findall(r'--([\w-]+):#([0-9a-fA-F]{6})\b',block))
    for a,b in pairs+[('rr4-gold','rr4-white'),('rr4-green','rr4-white')]:
        assert ratio(colors[a],colors[b])>=4.5,(theme,a,b)
print('PASS: Minimal hooks, motion preference and 26 design-token contrasts')
