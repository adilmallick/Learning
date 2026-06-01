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

## 🚀 Getting Started

### 📋 Prerequisites
*   **Node.js**: `v24.x` or later (Tested with `v24.14.1`)
*   **npm**: `v11.x` or later (Tested with `11.11.0`)
*   **PostgreSQL**: An active instance or Docker container
*   **Redis**: An active instance or Docker container

### 1. Setup Environments
Copy the template configuration file and populate your parameters:
```bash
cp .env.example .env
```

Review your `.env` settings:
*   `DATABASE_URL`: Connection string pointing to your PostgreSQL instance.
*   `REDIS_HOST` / `REDIS_PORT`: Coordinates of your Redis instance.
*   `JWT_SECRET` / `JWT_REFRESH_SECRET`: Secure encryption keys.

### 2. Install Dependencies
```bash
npm install
```

### 3. Generate Database Client (Prisma)
Compile the domain schema files into local type bindings using Prisma v6:
```bash
npx prisma generate
```

*(Optional: In Phase 2, we will leverage active Docker configurations. If you have an active PostgreSQL running, apply standard database migrations using `npx prisma migrate dev`.)*

### 4. Build the Project
Verify that the codebase compiles under strict TypeScript guidelines:
```bash
npm run build
```

### 5. Running the Application
```bash
# Development (Standard compilation)
npm run start

# Watch Mode (Automatic hot reloading)
npm run start:dev

# Production (Runs built JS files from /dist)
npm run start:prod
```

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
