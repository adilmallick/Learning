# Phase 2 Implementation Plan: Domain Features, Caching & Event-Driven Architecture

This document details the architectural design, folder structure, and implementation steps for Phase 2 of the Task Management Platform.

---

## Architectural Decisions & Patterns

### 1. Complete Domain Modules (Projects, Tasks, Comments)
We will expand the platform's core domain features, keeping controllers thin and business logic fully encapsulated in services:
*   **Projects**: Create, Update, Delete, List.
*   **Tasks**: Create, Update, Delete, Assign, Change Status.
*   **Comments**: Add, Delete, List.
*   **Decoupled Repositories**: Every module will have its own interface and Prisma repository (e.g. `IProjectsRepository` and `PrismaProjectsRepository`) to isolate data-access logic and allow mock injections in testing.
*   **RBAC Integrations**: Secure target routes utilizing `@Roles(...)` metadata combined with `JwtAuthGuard` and `RolesGuard` (e.g., only `ADMIN` or `MANAGER` can delete projects).

### 2. Intelligent Caching & Rate Limiting (Redis)
We will maximize platform performance and security using our active Redis container:
*   **Reusable Cache Interceptor**: A custom `HttpCacheInterceptor` that caches REST `GET` query outputs (e.g. `GET /projects`) using key structures mapping parameters.
*   **Cache Invalidation**: Mutation requests (`POST`, `PUT`, `DELETE`) will automatically invalidate the cache using patterns to prevent stale read anomalies.
*   **Rate Limiting**: Enforce global api rate limits using `@nestjs/throttler` powered by our Redis store to prevent DDoS and credential stuffing.

### 3. Event-Driven Microservices Architecture (RabbitMQ)
To demonstrate modern microservice capability, we will connect a RabbitMQ-based message-queue:
*   **Dynamic Client Registry**: Connect our NestJS service with RabbitMQ using the `@nestjs/microservices` client.
*   **Topic Exchange Pattern**: Use a topic exchange topology (e.g. `task_platform_events`) mapping messages with specific routing keys (e.g. `user.created`, `task.assigned`). This provides superior scalability for microservice consumption.
*   **Resiliency & Dead Letter Queues (DLQ)**:
    *   If a message fails during consumption, we will avoid simple drop-offs.
    *   We will route failing events to a **Retry Queue** with a Time-To-Live (TTL) backoff.
    *   Once the TTL expires, the event is re-injected into the primary consumer queue.
    *   If maximum retry attempts are exhausted, the message is routed to the **Dead Letter Queue (DLQ)** for manual inspection, preserving data integrity.

---

## Proposed Folder Structure (Phase 2 Additions)

```text
src/
├── common/
│   ├── interceptors/
│   │   └── cache.interceptor.ts
│   └── guards/
│       └── rate-limiter.guard.ts
├── infrastructure/
│   └── messaging/
│       ├── rabbitmq.module.ts
│       ├── rabbitmq.service.ts
│       └── events/
│           ├── user-created.event.ts
│           ├── project-created.event.ts
│           ├── task-created.event.ts
│           ├── task-assigned.event.ts
│           └── task-completed.event.ts
└── modules/
    ├── projects/
    │   ├── projects.module.ts
    │   ├── controllers/
    │   │   └── projects.controller.ts
    │   ├── dto/
    │   │   ├── create-project.dto.ts
    │   │   └── update-project.dto.ts
    │   ├── interfaces/
    │   │   └── projects-repository.interface.ts
    │   ├── repositories/
    │   │   └── prisma-projects.repository.ts
    │   └── services/
    │       └── projects.service.ts
    ├── tasks/
    │   ├── tasks.module.ts
    │   ├── controllers/
    │   │   └── tasks.controller.ts
    │   ├── dto/
    │   │   ├── create-task.dto.ts
    │   │   ├── update-task.dto.ts
    │   │   └── assign-task.dto.ts
    │   ├── interfaces/
    │   │   └── tasks-repository.interface.ts
    │   ├── repositories/
    │   │   └── prisma-tasks.repository.ts
    │   └── services/
    │       └── tasks.service.ts
    └── comments/
        ├── comments.module.ts
        ├── controllers/
        │   └── comments.controller.ts
        ├── dto/
        │   └── create-comment.dto.ts
        ├── interfaces/
        │   └── comments-repository.interface.ts
        ├── repositories/
        │   └── prisma-comments.repository.ts
        └── services/
            └── comments.service.ts
```

---

## Proposed Changes

### 1. Domain Implementations
#### Projects Module
*   `GET /projects` - Retreive owned and active projects (Cached).
*   `POST /projects` - Create a project (Invalidates cache).
*   `PUT /projects/:id` - Update project details.
*   `DELETE /projects/:id` - Remove project (Only Managers/Admins).

#### Tasks Module
*   `GET /tasks` - Filter tasks by project.
*   `POST /tasks` - Create new task.
*   `PUT /tasks/:id` - Modify title, description, or status (e.g. `TODO`, `IN_PROGRESS`, `DONE`).
*   `POST /tasks/:id/assign` - Map task to specific UUID member.

#### Comments Module
*   `GET /comments?taskId=...` - List all commentaries.
*   `POST /comments` - Attach comment.
*   `DELETE /comments/:id` - Remove comment.

---

### 2. RabbitMQ Resilient Integration
#### RabbitMQService
Implements reliable event publication and standard topologies:
*   Declares the main topic exchange: `task_platform_events`.
*   Declares retry queues (`task_platform_retry`) with a `x-message-ttl` and a DLQ destination (`task_platform_dlq`).
*   Provides `publishEvent(routingKey: string, payload: any)` wrapping.

---

## Verification Plan

### Automated Tests
1.  **Unit Tests**:
    *   Validate cache invalidation lifecycle triggers inside caching interceptors.
    *   Verify RabbitMQ retry cycles by mocking network disconnections and checking DLQ routing.
    *   Provide module service mocks to assert access checks and CRUD logic.
2.  **E2E Tests**:
    *   Verify that mutating database commands successfully invalidate Redis cache results.
    *   Validate rate limiting triggers and standard headers.

### Manual Verification
*   Utilize local Swagger docs (`/api/docs`) to test project-to-task relationships, validation rules, and caching latencies.
*   Log into RabbitMQ management panel (`http://localhost:15672`) to monitor active exchanges, dynamic bindings, and retry messages.
