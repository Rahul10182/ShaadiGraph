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
    if len(guests) > 400 or not 1 <= len(tables) <= 40:
        raise ValueError('This venue supports up to 400 guests and 40 tables.')
    if not isinstance(data.get('previousAssignments', {}), dict):
        raise ValueError('Invalid previous assignments.')
    for t in tables:
        if not isinstance(t['id'], str) or t['zone'] not in ('Warm', 'Indoor', 'Draught'):
            raise ValueError('Invalid table ID or zone.')
        if not all(type(t[k]) is int for k in ('capacity','slots')) or not 0 <= t['slots'] <= t['capacity'] <= 10:
            raise ValueError('Invalid table capacity.')
    for g in guests:
        if not all(isinstance(g[k], str) and len(g[k]) <= 128 for k in ('id','name','family','group')):
            raise ValueError('Invalid guest name, ID or group.')
        if not all(type(g[k]) is bool for k in ('access','warm','confirmed')):
            raise ValueError('Invalid guest flags.')
        if not isinstance(g['avoid'], list) or not all(isinstance(i, str) for i in g['avoid']):
            raise ValueError('Invalid exclusions.')
    if sum(len(g['avoid']) for g in guests) > 1000:
        raise ValueError('Use at most 1,000 exclusions.')


@app.post('/api/solve')
def optimize():
    try:
        if len(app.current_event.body or '') > 256000:
            raise ValueError('Maximum request size is 256 KB.')
        data = app.current_event.json_body
        validate_request(data)
        result = solve(data)
    except (KeyError, TypeError, ValueError) as e:
        return {'status': 'invalid', 'issues': [str(e)]}
    log.info('Seating result', status=result['status'], elapsed=result.get('elapsedMs'))
    return result


def handler(event, context):
    response = app.resolve(event, context)
    if origin := os.getenv('WEB_ORIGIN'):
        response.setdefault('headers', {})['Access-Control-Allow-Origin'] = origin
    return response


class Local(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length'])).decode()
        response = handler(dict(httpMethod='POST', path=self.path, headers={},
                                requestContext={'stage':'local'}, body=body, isBase64Encoded=False), None)
        self.send_response(response['statusCode'])
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(response['body'].encode())


if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 8787), Local).serve_forever()
