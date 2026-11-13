# Production stage (updated to use port 8000)
FROM node:18-alpine AS production

WORKDIR /app

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

# Copy package files
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production && \
    npm cache clean --force

# Copy built application and assets from builder (builder stage remains same)
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/uploads ./uploads

# Create uploads directory for runtime uploads
RUN mkdir -p uploads/schools/logo && \
    chown -R nestjs:nodejs uploads

# Copy .env.example as .env for container (optional)
COPY .env.example .env

# Set PORT env to 8000 so runtime and healthcheck align
ENV PORT=8000
ENV NODE_ENV=production

# Switch to non-root user
USER nestjs

# Expose 8000
EXPOSE 8000

# Health check (target port 8000)
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8000/health || exit 1

# Start the application
CMD ["npm", "run", "start:prod"]