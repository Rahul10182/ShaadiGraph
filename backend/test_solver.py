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
