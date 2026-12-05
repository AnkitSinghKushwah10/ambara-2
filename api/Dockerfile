FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir -p /app/uploads && chown node:node /app/uploads
EXPOSE 4000
USER node
CMD ["node", "src/server.js"]
