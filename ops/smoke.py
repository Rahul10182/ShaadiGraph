"""Verify a live release using only the fictional demo."""
import json, re, sys, urllib.request as http
site, api = sys.argv[1:]
def get(url):
    with http.urlopen(url, timeout=35) as r:
        return r.read().decode()
html = get(site)
bundle = re.search(r'src="(/assets/[^"]+\.js)"',html)[1]
assert api in get(site+bundle)
data = json.loads(get(site+'/demo.json'))
old = data['previousAssignments']
assert len(old)==396
for g in data['guests']:
    g['confirmed']=True
url=api+'/api/solve'
with http.urlopen(http.Request(url,method='OPTIONS',headers={'Origin':site,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'})) as r:
    assert r.headers['Access-Control-Allow-Origin']==site
    assert 'POST' in r.headers['Access-Control-Allow-Methods']
    assert 'content-type' in r.headers['Access-Control-Allow-Headers'].lower()
with http.urlopen(http.Request(url,data=json.dumps(data).encode(),headers={'Origin':site,'Content-Type':'application/json'}),timeout=35) as r:
    assert r.headers['Access-Control-Allow-Origin']==site
    result=json.load(r)
a=result['assignments']
assert len(a)==400 and sum(a[k]!=v for k,v in old.items())==3
assert len({a[k] for k in a if k not in old})==1
assert all(list(a.values()).count(t['id'])==10 for t in data['tables'])
print(site, result['status'], result['elapsedMs'], 'ms, 400 seated with 3 moves')
