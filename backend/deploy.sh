#!/usr/bin/env bash
# Builds the Lambda package and deploys the SAM stack.
#
# Secrets come from deploy.env (gitignored) and are passed as NoEcho CloudFormation parameters.
# This script never uses --guided or --save-params, so nothing is written to samconfig.toml.
#
# Usage (from backend/):  ./deploy.sh
# Optional env: AWS_PROFILE (default "default"), AWS_REGION (default us-east-2), STACK_NAME, SAM
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f deploy.env ]; then
  echo "deploy.env not found. Copy deploy.env.example to deploy.env and fill it in." >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
source deploy.env
set +a

for name in DB_URL DB_USERNAME DB_PASSWORD ANTHROPIC_API_KEY; do
  if [ -z "${!name:-}" ]; then
    echo "$name is empty in deploy.env" >&2
    exit 1
  fi
done

PROFILE="${AWS_PROFILE:-default}"
REGION="${AWS_REGION:-us-east-2}"
STACK="${STACK_NAME:-ticket-triage-ai}"
SAM="${SAM:-sam}"

echo "Building Lambda package..."
./mvnw -q clean package -Plambda -DskipTests

echo "Deploying stack $STACK to $REGION (profile $PROFILE)..."
# Values are wrapped in literal double quotes so SAM keeps '=' and '&' inside them (e.g. JDBC URLs).
"$SAM" deploy \
  --template-file template.yaml \
  --stack-name "$STACK" \
  --region "$REGION" \
  --profile "$PROFILE" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-confirm-changeset \
  --no-fail-on-empty-changeset \
  --parameter-overrides \
    "DbUrl=\"$DB_URL\"" \
    "DbUsername=\"$DB_USERNAME\"" \
    "DbPassword=\"$DB_PASSWORD\"" \
    "AnthropicApiKey=\"$ANTHROPIC_API_KEY\"" \
    "AnthropicModel=\"${ANTHROPIC_MODEL:-claude-haiku-5-5}\"" \
    "CorsAllowedOrigins=\"${CORS_ALLOWED_ORIGINS:-http://localhost:5173}\""

"$SAM" list stack-outputs --stack-name "$STACK" --region "$REGION" --profile "$PROFILE"
