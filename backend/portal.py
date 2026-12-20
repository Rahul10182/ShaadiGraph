"""Wedding-specific capability links. The organizer alone can publish or revoke."""
import hashlib
import json
import math
import re
import secrets
import time


def scope(owner, eid):
    if not owner or not re.fullmatch(r'[a-zA-Z0-9-]{1,64}',eid):
        raise ValueError('Missing wedding.')
    return hashlib.sha256((owner+'/'+eid).encode()).hexdigest()[:32]


def update(data, body, admin=False):
    now=int(time.time())
    op=body['op']
    roles=data.setdefault('roles',{})
    people=data.setdefault('people',{})
    readings=data.setdefault('readings',{})
    if admin and op=='publish':
        w=body['wedding']
        if len(w['guests'])>500:raise ValueError('Too many guests.')
        members={}
        for g in w['guests']:
            old=people.get(g['id'],{})
            if old.get('name')!=g['name']:
                old={'code':secrets.token_hex(8),'reply':'pending','arrived':0}
            members[g['id']]={**old,'name':g['name'],'table':g.get('table','')}
        people=data['people']=members
        data['details']={k:w[k] for k in ['name','date','venue','tables','archived']}
        data['until']=now+90*86400
    if not data.get('details') or (not admin and (data['until']<now or data['details']['archived'])):
        raise ValueError('Invitation unavailable.')
    info=data['details']
    code=body.get('code','')
    role='owner' if admin else roles.get(code,{}).get('role')
    if role=='sensor':
        if op!='temperature':raise ValueError('Sensor can only submit readings.')
        t=roles[code]['table']
        v=body['celsius']
        if type(v) not in (float,int) or not math.isfinite(v) or not -30<=v<=65:raise ValueError('Invalid temperature.')
        readings[t]={'celsius':round(v,1),'time':now}
        return {'saved':True},True
    if not role:
        person=next((g for g in people.values() if g['code']==code),None)
        if not person or op not in ('open','reply'):raise ValueError('Invalid or revoked invitation.')
        if op=='reply':
            if body['reply'] not in ('yes','no','maybe'):raise ValueError('Invalid reply.')
            if person['arrived']:raise ValueError('Already checked in. Contact the organizer.')
            person['reply']=body['reply']
        return {'role':'guest','details':info,'person':person},op=='reply'
    changed=op=='publish'
    if op=='grant' and admin:
        r=body['role']
        if r not in ('viewer','reception','coordinator','sensor') or len(roles)>=40:raise ValueError('Invalid role or team limit reached.')
        t=body.get('table','')
        if r=='sensor' and t not in info['tables']:raise ValueError('Select a table.')
        roles[secrets.token_urlsafe(24)]={'label':body['label'][:60],'role':r,'table':t}
        changed=True
    elif op=='revoke' and admin:
        roles.pop(body['target'],None)
        changed=True
    elif op=='rotate' and admin:
        people[body['guest']]['code']=secrets.token_hex(8)
        changed=True
    elif op=='checkin' and role in ('owner','coordinator','reception'):
        g=next((g for g in people.values() if g['code']==body['ticket']),None)
        if not g or not g['table'] or g['reply']=='no':raise ValueError('Check the wedding, RSVP and seat assignment.')
        if not g['arrived']:g['arrived']=now;changed=True
        return {'name':g['name'],'table':g['table'],'duplicate':not changed},changed
    elif op=='record' and role in ('owner','coordinator'):
        guest=people[body['guest']]
        if body['reply'] not in ('yes','no','maybe') or guest['arrived']:raise ValueError('Check the guest status.')
        guest['reply']=body['reply']
        changed=True
    elif op not in ('open','publish') or (op=='publish' and not admin):
        raise ValueError('Not permitted for this role.')
    view={'role':role,'details':info,'people':{i:{k:v for k,v in g.items() if admin or k!='code'} for i,g in people.items()}}
    if admin:view.update(roles=roles,readings=readings)
    return view,changed


def local(body):
    import sqlite3
    from pathlib import Path
    owner=body.get('owner')
    key=scope(owner,body['id']) if owner else body['key']
    with sqlite3.connect(Path(__file__).resolve().parent.parent/'.shaadi-events.sqlite') as db:
        db.execute('CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, payload TEXT)')
        db.execute('BEGIN IMMEDIATE')
        row=db.execute('SELECT payload FROM events WHERE id=?',(key,)).fetchone()
        data=json.loads(row[0]) if row else {}
        result,changed=update(data,body,bool(owner))
        if changed:db.execute('INSERT OR REPLACE INTO events VALUES(?,?)',(key,json.dumps(data)))
        return dict(result,key=key)


def shared(table,body,owner=None):
    key=scope(owner,body['id']) if owner else body['key']
    if not re.fullmatch('[a-f0-9]{32}',key):raise ValueError()
    pk={'owner':'portal#'+key,'item':'state'}
    row=table.get_item(Key=pk,ConsistentRead=True).get('Item',{})
    if owner and body.get('op') in ('sync', 'status'):
        if not row or row['expiresAt'] <= int(time.time()):
            return {'published': False}
        if body['op'] == 'status':
            return {'published': True}
        body = dict(body, op='publish')
    if owner and body.get('op') == 'publish':
        event = table.get_item(Key={'owner':owner,'item':'event#'+body['id']},ConsistentRead=True).get('Item')
        if not event or event['rev'] != body.get('revision'):
            raise ValueError('Refresh the wedding before publishing.')
        saved = json.loads(event['payload'])
        plan = saved['plan']
        body = dict(body, wedding={
            **{k:saved[k] for k in ('name','date','venue','archived')},
            'tables':[t['id'] for t in plan['tables']],
            'guests':[dict(id=g['id'], name=g['name'], table=plan['previousAssignments'].get(g['id'], '')) for g in plan['guests']]
        })
    data=json.loads(row.get('payload','{}'))
    out,changed=update(data,body,bool(owner))
    if changed:
        table.put_item(Item={**pk,'payload':json.dumps(data,ensure_ascii=False),'rev':secrets.token_hex(12),'expiresAt':data['until']},
            ConditionExpression='rev=:v' if row else 'attribute_not_exists(rev)',
            **({'ExpressionAttributeValues':{':v':row['rev']}} if row else {}))
    return dict(out,key=key)
