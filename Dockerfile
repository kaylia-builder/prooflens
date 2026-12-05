FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY src ./src
COPY client ./client
COPY scripts ./scripts
COPY public ./public
COPY lucid-server.mjs ./
RUN npm run build && npm prune --omit=dev && mkdir -p /data && chown -R node:node /data
USER node
ENV LUCID_HOST=0.0.0.0 LUCID_PORT=4174 PROOFLENS_DATA_DIR=/data
EXPOSE 4174
VOLUME ["/data"]
CMD ["node", "lucid-server.mjs"]
