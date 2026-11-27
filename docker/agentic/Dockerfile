# TIP reference environment for the Agentic and Agentic+ modes.
# The agent starts in an empty /app directory with no user configuration.
FROM node:24.10.0-slim

ARG CLAUDE_CODE_VERSION
RUN test -n "$CLAUDE_CODE_VERSION" \
 && apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates git python3 \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" \
 && npm cache clean --force

COPY entrypoint.sh /usr/local/bin/tip-entrypoint
RUN chmod 755 /usr/local/bin/tip-entrypoint

WORKDIR /app
ENTRYPOINT ["tip-entrypoint"]
