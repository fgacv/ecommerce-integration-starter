# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app

# Install deps (Yarn Berry + node-modules linker)
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn .yarn
RUN yarn install --frozen-lockfile

# Copy source and build
COPY tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
RUN yarn build
# Generate Prisma client in build stage
RUN yarn prisma generate

# Stage 2: Runtime
FROM node:20-alpine AS runtime
WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# Copy only what's needed
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package.json ./

# Run as non-root
USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "dist/index.js"]
