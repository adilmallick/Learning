# Production-Grade Task Management Platform (Backend)

Welcome to the backend of the Task Management Platform. This repository serves as an enterprise-grade reference model designed to teach and demonstrate modern **NestJS, Docker, Kubernetes, microservices, observability, CI/CD, and software engineering best practices** (Clean Architecture, SOLID, Twelve-Factor App methodologies).

Rather than focusing on building an endless list of features, the system showcases **technical excellence, high resilience, strict security, and comprehensive observability** as would be expected from a staff-level backend engineering team.

---

## 🏗️ Architectural Foundations

### 1. Clean Architecture & SOLID Principles
The system isolates concerns across clear boundaries to decouple business rules from external libraries or frameworks:
*   **Thin Controllers**: Validate inbound schemas using `class-validator` and shape outbound envelopes using global interceptors. They contain **zero** business logic.
*   **Service Layer**: Encapsulates domain use cases and orchestrates operations between repositories, cache managers, and system events.
*   **Repository Pattern (Hexagonal Ports/Adapters)**: Business logic interacts with database adapters strictly via TypeScript abstract interfaces (`IUsersRepository`). The database execution details are housed in [prisma-users.repository.ts](src/modules/users/repositories/prisma-users.repository.ts). If we decide to swap Prisma with another ORM (e.g., TypeORM) or database in a future phase, we will only need to replace the repository implementation class, leaving our services untouched.

### 2. Microservice-Ready Domain Isolation
The codebase is structured using a **feature-based** modular format. Every feature block (e.g., `auth`, `users`) contains its own controllers, services, repositories, DTOs, and test suites. This modular alignment guarantees that any feature can be extracted into its own standalone microservice later with minimal friction.

### 3. Observable Request Tracing
Standard backends often struggle to correlate logs across deep asynchronous call stacks, forcing developers to thread a `requestId` parameter through every internal function signature. 
*   Our system implements a custom [RequestContext](src/common/context/request-context.ts) built around Node.js's native `AsyncLocalStorage`.
*   An incoming request is intercepted by the [RequestIdMiddleware](src/common/middleware/request-id.middleware.ts), which generates a unique tracking UUID (`x-request-id`).
*   Our custom [WinstonLogger](src/infrastructure/logging/winston.logger.ts) extracts the active `requestId` dynamically from context storage. Whether logs are emitted from the controller, service, or repository, they automatically print containing the target `requestId` context without manual parameter threading.

### 4. Twelve-Factor Configuration & Runtime Validation
Configuration is managed using namespaced settings parsed dynamically from environments. 
*   At startup, the [validate](src/config/env.validation.ts) validator parses and validates environmental properties using `class-validator`. 
*   If a parameter (e.g., `DATABASE_URL` or `JWT_SECRET`) is missing or malformed, the platform immediately prints precise schema validation errors and aborts compilation, guaranteeing fail-fast operations.

---

## 🔒 Security Architecture

### 1. Secure Session & Token Management
*   **Access Token**: Short-lived (e.g., `15m`) standard JWT returned in responses, transmitted by clients inside `Authorization: Bearer <token>` headers.
*   **Refresh Token**: Long-lived (e.g., `7d`) JWT returned to clients strictly inside secure, `HttpOnly`, `SameSite=Strict`, and TLS-enforced cookies. This shields active session tokens from Cross-Site Scripting (XSS) and Cross-Site Request Forgery (CSRF) extraction vectors.
*   **Refresh Token Rotation (RTR)**: Every token renewal request invalidates the active refresh token in Redis and issues a brand-new token pair. If a token is stolen and replayed by an attacker, the mismatch between the replayed token and the newly rotated token in Redis will trigger an immediate session revocation for that user to prevent compromise.

### 2. Role-Based Access Control (RBAC)
- Fine-grained access permissions are enforced through a custom `@Roles(...)` metadata decorator and a global `RolesGuard` working on top of our decoded JWT payload.

---

## 📁 Folder Structure (Phase 1)

```text
src/
├── app.module.ts              # System assembly, configuration loading & middlewares
├── main.ts                    # Application bootstrap, CORS, cookie parsers & pipes
├── common/
│   ├── context/
│   │   └── request-context.ts # AsyncLocalStorage execution storage
│   ├── filters/
│   │   └── http-exception.filter.ts # Global HttpException standardizer
│   ├── interceptors/
│   │   └── logging.interceptor.ts   # Inbound request logs & performance wrap
│   └── middleware/
│       └── request-id.middleware.ts # UUID injection on request paths
├── config/
│   ├── app.config.ts          # Strongly typed namespaced configurations
│   └── env.validation.ts      # Fail-fast class-validator boot validation
├── database/
│   ├── prisma.service.ts      # Connection manager extending PrismaClient
│   └── prisma.module.ts       # Global DB provider
├── infrastructure/
│   ├── logging/
│   │   └── winston.logger.ts  # Structured JSON console logger
│   └── redis/
│       ├── redis.module.ts    # Cache provider
│       └── redis.service.ts   # Resilient wrapper around ioredis
└── modules/
    ├── auth/                  # Authentication Module (RTR, Login, Register)
    └── users/                 # Users Domain Module
```

---

## 🚀 Project Setup Guide

Choose one of the three setup tracks below to run the Task Management Platform.

### 📋 Prerequisites
Ensure you have the following installed based on your chosen track:
- **Track 1 (Local)**: Node.js `v24.x`+, npm `v11.x`+, active instances of PostgreSQL, Redis, and RabbitMQ.
- **Track 2 (Docker Compose)**: Docker Desktop, Docker Compose.
- **Track 3 (Kubernetes)**: Docker, Minikube, `kubectl` CLI.

---

### 💻 Track 1: Local Development (Bare Metal)

#### 1. Setup Environment Configuration
Copy the template environment file:
```bash
cp .env.example .env
```
Ensure your database, Redis, and RabbitMQ credentials in `.env` match your local instances.

#### 2. Install Dependencies & Generate DB Clients
```bash
npm install
npx prisma generate
```

#### 3. Run Database Migrations & Seed
Apply migrations to create database schemas and populate the database with realistic dummy data:
```bash
npx prisma migrate dev --name init
npx prisma db seed
```

#### 4. Run the Application
```bash
# Watch mode (Recommended for development)
npm run start:dev

# Standard run
npm run start

# Production build and run
npm run build
npm run start:prod
```

---

### 🐳 Track 2: Containerized Development (Docker Compose)

#### 1. Setup Environment Configuration
Copy the template environment file:
```bash
cp .env.example .env
```

#### 2. Spin Up Infrastructure Containers
Start PostgreSQL (port `5433`), Redis (port `6379`), and RabbitMQ (ports `5672`/`15672`) in the background:
```bash
docker compose up -d
```

#### 3. Run Migrations & Seed the Database
Ensure your local environment can execute Prisma CLI to migrate the containerized PostgreSQL DB:
```bash
npx prisma migrate dev --name init
npx prisma db seed
```

#### 4. Run Application Locally
Start the application in watch mode:
```bash
npm run start:dev
```

---

### ☸️ Track 3: Kubernetes Local Deployment (Minikube)

We provide Kubernetes manifests to run the application, Postgres, Redis, and RabbitMQ inside a local Kubernetes cluster.

#### 1. Configure the Terminal to Minikube Daemon
Instruct your terminal's Docker client to build images inside Minikube's Docker daemon:
```bash
eval $(minikube -p minikube docker-env)
```

#### 2. Build the Application Docker Image
Build the production multi-stage Docker container locally:
```bash
docker build -t task-platform:latest .
```

#### 3. Enable the Ingress Controller Addon
Allow Minikube to route external domain traffic into your services:
```bash
minikube addons enable ingress
```

#### 4. Apply Kubernetes Manifests
Deploys ConfigMaps, Secrets, Services, Postgres (StatefulSet), Redis (Deployment), RabbitMQ (Deployment), and the NestJS application (including database auto-migrations and seeding):
```bash
kubectl apply -f k8s/
```

#### 5. Expose Domain via Hosts Configuration
Get your Minikube cluster IP address:
```bash
minikube ip
```
Map the hostname in your host machine's `/etc/hosts` file (requires administrative privileges):
```text
<MINIKUBE_IP> task-platform.local
```

#### 6. Verify and Access
Check that all pods are running successfully (including the migration initContainer):
```bash
kubectl get pods -w
```
Once all pods display `Running`, access the endpoints:
*   **Swagger API Docs**: [http://task-platform.local/api/docs](http://task-platform.local/api/docs)
*   **RabbitMQ Dashboard**: Port-forward using `kubectl port-forward svc/rabbitmq-service 15672:15672` and open [http://localhost:15672](http://localhost:15672) (User/Password: `guest`/`guest`).

---

## 🧪 Testing Strategy

The system enforces thorough unit and integration testing pipelines to verify validation, error formatting, and business workflows without relying on external integrations.

We mock outbound databases (Prisma) and session layers (Redis) inside Jest environments to speed up test execution and maintain determinism.

Expose and run test commands:

```bash
# Run all unit tests
npm run test

# Run test suites with code coverage reports
npm run test:cov
```

### 📊 Coverage Performance (Phase 1 Core Services)
*   **`UsersService`** Line Coverage: `83.33%`
*   **`AuthService`** Line Coverage: `91.37%`
*   **`UserEntity`** Line Coverage: `100.00%`

---

## 📝 API Integration Standards

All endpoints strictly follow structured JSON response formats.

### Inbound Request Validation
All endpoints enforce input validation. If an unexpected property is supplied, or fields fail to match decorators (e.g. invalid email structures or short passwords), the server returns a `400 Bad Request` and lists precise constraint validation strings inside the `errors` array.

### Success Envelope
All controller output is wrapped in a standard successful format:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbG...",
    "user": {
      "id": "893c52e8...",
      "email": "test@example.com",
      "role": "MEMBER",
      "createdAt": "2026-06-01...",
      "updatedAt": "2026-06-01..."
    }
  }
}
```

### Error Envelope
Any server error or client bad request formats response objects cleanly:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    "[email]: Please provide a valid email address",
    "[password]: Password must be at least 6 characters long"
  ]
}
```
