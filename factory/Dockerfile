# The factory's worker, for a cloud host (Railway or any Docker host). It takes the approved ideas a loompa site queues,
# builds and tests each app, and hands the app back. It needs no open port: it makes every call itself.
FROM node:24-bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates curl procps lsof \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /factory

# The factory's own packages, then the browsers its testers drive (with the system libraries they need).
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
RUN npx playwright-cli install-browser chromium --with-deps \
 && (npx playwright-cli install-browser chrome --with-deps || echo "Google Chrome not installed; chromium will be used")

# The starter app every build begins from.
COPY template/package.json template/package-lock.json template/
RUN cd template && npm ci --no-audit --no-fund

# The coding agent: OpenAI Codex, signed in with OPENAI_API_KEY at run time.
RUN npm install -g @openai/codex@0.163.0

COPY . .
# Codex's own sandbox does not start on most Linux hosts; the container is the boundary here.
ENV SOFTFAC_CODEX_SANDBOX=off
CMD ["bash", "deploy/start.sh"]
