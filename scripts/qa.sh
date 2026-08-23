#!/usr/bin/env bash
#
# The QA gate itself. Runs inside the sandbox container; assumes no network.
set -euo pipefail

echo "── environment ─────────────────────────────────────────"
echo "node        $(node --version)"
echo "playwright  $(npx --no-install playwright --version)"
echo

if [ "${EXPECT_NO_NETWORK:-0}" = "1" ]; then
  echo "── egress check ────────────────────────────────────────"
  # The gate claims to be hermetic, so prove it instead of asserting it.
  node -e '
    const net = require("node:net");
    const socket = net.connect(443, "1.1.1.1");
    const pass = (why) => { console.log(`no egress confirmed (${why})`); process.exit(0); };
    socket.on("connect", () => {
      console.error("FAIL: the sandbox reached the public internet");
      process.exit(1);
    });
    socket.on("error", () => pass("connect refused"));
    setTimeout(() => pass("timed out"), 3000);
  '
  echo
fi

echo "── unit tests ──────────────────────────────────────────"
npm run test:unit
echo

echo "── browser tests ───────────────────────────────────────"
npm run test:e2e
echo

echo "QA GATE PASSED"
