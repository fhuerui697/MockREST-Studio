FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
COPY --chown=node:node package.json local.mjs schema.sql ./
COPY --chown=node:node src/ ./src/
COPY --chown=node:node public/ ./public/
RUN mkdir -p /app/.local && chown node:node /app/.local && chmod 700 /app/.local
USER node
EXPOSE 8787
CMD ["node", "local.mjs"]
