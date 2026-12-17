"""API Gateway REST import document, with a single allowed browser origin."""
import json, sys
origin=sys.argv[1]
integration='x-amazon-apigateway-integration'
headers={'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'OPTIONS,POST'}
uri='arn:aws:apigateway:ap-south-1:lambda:path/2015-03-31/functions/arn:aws:lambda:ap-south-1:717279714450:function:shaadigraph-solver/invocations'
options={
 'responses':{'200':{'description':'CORS','headers':{h:{'type':'string'} for h in headers}}},
 integration:{'type':'mock','requestTemplates':{'application/json':'{"statusCode":200}'},
 'responses':{'default':{'statusCode':'200','responseParameters':{'method.response.header.'+k:"'"+v+"'" for k,v in headers.items()}}}}}
post={'responses':{'200':{'description':'Seating result'}},integration:{'type':'aws_proxy','httpMethod':'POST','uri':uri}}
print(json.dumps({'swagger':'2.0','info':{'title':'ShaadiGraph','version':'1.0'},
 'paths':{path:{'post':post,'options':options} for path in ('/api/solve','/api/guests')}}))
