FROM node:22-slim
WORKDIR /app
COPY package.json ./
COPY client/package.json ./client/
COPY server/package.json ./server/
RUN npm --prefix client install && npm --prefix server install
COPY . .
RUN cd client && node ./node_modules/vite/bin/vite.js build
WORKDIR /app/server
EXPOSE 3001
CMD ["node", "./node_modules/tsx/dist/cli.mjs", "src/index.ts"]
