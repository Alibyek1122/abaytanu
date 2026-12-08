"""Read Abai's poetry/poems from the public Wikisource API, without trusting AI URLs."""
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API = 'https://wikisource.org/w/api.php'
CATEGORIES = {'Абай Құнанбайұлының өлеңдері':'Өлең', 'Абай Құнанбайұлының поэмалары':'Поэма'}
GROUPS = [
 ('жалқау еріншек талапсыз жігерсіз', 'еріншек еңбек талап'),
 ('білім ғылым оқу үйрен мектеп сабақ', 'ғылым білім оқу'),
 ('дос жолдас достық', 'дос достық жолдас'),
 ('әділ әділет қиянат', 'әділет ар ынсап'),
 ('еңбек кәсіп жұмыс жауапкершілік', 'еңбек талап еріншек'),
 ('уақыт өмір сағат', 'уақыт өмір сағат'),
 ('махаббат сүйіспеншілік сүйемін', 'махаббат сүй'),
 ('ақыл қайрат жүрек', 'ақыл қайрат жүрек'),
 ('мақсат арман болашақ', 'талап мақсат өнер'),
 ('табиғат қыс жаз күз көктем', 'табиғат қыс жаз күз'),
 ('адамгершілік ұят мінез', 'адам ар мінез'),
]
STOP = set('қалай болады керек туралы айтқан қандай деген маған берші менің өзімді өлең поэма абай абайдың шығармасы жазған бойынша көрсет қайдан жеңуге'.split())
CACHE = {}

def api(**params):
    url = API+'?'+urlencode(dict(params,format='json',formatversion=2))
    req = Request(url, headers={'User-Agent':'AbayTanuStudentProject/1.0 (educational literary reader)','Accept':'application/json'})
    with urlopen(req, timeout=6) as r:
        if r.geturl().split('/')[2] != 'wikisource.org':
            raise ValueError('Unexpected source host')
        data = json.loads(r.read(1_500_000))
    if 'error' in data: raise ValueError('Wikisource API error')
    return data

class VerseParser(HTMLParser):
    """Collect verse paragraphs; ignore navigation, headings and footnotes."""
    VOID = {'br','hr','img','input','meta','link','wbr','area','col','embed','param','source','track'}
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack=[]; self.blocks=[]; self.buf=None; self.root_depth=0; self.skipped=0
    def handle_starttag(self, tag, attrs):
        a=dict(attrs); classes=set(a.get('class','').split())
        if tag=='br':
            if self.buf is not None and not self.skipped: self.buf.append('\n')
            return
        if tag in self.VOID: return
        blocked=tag in {'script','style','sup','table','aside','nav','figure','ol','ul'} or bool(classes & {'reference','references','mw-editsection','noprint','ws-header','header','hatnote','license','licensetpl','metadata'})
        self.stack.append((tag,blocked)); self.skipped+=int(blocked)
        if self.buf is None and not self.skipped and (tag=='p' or (tag=='div' and 'poem' in classes)):
            self.buf=[]; self.root_depth=len(self.stack)
        elif self.buf is not None and tag=='p' and not self.skipped: self.buf.append('\n')
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag,attrs)
        if tag not in self.VOID:self.handle_endtag(tag)
    def handle_data(self, data):
        if self.buf is not None and not self.skipped:self.buf.append(data)
    def handle_endtag(self, tag):
        idx=next((i for i in range(len(self.stack)-1,-1,-1) if self.stack[i][0]==tag),None)
        if idx is None:return
        if self.buf is not None and idx<self.root_depth:
            self.blocks.append(''.join(self.buf));self.buf=None
        for _,blocked in self.stack[idx:]:self.skipped-=int(blocked)
        del self.stack[idx:]

def passages_from_html(html):
    p=VerseParser(); p.feed(html)
    chunks=[]
    for block in p.blocks:
        lines=[' '.join(line.split()) for line in block.splitlines() if line.strip()]
        # Accept multi-line verse only; reject single-line author/heading metadata.
        if len(lines)<2:continue
        for i in range(0,len(lines),4):
            part=lines[i:i+4]
            if len(part)==1 and i:part=lines[max(0,i-2):i+1]
            text='\n'.join(part)
            if 25<=len(text)<=650 and text not in chunks:chunks.append(text)
    return chunks

def keywords(question):
    q=question.casefold(); terms=[]
    for triggers,words in GROUPS:
        if any(x in q for x in triggers.split()):terms.extend(words.split())
    # Only approved literary terms go to Wikisource; the full question stays with Gemini.
    return list(dict.fromkeys(terms))[:5]

def search_category(cat, terms):
    query='incategory:"'+cat+'" ('+' OR '.join(terms)+')'
    data=api(action='query',list='search',srsearch=query,srnamespace=0,srlimit=4,srprop='')
    return [x['pageid'] for x in data.get('query',{}).get('search',[]) if type(x.get('pageid')) is int]

def load_page(pageid):
    data=api(action='parse',pageid=pageid,prop='text|categories|revid',redirects=1)['parse']
    names={str(c.get('category',c.get('*',''))).replace('_',' ') for c in data.get('categories',[])}
    kind=next((label for cat,label in CATEGORIES.items() if cat in names),None)
    if not kind:return []
    rev=data.get('revid'); title=data.get('title'); html=data.get('text')
    if isinstance(html,dict):html=html.get('*','')
    if type(rev) is not int or not isinstance(title,str) or not isinstance(html,str):return []
    return [{'kind':'web','title':title,'genre':kind,'text':t,'url':'https://wikisource.org/w/index.php?oldid='+str(rev),'source':'Wikisource','ref':f'web:{pageid}:{rev}:{i}'} for i,t in enumerate(passages_from_html(html),1)]

def retrieve(question):
    terms=keywords(question)
    if not terms:return {},'no_keywords'
    cachekey=tuple(terms); cached=CACHE.get(cachekey)
    if cached and time.monotonic()-cached[0]<3600:return cached[1],cached[2]
    errors=False; ids=[]; found=[]
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs=[pool.submit(search_category,c,terms) for c in CATEGORIES]
        for job in jobs:
            try:ids.extend(job.result())
            except Exception:errors=True
        # Keep a bounded number of public API requests.
        jobs=[pool.submit(load_page,i) for i in list(dict.fromkeys(ids))[:6]]
        for job in jobs:
            try:found.extend(job.result())
            except Exception:errors=True
    def score(p):return sum(t in p['text'].casefold() for t in terms)*3+sum(t in p['title'].casefold() for t in terms)
    found.sort(key=score,reverse=True)
    result={p['ref']:{k:v for k,v in p.items() if k!='ref'} for p in found[:35]}
    status='partial' if errors and result else 'unavailable' if errors else 'ok' if result else 'no_results'
    if status=='ok':
        if len(CACHE)>=64:CACHE.clear()
        CACHE[cachekey]=(time.monotonic(),result,status)
    return result,status
