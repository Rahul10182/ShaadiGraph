import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from aws_lambda_powertools import Logger
from aws_lambda_powertools.event_handler import APIGatewayRestResolver
from solver import solve

app = APIGatewayRestResolver()
log = Logger(service='shaadigraph')


@app.post('/api/solve')
def optimize():
    try:
        data = app.current_event.json_body
        if len(data['guests']) > 400 or len(data['tables']) > 40:
            raise ValueError('This venue supports up to 400 guests and 40 tables.')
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
