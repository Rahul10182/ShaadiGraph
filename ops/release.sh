#!/bin/bash
set -euo pipefail
: "${REST_ID:?}" "${APP_ID:?}"
if [[ -n "${VITE_POOL:-}${VITE_CLIENT:-}${VITE_ORGANIZER_API:-}" ]]; then
  : "${VITE_POOL:?}" "${VITE_CLIENT:?}" "${VITE_ORGANIZER_API:?}"
fi
account=717279714450
registry=$account.dkr.ecr.ap-south-1.amazonaws.com
image=$registry/shaadigraph:$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT
name=shaadigraph-solver
domain=$(aws amplify get-app --app-id "$APP_ID" --query app.defaultDomain --output text)
origin=https://main.$domain
export VITE_API_BASE=https://$REST_ID.execute-api.ap-south-1.amazonaws.com/demo
aws ecr get-login-password | docker login --username AWS --password-stdin "$registry"
docker build --provenance=false --platform linux/amd64 -t "$image" backend
docker run --rm --entrypoint python "$image" -c 'import handler'
docker push "$image"
if aws lambda get-function-configuration --function-name "$name" --query State; then
  aws lambda update-function-code --function-name "$name" --image-uri "$image" --query State
  aws lambda wait function-updated-v2 --function-name "$name"
else
  aws lambda create-function --function-name "$name" --package-type Image --code ImageUri="$image" --role arn:aws:iam::$account:role/ShaadiGraphRuntime --timeout 25 --memory-size 2048 --environment "Variables={WEB_ORIGIN=$origin}" --query State
  aws lambda wait function-active-v2 --function-name "$name"
fi
if ! aws lambda get-policy --function-name "$name" --query Policy --output text | grep -q ShaadiGraphApi; then
  aws lambda add-permission --function-name "$name" --statement-id ShaadiGraphApi --principal apigateway.amazonaws.com --action lambda:InvokeFunction --source-arn "arn:aws:execute-api:ap-south-1:$account:$REST_ID/demo/POST/api/solve"
fi
if ! aws lambda get-policy --function-name "$name" --query Policy --output text | grep -q ShaadiGraphGuests; then
  aws lambda add-permission --function-name "$name" --statement-id ShaadiGraphGuests --principal apigateway.amazonaws.com --action lambda:InvokeFunction --source-arn "arn:aws:execute-api:ap-south-1:$account:$REST_ID/demo/POST/api/guests"
fi
python3 ops/api.py "$origin" > /tmp/api.json
aws apigateway put-rest-api --rest-api-id "$REST_ID" --mode overwrite --body fileb:///tmp/api.json
aws apigateway create-deployment --rest-api-id "$REST_ID" --stage-name demo
aws apigateway update-stage --rest-api-id "$REST_ID" --stage-name demo --patch-operations op=replace,path='/*/*/throttling/rateLimit',value=1 op=replace,path='/*/*/throttling/burstLimit',value=2 --query stageName
npm --prefix frontend ci
npm --prefix frontend run build
(cd frontend/dist && zip -qr /tmp/site.zip .)
aws amplify get-branch --app-id "$APP_ID" --branch-name main --query branch.branchName || aws amplify create-branch --app-id "$APP_ID" --branch-name main --query branch.branchName
deployment=$(aws amplify create-deployment --app-id "$APP_ID" --branch-name main)
job=$(jq -r .jobId <<< "$deployment")
curl --fail --silent --show-error -T /tmp/site.zip "$(jq -r .zipUploadUrl <<< "$deployment")"
aws amplify start-deployment --app-id "$APP_ID" --branch-name main --job-id "$job" --query jobSummary.status
for i in {1..40}; do
  state=$(aws amplify get-job --app-id "$APP_ID" --branch-name main --job-id "$job" --query job.summary.status --output text)
  case "$state" in SUCCEED) echo "$origin"; exit 0;; FAILED|CANCELLED) exit 1;; esac
  sleep 5
done
exit 1
