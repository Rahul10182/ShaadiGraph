> The live Mumbai deployment uses [GitHub OIDC releases](ops/README.md). The SAM example below is an alternative. Do not deploy a duplicate stack.

# ShaadiGraph deployment

The local demo works without AWS. These files prepare an optional cloud demo. No workflow deploys automatically.

## Connect from VS Code on macOS

1. Press Shift+Command+P, choose Tasks → Run Task, then GitHub sign in. Authenticate in the browser and allow Git to use the account if prompted. The GitHub Pull Requests sidebar may separately request VS Code authorization.
2. Run AWS sign in for an ordinary AWS console identity with permission to sign in for local development. This uses the shaadigraph profile in Mumbai. For IAM Identity Center use `aws configure sso --profile shaadigraph` and `aws sso login --profile shaadigraph` instead. Select the corresponding profile in AWS Toolkit's Explorer if available. The Toolkit may require a separate connection.
3. Run Check connections. Confirm the GitHub account and AWS account before publishing. Student verification is separate on AWS Builder Center.
4. To publish privately after reviewing the committed files, run `gh repo create ShaadiGraph --private --source=. --remote=origin --push` once, provided no remote exists. GitHub Actions runs tests and builds the Lambda image on Linux.

## Optional live demo

Cloud deployment creates billable resources and a public unauthenticated solver. CORS only restricts browsers. Use fictional data, set a budget alert and restrict access before public promotion. Keep credentials out of the repository and frontend.

1. In Amplify Hosting, connect only the intended GitHub repository and select main. Use the repository root and amplify.yml. Note the generated HTTPS origin without a trailing slash. The first build can display the sample chart but solving requires the API.
2. Install AWS SAM CLI and start Docker with Linux amd64 support. Run from the repository root. The image packages native OR-Tools dependencies for Lambda rather than copying the Mac virtual environment.

```sh
export AWS_PROFILE=shaadigraph AWS_REGION=ap-south-1
export DOCKER_DEFAULT_PLATFORM=linux/amd64 BUILDX_NO_DEFAULT_ATTESTATIONS=1
sam validate --lint --region ap-south-1
sam build
sam deploy --guided --stack-name shaadigraph-demo --region ap-south-1
```

Enter the Amplify origin for WebOrigin. Review the change set, IAM execution role, managed ECR image repository and public endpoint before accepting. Use the ApiBase output including /demo as the Amplify variable VITE_API_BASE with no trailing slash. Rebuild Amplify. Confirm that the preview seats 400 guests and that the API returns the configured origin. If the domain changes, update WebOrigin and redeploy.

3. After judging, remove the Amplify app and run `sam delete --stack-name shaadigraph-demo --region ap-south-1 --profile shaadigraph`. Review retained ECR images, log groups, build artifacts and billing.
