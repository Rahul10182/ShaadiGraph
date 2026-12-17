"""Local operator only. Bootstrap, then restrict to the created resource IDs."""
import subprocess as sp,sys,json,re
def aws(*args):
    data=sp.check_output(['aws','--profile','shaadigraph','--region','ap-south-1',*args,'--output','json'])
    return json.loads(data) if data else {}
acct=aws('sts','get-caller-identity')['Account']
assert acct=='717279714450'
iam=f'arn:aws:iam::{acct}:'
provider='token.actions.githubusercontent.com'
oidc=iam+'oidc-provider/'+provider
prefix=f'ap-south-1:{acct}:'
repo='arn:aws:ecr:'+prefix+'repository/shaadigraph'
fn='arn:aws:lambda:'+prefix+'function:shaadigraph-solver'
api='arn:aws:apigateway:ap-south-1::/restapis'
amp='arn:aws:amplify:'+prefix+'apps'
def doc(*rules):
    return json.dumps(dict(Version='2012-10-17',Statement=rules))
def allow(actions,resource,**kw):
    return dict(Effect='Allow',Action=actions.split(),Resource=resource,**kw)
def policy(role,*rules):
    aws('iam','put-role-policy','--role-name',role,'--policy-name','ShaadiGraphOnly','--policy-document',doc(*rules))
if sys.argv[1:]==['init']:
    if not any(p['Arn']==oidc for p in aws('iam','list-open-id-connect-providers')['OpenIDConnectProviderList']):
        aws('iam','create-open-id-connect-provider','--url','https://'+provider,'--client-id-list','sts.amazonaws.com')
    for name,principal,action,conditions in [
        ('ShaadiGraphRuntime',{'Service':'lambda.amazonaws.com'},'sts:AssumeRole',{}),
        ('ShaadiGraphDeploy',{'Federated':oidc},'sts:AssumeRoleWithWebIdentity',{'Condition':{'StringEquals':{
          provider+':aud':'sts.amazonaws.com',provider+':sub':'repo:Rahul10182@156208789/ShaadiGraph@1501109237:ref:refs/heads/main'}}})]:
        aws('iam','create-role','--role-name',name,'--assume-role-policy-document',doc(dict(Effect='Allow',Principal=principal,Action=action,**conditions)))
    policy('ShaadiGraphRuntime',allow('logs:CreateLogGroup logs:CreateLogStream logs:PutLogEvents','arn:aws:logs:'+prefix+'log-group:/aws/lambda/shaadigraph-solver:*'))
    policy('ShaadiGraphDeploy',allow('ecr:CreateRepository ecr:SetRepositoryPolicy ecr:PutLifecyclePolicy',repo),
           allow('apigateway:POST',api),allow('amplify:CreateApp',amp+'/*'))
elif len(sys.argv)==3:
    rest,app=sys.argv[1:]
    assert all(re.fullmatch('[a-z0-9]+',s) for s in (rest,app))
    gateway=api+'/'+rest
    branch=amp+'/'+app+'/branches/main'
    policy('ShaadiGraphDeploy',
      allow('ecr:GetAuthorizationToken','*',Condition={'StringEquals':{'aws:RequestedRegion':'ap-south-1'}}),
      allow('ecr:BatchCheckLayerAvailability ecr:InitiateLayerUpload ecr:UploadLayerPart ecr:CompleteLayerUpload ecr:PutImage ecr:BatchGetImage ecr:GetDownloadUrlForLayer ecr:GetRepositoryPolicy',repo),
      allow('iam:PassRole',iam+'role/ShaadiGraphRuntime',Condition={'StringEquals':{'iam:PassedToService':'lambda.amazonaws.com'}}),
      allow('lambda:CreateFunction lambda:GetFunction lambda:GetFunctionConfiguration lambda:UpdateFunctionCode lambda:UpdateFunctionConfiguration lambda:GetPolicy',fn),
      allow('lambda:AddPermission',fn,Condition={'StringEquals':{'lambda:Principal':'apigateway.amazonaws.com'}}),
      allow('apigateway:GET apigateway:PUT apigateway:POST apigateway:PATCH',[gateway,gateway+'/*']),
      allow('amplify:GetApp amplify:CreateBranch amplify:GetBranch amplify:CreateDeployment amplify:StartDeployment amplify:GetJob',[amp+'/'+app,branch,branch+'/*']))
else:
    raise SystemExit('Specify init or REST_ID APP_ID')
