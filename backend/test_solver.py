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
