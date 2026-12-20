import json
from pathlib import Path
from solver import solve

def sample():
    return json.loads((Path(__file__).parents[1]/'frontend/public/demo.json').read_text())

def test_late():
    d=sample()
    for g in d['guests']:
        g['confirmed']=True
    r=solve(d)
    a=r['assignments']
    print(r['status'],r['elapsedMs'])
    assert len(a)==400 and sum(a[i]!=t for i,t in d['previousAssignments'].items())==3
    assert len({a[str(i)] for i in range(397,401)})==1
    assert a['1']!=a['10']

def test_no_changes():
    d=sample()
    assert solve(d)['assignments']==d['previousAssignments']

def test_conflict():
    d=sample()
    d['guests'][0]['avoid']=['2']
    assert solve(d)['status']=='infeasible'

def test_access():
    d=sample()
    for t in d['tables']:
        t['slots']=0
    assert solve(d)['status']=='infeasible'

def test_deployed_handler(monkeypatch):
    from handler import handler
    origin = 'https://example.org'
    monkeypatch.setenv('WEB_ORIGIN', origin)
    event = dict(httpMethod='POST', path='/api/solve', headers={'origin':origin},
                 requestContext={'stage':'demo'}, body=json.dumps(sample()), isBase64Encoded=False)
    response = handler(event, None)
    assert response['headers']['Access-Control-Allow-Origin'] == origin
    assert len(json.loads(response['body'])['assignments']) == 396

def test_public_limits():
    import pytest
    from handler import validate_request
    data = sample()
    validate_request(data)
    data['guests'][0]['avoid'] = ['2'] * 1001
    with pytest.raises(ValueError):
        validate_request(data)
    data = sample()
    data['tables'][0]['capacity'] = 1000000000
    with pytest.raises(ValueError):
        validate_request(data)

def guest_request(change):
    from handler import handler
    data=sample()
    data['change']=change
    event=dict(httpMethod='POST',path='/api/guests',headers={},requestContext={'stage':'demo'},
               body=json.dumps(data),isBase64Encoded=False)
    return json.loads(handler(event,None)['body'])

def test_add_guest():
    guest=dict(sample()['guests'][5],id='401',name='Test')
    result=guest_request(dict(action='add',guest=guest))
    assert len(result['assignments'])==397 and len(result['guests'])==401
    assert not result['movedGuestIds']

def test_edit_and_remove():
    guest=dict(sample()['guests'][0],confirmed=False)
    result=guest_request(dict(action='update',id='1',guest=guest))
    assert '1' not in result['assignments']
    result=guest_request(dict(action='remove',id='10'))
    assert '10' not in result['assignments'] and not result['guests'][0]['avoid']

def test_edit_rejection():
    guest=dict(sample()['guests'][0],avoid=['2'])
    assert guest_request(dict(action='update',id='1',guest=guest))['status']=='infeasible'
    assert guest_request(dict(action='add',guest=guest))['status']=='invalid'

def test_forced_move_and_locks():
    d=sample()
    d['tables'][0]['locked']=True
    d['move']={'id':'6','table':'2'}
    assert solve(d)['status']=='infeasible'
    d['tables'][0]['locked']=False
    a=solve(d)['assignments']
    assert a['6']=='2' and sum(d['previousAssignments'][i]!=t for i,t in a.items())==1
    d['move']={'id':'1','table':'2'}
    assert 'accessible' in solve(d)['issues'][0]

def test_frozen_table():
    d=sample()
    d['tables'][0]['locked']=True
    d['guests'][5]['confirmed']=False
    assert 'Unlock' in solve(d)['issues'][0]
    d['guests'][5]['confirmed']=True
    d['guests'][-1]['confirmed']=True
    a=solve(d)['assignments']
    assert {i for i,t in a.items() if t=='1'}=={str(i) for i in range(1,10)}

def test_reduced_capacity_and_group_move():
    d=sample()
    d['tables'][0]['capacity']=8
    a=solve(d)['assignments']
    assert list(a.values()).count('1')<=8
    d=sample()
    d['move']={'id':'10','table':'3'}
    a=solve(d)['assignments']
    assert all(a[str(i)]=='3' for i in range(10,15))


def test_variable_tables():
    from handler import validate_request
    from collections import Counter
    for sizes in [[4]*40,[4]*100,[2,4,6,8,12,16,20]]:
        tables=[dict(id=str(i+1),capacity=c,slots=0,zone='Indoor') for i,c in enumerate(sizes)]
        guests=[dict(id=str(i),name='Guest',family='',group='',avoid=[],confirmed=True,warm=False,access=False) for i in range(sum(sizes))]
        data=dict(tables=tables,guests=guests)
        validate_request(data)
        assert Counter(solve(data)['assignments'].values())=={t['id']:t['capacity'] for t in tables}
    for g in guests[:12]:
        g.update(group='family',access=True,warm=True,priority='required')
    tables[4].update(slots=12,zone='Warm')
    guests[12]['avoid']=['0']
    assigned=solve(data)['assignments']
    assert all(assigned[str(i)]=='5' for i in range(12))
    assert assigned['12']!='5'
