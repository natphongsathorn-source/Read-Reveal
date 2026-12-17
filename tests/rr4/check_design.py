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
assert parser.styles[-4:]==['./assets/minimal.css','./assets/motion.css','./assets/story-stream.css','./assets/learning-ux.css']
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

motion=(root/'assets/motion.css').read_text()
script=(root/'assets/motion.js').read_text()
assert parser.ids.count('rrMotionControl')==1
assert motion.count('{')==motion.count('}')
for part in ('morning','afternoon','evening','night'):
    assert (root/f'assets/home-{part}.webp').is_file()
    assert f'home-{part}.webp' in motion
assert 'prefers-reduced-motion:reduce' in motion
assert 'prefers-reduced-transparency:reduce' in motion
assert 'document.body.dataset.rrPage' in script
assert 'sprite.animate' in script and 'localStorage' in script
assert 'fetch(' not in script and 'innerHTML' not in script
assert 'http://' not in motion and 'https://' not in motion
for block in re.findall(r'html:root(?:\.dark)?\s*\{([^{}]+)\}',motion)[:2]:
    colors=dict(re.findall(r'--([\w-]+):#([0-9a-fA-F]{6})\b',block))
    for a,b in [('rr4-ink','rr4-paper'),('rr4-muted','rr4-paper'),('rr4-ink','rr4-white'),('rr4-muted','rr4-white'),('rr4-green','rr4-green-on'),('rr31-read','rr31-read-bg')]:
        assert ratio(colors[a],colors[b])>=4.5,(a,b)
print('PASS: Motion layer, local art, 12 contrasts, reduced motion/transparency and isolated script')

stream=(root/'assets/story-stream.css').read_text()
assert stream.count('{')==stream.count('}')
for key in ('rrStreamPreview','rrStreamTitle','rrStreamText','rrStreamNote','rrStreamCancel'):
    assert parser.ids.count(key)==1,key
assert 'rrStreamPreview[hidden]' in stream and 'rrStreamCancel[hidden]' in stream
assert 'prefers-reduced-motion' not in stream or 'animation' not in stream
print('PASS: streaming preview and cancellation controls')

ux=(root/'assets/learning-ux.css').read_text()
assert ux.count('{')==ux.count('}')
for key in ('rrDeleteDialog','rrSettingsDialog','rrWordQuiz','rrNavQuiz','rrWqOptions','rrWqFeedback'):
    assert parser.ids.count(key)==1,key
assert 'prefers-reduced-motion:reduce' in ux and 'transform:none!important' in ux
print('PASS: learning UX hooks, static hero and reduced-motion effects')
