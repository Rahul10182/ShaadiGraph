#!/bin/bash
set -eu
aws ecr create-repository --repository-name shaadigraph --image-tag-mutability IMMUTABLE
aws ecr set-repository-policy --repository-name shaadigraph --policy-text '{"Version":"2012-10-17","Statement":[{"Sid":"LambdaECRImageRetrievalPolicy","Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":["ecr:BatchGetImage","ecr:GetDownloadUrlForLayer"],"Condition":{"ArnLike":{"aws:SourceArn":"arn:aws:lambda:ap-south-1:717279714450:function:shaadigraph-solver"}}}]}'
aws ecr put-lifecycle-policy --repository-name shaadigraph --lifecycle-policy-text '{"rules":[{"rulePriority":1,"description":"Keep three releases","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":3},"action":{"type":"expire"}}]}'
aws apigateway create-rest-api --name ShaadiGraph --endpoint-configuration types=REGIONAL --query id
aws amplify create-app --name ShaadiGraph --platform WEB --query app.appId
