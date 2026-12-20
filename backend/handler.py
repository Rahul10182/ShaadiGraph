import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from aws_lambda_powertools import Logger
from aws_lambda_powertools.event_handler import APIGatewayRestResolver
from solver import solve

app = APIGatewayRestResolver()
log = Logger(service='shaadigraph')


def validate_request(data):
    guests, tables = data['guests'], data['tables']
    if not isinstance(guests, list) or not isinstance(tables, list):
        raise ValueError('Expected lists of guests and tables.')
    if len(guests) > 500 or not 1 <= len(tables) <= 100:
        raise ValueError('This venue supports 500 invitations and 100 tables.')
    if not isinstance(data.get('previousAssignments', {}), dict):
        raise ValueError('Invalid previous assignments.')
    for t in tables:
        if type(t.get('locked', False)) is not bool:
            raise ValueError('Invalid table lock.')
        if not isinstance(t['id'], str) or t['zone'] not in ('Warm', 'Indoor', 'Draught'):
            raise ValueError('Invalid table ID or zone.')
        if not all(type(t[k]) is int for k in ('capacity','slots')) or not 0 <= t['slots'] <= t['capacity'] <= 50:
            raise ValueError('Invalid table capacity.')
    for g in guests:
        if not all(isinstance(g[k], str) and len(g[k]) <= 128 for k in ('id','name','family','group')):
            raise ValueError('Invalid guest name, ID or group.')
        if not g['name'].strip() or not g['id'].strip():
            raise ValueError('Guest name and ID cannot be blank.')
        if not all(type(g[k]) is bool for k in ('access','warm','confirmed')):
            raise ValueError('Invalid guest flags.')
        if g.get('priority', 'normal') not in ('normal','high','required') or type(g.get('avoidDraft', False)) is not bool:
            raise ValueError('Invalid winter preferences.')
        if not g['warm'] and g.get('priority', 'normal') != 'normal':
            raise ValueError('Warmth priority requires a warmth request.')
        if not isinstance(g['avoid'], list) or not all(isinstance(i, str) for i in g['avoid']):
            raise ValueError('Invalid exclusions.')
    if sum(len(g['avoid']) for g in guests) > 1000:
        raise ValueError('Use at most 1,000 exclusions.')


def edit_guests(data):
    change = data['change']
    guests = data['guests']
    action = change['action']
    if action == 'add':
        guests.append(change['guest'])
        return
    target = change['id']
    if not any(g['id'] == target for g in guests):
        raise ValueError('Guest no longer exists.')
    if action == 'remove':
        data['guests'] = [g for g in guests if g['id'] != target]
        for g in data['guests']:
            g['avoid'] = [i for i in g['avoid'] if i != target]
    elif action == 'update' and change['guest']['id'] == target:
        data['guests'] = [change['guest'] if g['id'] == target else g for g in guests]
    else:
        raise ValueError('Invalid guest change.')


@app.post('/api/guests')
def edit():
    return optimize(editing=True)


@app.post('/api/solve')
def optimize(editing=False):
    try:
        if len(app.current_event.body or '') > 256000:
            raise ValueError('Maximum request size is 256 KB.')
        data = app.current_event.json_body
        validate_request(data)
        if editing:
            edit_guests(data)
            validate_request(data)
        result = solve(data)
        if result['status'] == 'infeasible':
            from resolutions import options
            result['options'] = options(data)
        if 'assignments' in result:
            prev = data.get('previousAssignments', {})
            result['movedGuestIds'] = [i for i,t in result['assignments'].items()
                                       if i in prev and prev[i] != t]
            if editing:
                result['guests'] = data['guests']
    except (KeyError, TypeError, ValueError) as e:
        return {'status': 'invalid', 'issues': [str(e)]}
    log.info('Seating result', editing=editing, guests=len(data['guests']), status=result['status'], elapsed=result.get('elapsedMs'))
    return result


def handler(event, context):
    response = app.resolve(event, context)
    if origin := os.getenv('WEB_ORIGIN'):
        response.setdefault('headers', {})['Access-Control-Allow-Origin'] = origin
    return response


class Local(BaseHTTPRequestHandler):
    def do_POST(self):
        if int(self.headers['Content-Length'])>310000:return self.send_error(413)
        body = self.rfile.read(int(self.headers['Content-Length'])).decode()
        if self.path=='/api/portal':
            import portal,json
            if self.headers.get_content_type()!='application/json':return self.send_error(415)
            try:
                result=portal.local(json.loads(body))
                self.send_response(200)
            except (ValueError,KeyError,TypeError,AttributeError) as exc:
                result={'error':str(exc) if isinstance(exc,ValueError) else 'Invalid request'}
                self.send_response(400)
            self.send_header('Content-Type','application/json')
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(json.dumps(result).encode())
            return
        response = handler(dict(httpMethod='POST', path=self.path, headers={},
                                requestContext={'stage':'local'}, body=body, isBase64Encoded=False), None)
        self.send_response(response['statusCode'])
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(response['body'].encode())


if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 8787), Local).serve_forever()
