FROM node:26-alpine AS build

WORKDIR /app

COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
RUN npm ci --workspace apps/api --include-workspace-root

COPY apps/api ./apps/api
RUN npm run prisma:generate \
    && npm run build --workspace apps/api

FROM node:26-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api ./apps/api

EXPOSE 8000

CMD ["sh", "-c", "npm run prisma:migrate:deploy && exec npm run start --workspace apps/api"]
