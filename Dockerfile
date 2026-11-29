# ==============================================================================
# Production Dockerfile for Web Audit & Uptime Monitor Bot
# ==============================================================================
FROM node:20-alpine AS runner

# Install native build tools required for better-sqlite3 on Alpine Linux
RUN apk add --no-cache python3 make g++ curl dumb-init

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000

# Copy dependency manifests
COPY package.json package-lock.json ./

# Install only production dependencies (clean and deterministic)
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source code
COPY src/ ./src/

# Create data directory for SQLite persistence and set permissions for node user
RUN mkdir -p /app/data && chown -R node:node /app

# Switch to unprivileged user for security
USER node

# Expose lightweight stats API port
EXPOSE 3000

# Health check against stats API
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/stats || exit 1

# Persistent SQLite database volume
VOLUME ["/app/data"]

# Use dumb-init to properly forward SIGTERM / SIGINT for graceful shutdown
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "src/index.js"]
