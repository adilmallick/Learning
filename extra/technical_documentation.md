# Task Management Platform — Detailed Technical Documentation

Welcome to the **Task Management Platform** technical documentation. This document provides a deep, comprehensive overview of the architectural design, database schemas, security structures, asynchronous communication messaging layers, observability patterns, caching mechanisms, and testing strategies built into the project.

---

## 🎯 1. Executive Summary & Design Goals
The Task Management Platform is an enterprise-grade backend model designed with a strong focus on technical excellence, resilience, strict security, and comprehensive observability. It serves as a reference model for modern backend systems, implementing:
1. **Clean Architecture & Domain Isolation**: Clean separation between business logic, controllers, and transport layers.
2. **Observability-First Engineering**: Automated distributed tracing, structured logging, and context-propagated request tracing.
3. **Resilient Communication & Topology**: Multi-stage RabbitMQ messaging with backoff, retries, and Dead Letter Queueing.
4. **Ultra-Secure Session Management**: Refresh Token Rotation (RTR) using secure `HttpOnly` cookie stores, mitigating XSS and CSRF.

---

## 🏗️ 2. Architectural Design Patterns

### 2.1. Clean Architecture (Hexagonal / Ports-and-Adapters)
To ensure the business logic is independent of databases, web frameworks, and external services, the system follows Clean Architecture principles:

```mermaid
graph TD
    Client -->|HTTP / JSON| Controller[Controllers / Routers]
    Controller -->|DTO Validation| Service[Services / Use Cases]
    Service -->|Abstract Interfaces / Ports| RepositoryInterface[Repository Interfaces]
    RepositoryInterface -->|Concrete Implementation / Adapters| PrismaRepository[Prisma DB / Redis / RabbitMQ Adapters]
    PrismaRepository -->|ORM queries| DB[(PostgreSQL Database)]
```

*   **Thin Controllers**: Zero business logic. Their responsibility is strictly parsing inbound schemas (`class-validator`), performing DTO validation, making calls to the service layer, and returning standardized JSON envelopes.
*   **Service Layer**: Represents the application's core logic. Houses domain rules, handles event publishing to RabbitMQ, and coordinates data storage via abstract repository ports.
*   **Hexagonal Ports/Adapters (Repository Pattern)**: Services interact with storage interfaces strictly using TypeScript abstract classes (e.g., `IUsersRepository`, `ITasksRepository`). The actual DB query calls are housed in the repository implementations (e.g., [prisma-users.repository.ts](file:///Users/adil/Desktop/Humm%20Learning/src/modules/users/repositories/prisma-users.repository.ts)). Swapping the DB engine or ORM is as simple as creating a new implementation class.

### 2.2. Feature-Based Modular Architecture
Rather than organizing the folder structure by technical layers (e.g., putting all controllers in one directory, services in another), files are isolated into **feature-based domain modules**:
*   `src/modules/auth/`
*   `src/modules/users/`
*   `src/modules/projects/`
*   `src/modules/tasks/`
*   `src/modules/comments/`

Each directory contains its own controllers, services, repositories, schemas/DTOs, and Jest tests. This ensures that any module can easily be decoupled and promoted to a standalone microservice with minimal disruption.

---

## 💾 3. Database Architecture & Schema

The platform leverages **PostgreSQL** as the source-of-truth database, managed via the **Prisma ORM**.

### 3.1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    User ||--o{ Project : owns
    User ||--o{ Task : assigned_to
    User ||--o{ Comment : authors
    Project ||--o{ Task : contains
    Task ||--o{ Comment : contains

    User {
        uuid id PK
        string email UK
        string password
        enum role "ADMIN | MANAGER | MEMBER"
        datetime created_at
        datetime updated_at
    }

    Project {
        uuid id PK
        string name
        string description
        uuid owner_id FK
        datetime created_at
        datetime updated_at
    }

    Task {
        uuid id PK
        string title
        string description
        string status "TODO | IN_PROGRESS | DONE | OPEN"
        uuid project_id FK
        uuid assignee_id FK
        datetime created_at
        datetime updated_at
    }

    Comment {
        uuid id PK
        string content
        uuid task_id FK
        uuid author_id FK
        datetime created_at
        datetime updated_at
    }
```

### 3.2. Indexing Strategy & Foreign Keys
Database performance is optimized via strategic index generation inside the [schema.prisma](file:///Users/adil/Desktop/Humm%20Learning/prisma/schema.prisma) model:
*   `@@index([email])` on the `users` table for lightning-fast logins and credentials checks.
*   `@@index([ownerId])` on the `projects` table.
*   `@@index([projectId])` and `@@index([assigneeId])` on the `tasks` table to accelerate foreign key joins and filters.
*   `@@index([taskId])` and `@@index([authorId])` on the `comments` table.
*   `onDelete: Cascade` rules bind comments and tasks to projects, preventing orphan records when deleting projects or tasks.

---

## 🔒 4. Security & Authentication Architecture

### 4.1. Double-Token Session Flow
Standard session tracking is vulnerable to CSRF (cookies) or XSS (local storage). The platform implements a **double-token system** to get the best of both worlds:

1.  **Access Token (JWT)**:
    *   Short lifetime (e.g., `15m`).
    *   Returned directly in the JSON response payload.
    *   Sent in the client header: `Authorization: Bearer <AccessToken>`.
2.  **Refresh Token (JWT)**:
    *   Long lifetime (e.g., `7d`).
    *   Returned strictly inside an `HttpOnly`, `Secure`, `SameSite=Strict` cookie header.
    *   Guards session keys from malicious XSS script extraction.

### 4.2. Refresh Token Rotation (RTR)
To prevent stolen refresh tokens from hijacking a session indefinitely:
*   When a client requests `/auth/refresh`, the server extracts the cookie and checks its state in **Redis**.
*   The server revokes the old refresh token, generates a completely **new access/refresh token pair**, and overwrites the active cookie.
*   If a malicious actor steals a refresh token and tries to replay it, Redis flags that the token has already been rotated. This triggers an immediate global session revocation for that user, forcing a full re-login across all active client instances.

### 4.3. Role-Based Access Control (RBAC)
Role-based route authorization is implemented via clean metadata decorators and global guards:
*   **Decorator**: Custom `@Roles(...)` metadata decorator.
*   **Guard**: Global `RolesGuard` working in tandem with the decoded `JwtAuthGuard` payload.
*   **Example Usage**:
    ```typescript
    @Post()
    @Roles(UserRole.ADMIN, UserRole.MANAGER)
    async create(@Body() dto: CreateProjectDto) { ... }
    ```

---

## 📊 5. Observability & Distributed Request Tracing

Standard server logs are difficult to trace chronologically across highly concurrent call stacks. The platform uses a custom context tracing pipeline:

```mermaid
sequenceDiagram
    autonumber
    Client ->> RequestIdMiddleware: Send HTTP Request
    RequestIdMiddleware ->> RequestIdMiddleware: Generate unique `x-request-id` (UUID)
    RequestIdMiddleware ->> RequestContext: Bind request-id inside Node's AsyncLocalStorage
    RequestContext ->> LoggingInterceptor: Intercept call, log inbound route info
    LoggingInterceptor ->> ModuleController: Dispatch call to controller
    ModuleService ->> WinstonLogger: Log domain event / DB query
    WinstonLogger -->> WinstonLogger: Automatically extract `x-request-id` from AsyncLocalStorage
    WinstonLogger ->> LogFile: Write structured JSON log with trace ID
    LoggingInterceptor -->> Client: Return HTTP Response with `x-request-id` header
```

### 5.1. RequestContext & Node.js `AsyncLocalStorage`
*   An incoming request is intercepted by the global [RequestIdMiddleware](file:///Users/adil/Desktop/Humm%20Learning/src/common/middleware/request-id.middleware.ts), which extracts or generates a unique trace UUID (`x-request-id`).
*   This UUID is stored in `RequestContext` via `AsyncLocalStorage`.
*   Our custom [WinstonLogger](file:///Users/adil/Desktop/Humm%20Learning/src/infrastructure/logging/winston.logger.ts) queries the active storage context. If a trace ID is present, it automatically prints the ID inside every console log statement without forcing developers to thread the `requestId` parameter manually through their business functions.

---

## ⚡ 6. Performance & Caching Topology

### 6.1. Redis Caching Middleware
To prevent database query bottlenecking, static reads and list endpoints are optimized using a custom `HttpCacheInterceptor`:
*   Applied to target controllers (e.g., listing projects or viewing tasks):
    ```typescript
    @Get(':id')
    @UseInterceptors(HttpCacheInterceptor)
    async findById(@Param('id') id: string) { ... }
    ```
*   Reads are fetched from **Redis** caches first.
*   **Cache Invalidation**: State-mutating routes (e.g., `PUT`, `DELETE`, `POST`) automatically invalidate corresponding cache prefixes to maintain immediate consistency.

### 6.2. System Rate Limiting (Throttler)
To guard services against Denial of Service (DoS) and brute force vectors, the application registers global rate-limiting guards:
*   Enforces an default threshold of **100 requests per 60 seconds** per IP block.
*   Requests exceeding the threshold receive an immediate `429 Too Many Requests` response.

---

## 📨 7. Asynchronous Messaging Architecture (RabbitMQ)

To enable event-driven operations, the platform integrates **RabbitMQ** with a robust fallback topology:

```mermaid
graph TD
    Service[Service / Action] -->|Publish Event| TopicExchange[task_platform_events Exchange]
    TopicExchange -->|Routing Key Match| MainQueue[task_platform_queue]
    MainQueue -->|Consumer processing success| ACK[Message Acknowledged]
    MainQueue -->|Consumer processing failure| NACK[Message Negative Acknowledged]
    NACK -->|Dead-Letter to| RetryQueue[task_platform_retry_queue]
    RetryQueue -->|Wait 5s TTL expire| MainQueue
    RetryQueue -->|Retry Count >= 3| DLQ[task_platform_dlq_queue]
```

### 7.1. Queue & Exchange Topologies
*   **Exchange**: `task_platform_events` (Topic Exchange). Durable, supporting highly flexible routing bindings.
*   **Main Queue**: `task_platform_queue`. Durable, bound to the exchange with wildcard `#` to capture all system-wide events.
*   **Retry Queue**: `task_platform_retry_queue`. Processes consumer errors with a dead-letter routing key redirecting back to the main queue and a **5000ms TTL** backoff timer.
*   **Dead Letter Queue (DLQ)**: `task_platform_dlq_queue`. Durable storage that captures and archives poisoned payloads or events that failed 3 consecutive retry attempts for manual developer inspection.

---

## 📁 8. Directory & Folder Layout

The project structure keeps configuration, modules, infrastructure, and middlewares cleanly separated:

```text
/
├── prisma/
│   ├── schema.prisma          # Database models, relations & index configurations
│   └── seed.ts                # Large-scale, pre-hashed dummy data seeding engine
├── src/
│   ├── app.module.ts          # Core application module, env loading & routes orchestration
│   ├── main.ts                # Application boots, validation pipes, global filters & cookie setup
│   ├── common/
│   │   ├── context/           # RequestContext & AsyncLocalStorage storage
│   │   ├── filters/           # Global standardized exception filters (HTTP & RPC errors)
│   │   ├── interceptors/      # Cache managers & Winston logging interceptor
│   │   └── middleware/        # Request tracking ID middleware
│   ├── config/
│   │   ├── app.config.ts      # Namespaced, strongly typed config blocks
│   │   └── env.validation.ts  # Startup environment validations via class-validator
│   ├── database/
│   │   └── prisma.service.ts  # Database connection client
│   ├── infrastructure/
│   │   ├── logging/           # Winston JSON logger module
│   │   ├── messaging/         # RabbitMQ connection and topologies manager
│   │   └── redis/             # Redis client and caching wrappers
│   └── modules/
│       ├── auth/              # Registration, RTR logins & JWT access validations
│       ├── comments/          # Threaded task comment features
│       ├── projects/          # Core projects management
│       ├── tasks/             # Task workflow management
│       └── users/             # User profiles management
```

---

## 🧪 9. Testing Strategy

The platform maintains highly strict testing guidelines to guarantee service resilience:
1.  **Unit Tests**: Mock external boundaries (e.g. Prisma queries, Redis sessions) using Jest mocks to ensure test speed.
2.  **DTO Validation Verification**: Ensures invalid request fields return clean and verbose HTTP `400` validation error matrices.
3.  **Authentication & Guard Verifications**: Tests route access controls to ensure unauthorized requests fail fast.

To run all unit tests:
```bash
npm run test
```

To view test coverage summaries:
```bash
npm run test:cov
```
