#!/usr/bin/env bash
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

for name in DB_URL DB_USERNAME DB_PASSWORD ANTHROPIC_API_KEY TRIAGE_SHARED_SECRET; do
  if [ -z "${!name:-}" ]; then
    echo "$name is empty in deploy.env" >&2
    exit 1
  fi
done

PROFILE="${AWS_PROFILE:-default}"
REGION="${AWS_REGION:-us-east-2}"
STACK="${STACK_NAME:-ticket-triage-ai}"
SAM="${SAM:-sam}"

echo "Building ticket API package..."
./mvnw -q clean package -Plambda -DskipTests

echo "Installing triage service dependencies..."
(cd ../triage-service && npm ci --omit=dev --silent)

echo "Deploying stack $STACK to $REGION (profile $PROFILE)..."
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
    "TriageSharedSecret=\"$TRIAGE_SHARED_SECRET\"" \
    "CorsAllowedOrigins=\"${CORS_ALLOWED_ORIGINS:-http://localhost:5173}\""

"$SAM" list stack-outputs --stack-name "$STACK" --region "$REGION" --profile "$PROFILE"
