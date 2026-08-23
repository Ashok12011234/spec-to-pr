#!/usr/bin/env bash
#
# Builds the sandbox image and runs the QA gate inside it with networking off.
# Identical locally and in CI — `npm run qa:sandbox` is the whole gate.
set -euo pipefail

IMAGE="${IMAGE:-spec-to-pr-qa:local}"

echo "building $IMAGE"
docker build --tag "$IMAGE" .

echo
echo "running the gate with --network none"
exec docker run \
  --rm \
  --init \
  --network none \
  --security-opt no-new-privileges \
  --memory 4g \
  --pids-limit 1024 \
  --env CI=true \
  --env EXPECT_NO_NETWORK=1 \
  "$IMAGE"
