FROM node:26-bookworm-slim AS deps
WORKDIR /app
ENV CI=true
RUN npm install -g corepack && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:26-bookworm-slim AS build
WORKDIR /app
ENV CI=true
RUN npm install -g corepack && corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV CI=true
RUN npm install -g corepack && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile
COPY --from=build /app/build ./build
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/drizzle ./drizzle
EXPOSE 3000
CMD ["node", "build"]
