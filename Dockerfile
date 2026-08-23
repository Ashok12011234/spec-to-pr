# The QA sandbox.
#
# Pinned by digest, not just by tag: a tag can be repointed, and a gate whose
# base image can change underneath it is not a deterministic gate. The
# @playwright/test version in package.json must match this image's version or
# Playwright will not find its pre-installed browsers.
FROM mcr.microsoft.com/playwright:v1.56.0-noble@sha256:35246d87a7c88ea9b771c65d33171b2611b02a8253b4b12ce6f94376c55f99f2

WORKDIR /app

# Dependencies are installed at BUILD time, which is the only stage with
# network access. The container then runs with `--network none`.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ENV CI=true \
    EXPECT_NO_NETWORK=1 \
    PORT=3000

CMD ["bash", "scripts/qa.sh"]
