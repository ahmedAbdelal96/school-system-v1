# 🏫 School Management System API

<p align="center">
  <img src="https://nestjs.com/img/logo-small.svg" width="120" alt="NestJS Logo" />
</p>

<p align="center">
  <strong>Comprehensive School Management REST API built with NestJS, TypeScript, and Prisma</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#installation">Installation</a> •
  <a href="#api-documentation">API Docs</a> •
  <a href="#contributing">Contributing</a>
</p>

---

## 📋 Overview

A robust, scalable, and feature-rich **School Management System API** designed to handle all aspects of educational institution operations. Built using modern web technologies including NestJS, TypeScript, Prisma ORM, and PostgreSQL, this system provides a complete backend solution for managing schools, students, teachers, academic processes, and administrative tasks.

## ✨ Key Features

### 🔐 **Authentication & Authorization**

- **JWT-based Authentication** with refresh token support
- **Role-Based Access Control (RBAC)** with granular permissions
- **Multi-school support** with school-specific access control
- **Secure password management** with bcrypt hashing
- **Account lockout protection** against brute force attacks

### 🏢 **School Management**

- **Multi-school architecture** supporting multiple institutions
- **School profile management** (logo, website, contact details)
- **School-specific configurations** and settings
- **Academic year management** with flexible date ranges
- **School status tracking** (active, inactive, archived)

### 👥 **User Management**

- **Multi-role user system** (Super Admin, School Admin, Teacher, Student)
- **User profile management** with avatars and personal details
- **Permission-based access control** for different system areas
- **User activity logging** and audit trails
- **Bulk user operations** for efficient management

### 📁 **Archive System**

- **Data archiving capabilities** for historical records
- **Archive schema management** for long-term data storage
- **Automated archiving processes** with configurable policies
- **Archive data retrieval** and reporting
- **Data retention compliance** features

### 📎 **File Upload System**

- **Multi-format file support** (images, documents, media)
- **Image processing and optimization** (thumbnails, resizing)
- **Secure file storage** with access control
- **File categorization** and organization
- **Upload progress tracking** and validation

### 🗄️ **Database & Architecture**

- **Multi-schema support** for complex data organization
- **Prisma ORM integration** with PostgreSQL
- **Database migrations** with version control
- **Connection pooling** and performance optimization
- **Data seeding** for development and testing

### 📊 **Additional Features**

- **Comprehensive logging system** with Winston
- **API documentation** with Swagger/OpenAPI
- **Input validation** with class-validator
- **Global exception handling** and error management
- **CORS configuration** for cross-origin requests
- **Environment-based configuration** management

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        School Management API                     │
├─────────────────────────────────────────────────────────────────┤
│  🌐 REST API Layer (Controllers, DTOs, Guards, Interceptors)   │
├─────────────────────────────────────────────────────────────────┤
│  🔧 Business Logic Layer (Services, Use Cases)                  │
├─────────────────────────────────────────────────────────────────┤
│  💾 Data Access Layer (Prisma ORM, Repositories)               │
├─────────────────────────────────────────────────────────────────┤
│  🗄️  Database Layer (PostgreSQL with Multi-Schema)             │
└─────────────────────────────────────────────────────────────────┘
```

### Technology Stack

- **Framework**: NestJS with TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT with Passport.js
- **Validation**: class-validator & class-transformer
- **Documentation**: Swagger/OpenAPI
- **File Upload**: Multer with Sharp (image processing)
- **Logging**: Winston with daily rotation
- **Testing**: Jest with Supertest

## 🚀 Quick Start

### Prerequisites

- **Node.js** (v16 or higher)
- **PostgreSQL** database
- **Git** for version control

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/AhmedAbdelal57/nestjs-school-api-v1.git
   cd nestjs-school-api-v1
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Environment Setup**

   ```bash
   cp .env.example .env
   # Edit .env file with your database credentials and configurations
   ```

4. **Database Setup**

   ```bash
   # Run Prisma migrations
   npx prisma migrate dev

   # Seed the database (optional)
   npx prisma db seed
   ```

5. **Start the application**

   ```bash
   # Development mode
   npm run start:dev

   # Production mode
   npm run start:prod
   ```

## 📚 API Documentation

Once the server is running, visit:

- **Swagger UI**: `http://localhost:3000/api` - Interactive API documentation
- **ReDoc**: `http://localhost:3000/api-docs` - Alternative documentation view

## 🔗 API Endpoints Overview

### Authentication Endpoints

- `POST /auth/login` - User login
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - User logout

### School Management

- `GET /schools` - List schools
- `POST /schools` - Create new school
- `PUT /schools/:id` - Update school
- `DELETE /schools/:id` - Delete school

### User Management

- `GET /users` - List users
- `POST /users` - Create user
- `PUT /users/:id` - Update user
- `DELETE /users/:id` - Delete user

### Academic Years

- `GET /academic-years` - List academic years
- `POST /academic-years` - Create academic year
- `PUT /academic-years/:id` - Update academic year

### File Upload

- `POST /uploads` - Upload files
- `GET /uploads` - List uploaded files

## 🛠️ Development

### Available Scripts

```bash
# Development
npm run start          # Start in development mode
npm run start:dev      # Start with hot reload
npm run start:debug    # Start in debug mode
npm run start:prod     # Start in production mode

# Testing
npm run test           # Run unit tests
npm run test:e2e       # Run e2e tests
npm run test:cov       # Generate test coverage

# Database
npm run db:generate    # Generate Prisma client
npm run db:migrate     # Run database migrations
npm run db:seed        # Seed database with sample data
npm run db:studio      # Open Prisma Studio

# Code Quality
npm run lint           # Run ESLint
npm run format         # Format code with Prettier
npm run type-check     # Run TypeScript compiler check
```

### Project Structure

```
src/
├── auth/                 # Authentication module
├── schools/              # School management module
├── users/                # User management module
├── academic-years/       # Academic years module
├── permissions/          # Permissions module
├── roles/                # Roles module
├── uploads/              # File upload module
├── archive/              # Archive system module
├── common/               # Shared utilities
├── config/               # Configuration files
├── database/             # Database setup
└── logger/               # Logging system
```

## 📖 Documentation

- **[Complete Git & GitHub Guide](docs/14-GIT_GITHUB_GUIDE.md)** - Version control operations
- **[API Documentation](docs/07-SWAGGER_SETUP.md)** - API endpoint documentation
- **[Authentication Guide](docs/05-AUTH_MODULE_GUIDE.md)** - Authentication system details
- **[Database Guide](docs/03-MULTI_SCHEMA_GUIDE.md)** - Multi-schema database setup
- **[Upload System Guide](docs/12-UPLOAD_SYSTEM.md)** - File upload implementation

## 🌍 Environment Variables

Create a `.env` file in the root directory:

```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/school_db"

# JWT
JWT_SECRET="your-super-secret-jwt-key"
JWT_REFRESH_SECRET="your-refresh-secret-key"

# Application
PORT=3000
NODE_ENV="development"

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_DESTINATION="./uploads"

# Redis (optional)
REDIS_HOST="localhost"
REDIS_PORT=6379
```

## 🚀 Deployment

### Using Docker (Recommended)

The easiest way to deploy your application is using Docker Compose, which includes PostgreSQL, Redis, and your application in a single command.

#### Quick Start with Docker

```bash
# Start all services (database, cache, app)
npm run docker:up

# Or use docker-compose directly
docker-compose up -d

# View logs
npm run docker:logs

# Access application shell
npm run docker:shell
```

#### Database Operations with Docker

```bash
# Run Prisma migrations
npm run docker:db:migrate

# Seed the database
npm run docker:db:seed

# Open Prisma Studio
npm run docker:db:studio
```

#### Docker Services

Your application includes these services:

- **PostgreSQL Database** (port 5432)
- **Redis Cache** (port 6379)
- **NestJS API** (port 3000)
- **PgAdmin** (port 5050) - Database management interface

**Access URLs:**

- API: http://localhost:3000
- API Documentation: http://localhost:3000/api
- PgAdmin: http://localhost:5050 (admin@school.com / admin)

#### Stop Docker Services

```bash
# Stop all services
npm run docker:down

# Stop and remove volumes (⚠️ destroys data)
docker-compose down -v
```

📖 **Complete Docker Guide**: See [docs/15-DOCKER_SETUP_GUIDE.md](docs/15-DOCKER_SETUP_GUIDE.md) for detailed Docker documentation.

### Traditional Deployment (Without Docker)

#### Production Deployment

```bash
# Build the application
npm run build

# Start in production mode
npm run start:prod
```

#### Manual Docker Deployment

```bash
# Build Docker image
docker build -t school-api .

# Run container
docker run -p 3000:3000 school-api
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Development Workflow

- Use feature branches for new development
- Write tests for new features
- Follow the existing code style and conventions
- Update documentation for new features
- Ensure all tests pass before submitting PR

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built with [NestJS](https://nestjs.com/) - Progressive Node.js framework
- Database ORM powered by [Prisma](https://prisma.io/)
- API documentation by [Swagger](https://swagger.io/)
- File processing with [Sharp](https://sharp.pixelplumbing.com/)

## 📞 Support

For support and questions:

- 📧 **Email**: support@schoolapi.com
- 💬 **Issues**: [GitHub Issues](https://github.com/AhmedAbdelal57/nestjs-school-api-v1/issues)
- 📖 **Documentation**: [Project Wiki](https://github.com/AhmedAbdelal57/nestjs-school-api-v1/wiki)

---

<p align="center">
  <strong>⭐ Star this repository if you find it helpful!</strong>
</p>

<p align="center">
  <a href="https://github.com/AhmedAbdelal57/nestjs-school-api-v1">
    <img src="https://img.shields.io/github/stars/AhmedAbdelal57/nestjs-school-api-v1?style=social" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/AhmedAbdelal57/nestjs-school-api-v1">
    <img src="https://img.shields.io/github/forks/AhmedAbdelal57/nestjs-school-api-v1?style=social" alt="GitHub Forks" />
  </a>
</p>
