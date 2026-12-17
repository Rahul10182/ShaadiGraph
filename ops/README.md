# Mumbai deployment

The live demo is already provisioned. Use phase deploy for future releases. Do not run init or bootstrap again. Verify the live app from the repository root with

```sh
python3 ops/smoke.py https://main.d383l3a6vhjj71.amplifyapp.com https://rx1d6jwr72.execute-api.ap-south-1.amazonaws.com/demo
```

This release path is independent of the optional SAM example. Do not run both. It uses the private repository's immutable OIDC subject on main. No access keys are stored in GitHub. The two IAM roles are separate so the solver cannot publish code.

1. After account owner approval, run roles.py init from the repository root using the designated setup profile. This is a one-time operation. Inspect partial results before retrying a failure.
2. Dispatch Mumbai release on main with phase bootstrap once. Record the API Gateway REST ID and Amplify app ID. This creates an empty regional REST API, an Amplify app and the ECR repository.
3. Replace bootstrap permissions immediately with python3 ops/roles.py REST_ID APP_ID, substituting actual IDs. Store REST_ID and APP_ID as repository variables. If bootstrap fails, remove the bootstrap role policy until the issue is resolved.
4. Dispatch phase deploy to release. This uses temporary role credentials and a private ECR image. The workflow overwrites the dedicated API definition and publishes the Vite bundle directly to Amplify. A push runs checks only.
5. Verify OPTIONS and POST /demo/api/solve, dashboard load, and the 396-to-400 preview. Keep real guest data out of this public demo. The per-stage throttle limits traffic but does not guarantee a cost cap.

To retire the demo, remove the dedicated API, Amplify app, function, image repository and log group, then remove the two inline policies and their roles. Check other workloads before removing any shared OIDC provider. Review AWS billing separately.
