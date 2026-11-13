# Docker Setup Guide 🐳

## Overview

This guide explains how to run the School Management System using Docker and Docker Compose. The setup includes:

- **NestJS Application** - Your main API server
- **PostgreSQL Database** - Primary database for the application
- **Redis** - Optional caching layer
- **PgAdmin** - Optional database management interface

## 🚀 Quick Start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/install/)

### 1. Start All Services

```bash
# From the project root directory
docker-compose up -d
```

This command will:

- Build the NestJS application image
- Start PostgreSQL database
- Start Redis cache
- Start PgAdmin (optional)
- Start your application

### 2. Check Status

```bash
# Check if all services are running
docker-compose ps

# View logs
docker-compose logs -f app
```

### 3. Access Your Application

- **API**: http://localhost:3000
- **API Documentation**: http://localhost:3000/api
- **PgAdmin**: http://localhost:5050 (admin@school.com / admin)

## 🛠️ Available Commands

### Start Services

```bash
# Start all services in background
docker-compose up -d

# Start with logs visible
docker-compose up

# Start specific service
docker-compose up -d postgres
```

### Stop Services

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (⚠️ destroys data)
docker-compose down -v

# Stop specific service
docker-compose stop app
```

### View Logs

```bash
# View all logs
docker-compose logs

# Follow logs in real-time
docker-compose logs -f

# View specific service logs
docker-compose logs -f app
docker-compose logs -f postgres
```

### Database Operations

```bash
# Access PostgreSQL shell
docker-compose exec postgres psql -U school_user -d school_management

# Run Prisma migrations
docker-compose exec app npx prisma migrate deploy

# Generate Prisma client
docker-compose exec app npx prisma generate

# Seed the database
docker-compose exec app npx prisma db seed
```

## 🔧 Configuration

### Environment Variables

The application uses the following environment variables (configured in `docker-compose.yml`):

```yaml
environment:
  # Database
  DATABASE_URL: postgresql://school_user:school_password@postgres:5432/school_management

  # JWT Secrets (⚠️ CHANGE IN PRODUCTION)
  JWT_SECRET: your-super-secret-jwt-key-change-in-production
  JWT_REFRESH_SECRET: your-refresh-secret-key-change-in-production

  # Application
  PORT: 3000
  NODE_ENV: production

  # Redis
  REDIS_HOST: redis
  REDIS_PORT: 6379
```

### Database Configuration

**Default Credentials:**

- **Host**: postgres (container name)
- **Database**: school_management
- **Username**: school_user
- **Password**: school_password
- **Port**: 5432

**PgAdmin Access:**

- **URL**: http://localhost:5050
- **Email**: admin@school.com
- **Password**: admin

## 🔍 Troubleshooting

### Common Issues

#### 1. Port Conflicts

If port 3000 is already in use:

```bash
# Check what's using the port
netstat -tulpn | grep :3000

# Or use a different port
PORT=3001 docker-compose up -d
```

#### 2. Database Connection Issues

```bash
# Check if database is healthy
docker-compose ps

# View database logs
docker-compose logs postgres

# Test database connection
docker-compose exec postgres pg_isready -U school_user -d school_management
```

#### 3. Application Won't Start

```bash
# Check application logs
docker-compose logs app

# Rebuild the application
docker-compose build --no-cache app
docker-compose up -d app
```

#### 4. Permission Issues

```bash
# Fix file permissions
sudo chown -R $USER:$USER uploads/ logs/
```

### Logs Location

- **Application logs**: `./logs/` (mounted volume)
- **Container logs**: `docker-compose logs [service-name]`

## 🏗️ Development Workflow

### With Docker

```bash
# Start services
docker-compose up -d

# Make code changes
# Changes will be reflected after rebuild

# View application logs
docker-compose logs -f app

# Run tests in container
docker-compose exec app npm run test

# Access application shell
docker-compose exec app sh
```

### Database Development

```bash
# Access Prisma Studio in container
docker-compose exec app npx prisma studio

# Run migrations
docker-compose exec app npx prisma migrate dev

# Reset database (development only)
docker-compose exec app npx prisma migrate reset
```

## 🚀 Production Deployment

### 1. Update Environment Variables

Edit `docker-compose.yml` and update:

- JWT secrets
- Database passwords
- External database URLs (if using external DB)

### 2. Build Production Image

```bash
# Build optimized production image
docker-compose -f docker-compose.prod.yml up -d --build
```

### 3. Use Environment File

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'
services:
  app:
    image: your-registry/school-api:latest
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - JWT_SECRET=${JWT_SECRET}
      # ... other variables
```

### 4. Security Considerations

- Change all default passwords
- Use strong JWT secrets
- Enable SSL/TLS in production
- Use secrets management (Docker secrets, Kubernetes secrets)
- Scan images for vulnerabilities: `docker scan your-image`

## 📊 Monitoring

### Health Checks

All services include health checks:

- **App**: HTTP endpoint `/health`
- **Database**: PostgreSQL readiness
- **Redis**: Redis ping

### Resource Monitoring

```bash
# View resource usage
docker stats

# View container processes
docker-compose top

# Monitor logs
docker-compose logs -f -t
```

## 🧹 Cleanup

### Remove Everything

```bash
# Stop and remove containers, networks
docker-compose down

# Remove volumes (⚠️ DESTROYS DATA)
docker-compose down -v

# Remove images
docker-compose down --rmi all

# Clean up unused Docker resources
docker system prune -a
```

### Reset Database

```bash
# Stop services
docker-compose down

# Remove database volume
docker volume rm school-system_postgres_data

# Restart
docker-compose up -d
```

## 🔗 Useful Links

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Reference](https://docs.docker.com/compose/)
- [PostgreSQL Docker Image](https://hub.docker.com/_/postgres)
- [Redis Docker Image](https://hub.docker.com/_/redis)
- [NestJS Docker Guide](https://docs.nestjs.com/faq/deployment#docker)

---

**Happy Containerizing!** 🚀🐳
