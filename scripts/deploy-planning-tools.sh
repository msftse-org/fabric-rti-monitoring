#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCATION="${AZURE_LOCATION:-westus3}"
GROUP="${AZURE_RESOURCE_GROUP:-rg-frti-planning-tools}"
SUBSCRIPTION="${AZURE_SUBSCRIPTION_ID:-$(az account show --query id --output tsv --only-show-errors)}"
if [[ -z "$SUBSCRIPTION" ]]; then
  echo "Select an Azure subscription before deploying." >&2
  exit 1
fi

cd "$ROOT"
npm --prefix apps run build:planning-tools
npm --prefix apps/planning-tools test

az deployment sub validate \
  --subscription "$SUBSCRIPTION" \
  --location "$LOCATION" \
  --template-file infra/planning-tools-main.bicep \
  --parameters resourceGroupName="$GROUP" location="$LOCATION" \
  --only-show-errors --output none

az deployment sub what-if \
  --subscription "$SUBSCRIPTION" \
  --location "$LOCATION" \
  --template-file infra/planning-tools-main.bicep \
  --parameters resourceGroupName="$GROUP" location="$LOCATION" \
  --only-show-errors

APP="$(az deployment sub create \
  --subscription "$SUBSCRIPTION" \
  --name public-planning-tools \
  --location "$LOCATION" \
  --template-file infra/planning-tools-main.bicep \
  --parameters resourceGroupName="$GROUP" location="$LOCATION" \
  --query properties.outputs.webAppName.value --output tsv --only-show-errors)"
if [[ -z "$APP" ]]; then
  echo "Deployment did not return a Web App name." >&2
  exit 1
fi

az webapp deploy --resource-group "$GROUP" --name "$APP" \
  --subscription "$SUBSCRIPTION" \
  --src-path output/planning-tools.zip --type zip \
  --track-status false --enriched-errors true

HOST="$(az webapp show --resource-group "$GROUP" --name "$APP" \
  --subscription "$SUBSCRIPTION" \
  --query defaultHostName --output tsv --only-show-errors)"
if [[ -z "$HOST" ]]; then
  echo "Could not resolve the public app hostname." >&2
  exit 1
fi
printf 'RTI Monitor: https://%s/\n' "$HOST"
printf 'Cost calculator: https://%s/#cost/input\n' "$HOST"
printf 'OTel setup: https://%s/#otel/input\n' "$HOST"
