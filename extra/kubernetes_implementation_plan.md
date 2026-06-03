# Kubernetes Implementation Plan - Minikube Deployment

This plan details the steps required to containerize the NestJS backend application and deploy the complete application stack (NestJS App, PostgreSQL, Redis, RabbitMQ) to a local **Minikube** cluster using a **Local** container registry approach.

---

## 🛠️ Environment Decisions

- **Kubernetes Driver**: `Minikube`
- **Container Registry**: `Local` (using Minikube's built-in Docker daemon or local image loading)

---

## 🚀 Step-by-Step Execution Plan

### Step 1: Containerize the NestJS Application
We will create a multi-stage `Dockerfile` to build the NestJS application:
- **Build Stage**: Installs development dependencies, runs `npx prisma generate` to create local types, and builds the production bundles.
- **Production Stage**: Installs production-only dependencies and copies compiled outputs (`/dist`) for execution.

### Step 2: Build and Point Image to Minikube
Since we are using a **Local** container registry, we need to make the build image accessible to Minikube. We can do this in one of two ways:

1. **Option A (Direct Docker Daemon Sharing)**:
   Point your terminal's Docker CLI to Minikube's internal Docker daemon:
   ```bash
   eval $(minikube -p minikube docker-env)
   docker build -t task-platform:latest .
   ```
2. **Option B (Image Loading)**:
   Build the image on your host machine and load it directly into Minikube:
   ```bash
   docker build -t task-platform:latest .
   minikube image load task-platform:latest
   ```

### Step 3: Define Kubernetes Configurations
We will create a `/k8s` directory containing the following manifests:

1.  **ConfigMap & Secret** (`k8s/configmap.yaml`, `k8s/secret.yaml`):
    *   Store environment variables (`PORT`, `NODE_ENV`, `REDIS_HOST`, `REDIS_PORT`).
    *   Store sensitive secrets (`DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `RABBITMQ_URL`).
2.  **PostgreSQL StatefulSet** (`k8s/postgres.yaml`):
    *   Uses a `StatefulSet` with a `PersistentVolumeClaim` (PVC) to guarantee database storage persists across pod restarts.
    *   Exposes a Service on port `5432` mapped to `postgres-service`.
3.  **Redis Deployment** (`k8s/redis.yaml`):
    *   Deployment running a single replica of Redis.
    *   Exposes a Service on port `6379` mapped to `redis-service`.
4.  **RabbitMQ Deployment** (`k8s/rabbitmq.yaml`):
    *   Deployment running RabbitMQ with AMQP and management configurations.
    *   Exposes Services on port `5672` (broker) and `15672` (management dashboard) mapped to `rabbitmq-service`.
5.  **NestJS App Deployment** (`k8s/app.yaml`):
    *   Deployment configured with `imagePullPolicy: Never` or `imagePullPolicy: IfNotPresent` to load the local `task-platform:latest` image.
    *   Spawns 2 replicas for high availability.
    *   Utilizes ConfigMaps and Secrets to inject variables.
    *   Exposes a ClusterIP Service on port `3000`.
6.  **Ingress Mapping** (`k8s/ingress.yaml`):
    *   Exposes the NestJS backend externally using a local host entry (e.g., `task-platform.local`).

---

## 🧪 Verification Plan

1.  **Enable Minikube Ingress Controller**:
    ```bash
    minikube addons enable ingress
    ```
2.  **Apply All Manifests**:
    ```bash
    kubectl apply -f k8s/
    ```
3.  **Monitor Cluster Setup**:
    ```bash
    kubectl get all
    ```
4.  **Test Connectivity**:
    Add the Minikube IP (retrieved via `minikube ip`) to your local `/etc/hosts` file:
    ```text
    <MINIKUBE_IP> task-platform.local
    ```
    Access the healthcheck endpoint or API docs in your browser:
    👉 **http://task-platform.local/api/docs**
