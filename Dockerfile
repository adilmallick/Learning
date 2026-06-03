# Stage 1: Build stage
FROM node:24-alpine AS builder

WORKDIR /usr/src/app

# Copy dependency definition files
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies (development and production)
RUN npm ci

# Copy source code
COPY . .

# Generate Prisma client and compile the TypeScript code
RUN npx prisma generate
RUN npm run build

# Stage 2: Production runtime stage
FROM node:24-alpine AS runner

WORKDIR /usr/src/app

ENV NODE_ENV=production

# Copy package descriptors and prisma schema
COPY package*.json ./
COPY prisma ./prisma/

# Install production-only dependencies
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled distribution files and generated Prisma Client bindings from builder
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /usr/src/app/node_modules/@prisma/client ./node_modules/@prisma/client

EXPOSE 3000

CMD ["node", "dist/main"]
