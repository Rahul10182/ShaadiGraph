from portal import update,scope
import pytest

@pytest.fixture()
def wedding():
    data={}
    update(data,dict(op='publish',wedding=dict(name='Dev & Mira',date='',venue='Garden',archived=False,tables=['1'],guests=[dict(id='1',name='Anya',table='1'),dict(id='2',name='Sana',table='')])),True)
    return data

def grant(data,role):
    update(data,dict(op='grant',label='test',role=role,table='1'),True)
    return list(data['roles'])[-1]

@pytest.mark.parametrize('role',['viewer','reception','coordinator'])
def test_scope(wedding,role):
    token=grant(wedding,role)
    view,_=update(wedding,dict(op='open',code=token))
    assert 'roles' not in view and 'code' not in view['people']['1']
    for op in ['grant','publish','rotate','revoke','temperature']:
        with pytest.raises(ValueError):update(wedding,dict(op=op,code=token))
    if role!='coordinator':
        with pytest.raises(ValueError):update(wedding,dict(op='record',guest='1',reply='yes',code=token))
    if role=='viewer':
        with pytest.raises(ValueError):update(wedding,dict(op='checkin',ticket=wedding['people']['1']['code'],code=token))
    update(wedding,dict(op='revoke',target=token),True)
    with pytest.raises(ValueError):update(wedding,dict(op='open',code=token))

def test_rsvp_checkin(wedding):
    g=wedding['people']['1']
    out,_=update(wedding,dict(op='reply',code=g['code'],reply='yes'))
    assert 'people' not in out and 'Sana' not in str(out) and g['reply']=='yes'
    access=grant(wedding,'reception')
    for expected in [False,True]:
        out,_=update(wedding,dict(op='checkin',code=access,ticket=g['code']))
        assert out['duplicate']==expected
    with pytest.raises(ValueError):update(wedding,dict(op='reply',code=g['code'],reply='no'))
    with pytest.raises(ValueError):update(wedding,dict(op='checkin',code=access,ticket=wedding['people']['2']['code']))

def test_revoke_expire(wedding):
    old=wedding['people']['1']['code']
    update(wedding,dict(op='rotate',guest='1'),True)
    with pytest.raises(ValueError):update(wedding,dict(op='open',code=old))
    wedding['until']=0
    with pytest.raises(ValueError):update(wedding,dict(op='open',code=wedding['people']['1']['code']))
    assert scope('alice','abc')!=scope('bob','abc')

def test_sensor(wedding):
    code=grant(wedding,'sensor')
    update(wedding,dict(op='temperature',table='2',code=code,celsius=19.8))
    assert wedding['readings']['1']['celsius']==19.8 and '2' not in wedding['readings']
    for bad in [True,80,None,float('nan')]:
        with pytest.raises(ValueError):update(wedding,dict(op='temperature',code=code,celsius=bad))
    with pytest.raises(ValueError):update(wedding,dict(op='open',code=code))
