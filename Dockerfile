FROM node:22-slim

WORKDIR /app

# Copy root, shared, client, and server manifests
COPY package.json ./
COPY shared ./shared
COPY client/package*.json ./client/
COPY server/package*.json ./server/

# Install dependencies for client and server
RUN npm --prefix client install --no-audit --no-fund && \
    npm --prefix server install --no-audit --no-fund

# Copy full source and build both client and server
COPY client ./client
COPY server ./server
RUN npm --prefix client run build && \
    npm --prefix server run build

ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

# Persist SQLite DB in /app/server/data (mount volume here if supported)
VOLUME ["/app/server/data"]

CMD ["npm", "--prefix", "server", "run", "start"]
