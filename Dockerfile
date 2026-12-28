FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY src ./src
COPY public ./public
COPY tools ./tools
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
