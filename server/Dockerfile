FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
COPY shared/package*.json ./shared/
COPY server/package*.json ./server/
RUN npm ci --workspace=shared --workspace=server
COPY shared ./shared
COPY server ./server
RUN npm --workspace=shared run build && npm --workspace=server run build
EXPOSE 4000
CMD ["node", "server/dist/server.js"]
