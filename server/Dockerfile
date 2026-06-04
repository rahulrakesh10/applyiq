# Base Node image
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies
RUN npm ci

# Copy server code
COPY tsconfig.json ./
COPY src ./src

# Generate Prisma Client and compile TS
RUN npm run prisma:generate
RUN npm run build

# Production image
FROM node:20-alpine AS runner

WORKDIR /app

# Set production env
ENV NODE_ENV=production

# Copy built app and necessary files from builder
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma

# Install production dependencies only to trim image if needed
# (already copied node_modules, but running generate again is clean)

EXPOSE 5000

CMD ["node", "dist/index.js"]
