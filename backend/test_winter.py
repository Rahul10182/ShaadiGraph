import itertools
import random
import json
from pathlib import Path
import pytest
from solver import solve, STRATEGIES
from handler import handler

def guest(i, **kw):
    return dict(dict(id=str(i),name=f'Guest {i}',warm=True,access=False,confirmed=True,
                     group='',family='',avoid=[]),**kw)

def venue(*guests):
    return dict(guests=list(guests),tables=[dict(id=str(i),zone=z,capacity=1,slots=int(i==1))
        for i,z in enumerate(('Warm','Indoor','Draught'))],previousAssignments={})

def api(data):
    event=dict(httpMethod='POST',path='/api/solve',headers={},requestContext={'stage':'local'},
               body=json.dumps(data),isBase64Encoded=False)
    return json.loads(handler(event,None)['body'])

@pytest.mark.parametrize('strategy',STRATEGIES)
def test_priorities(strategy):
    d=venue(guest(1),guest(2,priority='high'),guest(3,warm=False))
    d['strategy']=strategy
    assert solve(d)['assignments']=={'1':'1','2':'0','3':'2'}
    d['guests'][0]['priority']='required'
    assert solve(d)['assignments']['1']=='0'
    d['guests'][1]['priority']='required'
    result=api(d)
    assert result['status']=='infeasible' and not result['options']

@pytest.mark.parametrize('strategy',STRATEGIES)
def test_draught_and_access(strategy):
    d=venue(guest(1,avoidDraft=True),guest(2,access=True),guest(3))
    d.update(strategy=strategy,previousAssignments={'1':'2','2':'1','3':'0'})
    assert solve(d)['assignments']=={'1':'0','2':'1','3':'2'}
    d['guests'][1]['priority']='required'
    assert solve(d)['status']=='infeasible'
    d['guests'][1]['priority']='high'
    for g in d['guests']: g['avoidDraft']=True
    assert 'draught-free' in solve(d)['issues'][0]

def test_strategy_tradeoffs():
    d=venue(guest(1,priority='high'),guest(2,warm=False))
    d['tables']=d['tables'][:2]
    d['previousAssignments']={'1':'1','2':'0'}
    assert solve(d)['assignments']==d['previousAssignments']
    for s in ['comfort','balanced']:
        assert solve(dict(d,strategy=s))['assignments']=={'1':'0','2':'1'}
    d=venue(guest(1,family='X'),guest(2,family='X'))
    d['tables'][1]['capacity']=2
    d['previousAssignments']={'1':'0','2':'1'}
    assert solve(dict(d,strategy='family'))['assignments']=={'1':'1','2':'1'}
    assert solve(dict(d,strategy='comfort'))['assignments']==d['previousAssignments']

def test_conflict_options_are_feasible_and_preserve_separation():
    d=venue(guest(1,group='A',avoid=['2']),guest(2,group='A'))
    d['tables'][0]['capacity']=2
    res=api(d)
    assert res['status']=='infeasible' and len(res['options'])==2
    for fix in res['options']:
        assert fix['guests'][0]['avoid']==['2']
        assert fix['assignments']['1']!=fix['assignments']['2']
        assert solve(fix)['status']=='optimal'
    assert all(g['group']=='A' for g in d['guests'])

def test_verified_split_keeps_access_and_pending():
    d=venue(*[guest(i,group='A',access=True) for i in range(3)],guest(4,group='A-B',confirmed=False))
    for t in d['tables']: t.update(capacity=4,slots=2)
    result=api(d)['options'][0]
    assert result['guests'][1]['group']!='A-B'
    assert all(g['access'] for g in result['guests'][:3])
    assert len(set(result['assignments'].values()))==2 and '4' not in result['assignments']

def test_invalid_and_timeout():
    assert api(dict(venue(guest(1)),strategy='fake'))['status']=='invalid'
    for bad in (dict(priority='urgent'),dict(avoidDraft='x'),dict(priority='required',warm=False)):
        assert api(venue(guest(1,**bad)))['status']=='invalid'
    assert solve(venue(guest(1)),seconds=0)['status']=='timeout'

@pytest.mark.parametrize('strategy',STRATEGIES)
def test_400_seats(strategy):
    data=json.loads((Path(__file__).parents[1]/'frontend/public/demo.json').read_text())
    for g in data['guests']: g['confirmed']=True
    data['strategy']=strategy
    r=solve(data)
    assert len(r['assignments'])==400
    assert sum(t!=r['assignments'][i] for i,t in data['previousAssignments'].items())==3
    print(strategy,r['status'],r['elapsedMs'])

def test_against_exhaustive_search():
    rng=random.Random(381)
    for _ in range(20):
        d=venue(*[guest(i,priority=rng.choice(['normal','high']),family=rng.choice(['X','Y','']),
                      avoidDraft=rng.choice([True,False])) for i in range(4)])
        for t in d['tables']:t['capacity']=2
        prev=['0','0','1','2']
        d['previousAssignments']=dict(zip('0123',prev))
        people=d['guests']
        def scores(a):
            moves=sum(x!=y for x,y in zip(prev,a))
            cold=sum((4 if g['priority']=='high' else 1)*{'0':0,'1':2,'2':3}[v] for g,v in zip(people,a))
            family=sum(len({v for g,v in zip(people,a) if g['family']==f}) for f in ('X','Y'))
            return dict(stable=(moves,cold,family),comfort=(cold,moves,family),
                        family=(family,cold,moves),balanced=2*moves+cold+3*family)
        candidates=[scores(a) for a in itertools.product('012',repeat=4)
                    if all(a.count(t)<=2 for t in '012') and all(t!='2' or not g['avoidDraft'] for t,g in zip(a,people))]
        for s in STRATEGIES:
            result=solve(dict(d,strategy=s))
            assert result['status']=='optimal'
            assert scores([result['assignments'][i] for i in '0123'])[s]==min(v[s] for v in candidates)

@pytest.mark.parametrize("limit", [0, 1, 3, 12, 13])
def test_move_budget(limit):
    from test_solver import sample
    d=sample()
    d["tables"][0]["zone"]="Indoor"
    result=solve(dict(d, strategy="comfort", maxMoves=limit))
    assert sum(d["previousAssignments"][i]!=t for i,t in result["assignments"].items())<=limit
    if limit==0:
        assert result["assignments"]==d["previousAssignments"]

def test_move_limit_does_not_relax_rules():
    from test_solver import sample
    d=sample()
    for g in d["guests"]:g["confirmed"]=True
    assert solve(dict(d,maxMoves=2))["status"]=="infeasible"
    assert len(solve(dict(d,maxMoves=3))["assignments"])==400
    for invalid in [-1,True,401,1.5,"1"]:
        with pytest.raises(ValueError):solve(dict(d,maxMoves=invalid))
