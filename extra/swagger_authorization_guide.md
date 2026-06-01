# Swagger UI Authorization & Testing Guide

This guide provides step-by-step instructions to authorize and test the Task Management Platform APIs using the interactive Swagger UI.

---

## 🌐 1. Accessing the Swagger UI
Ensure the application is running in the background and open the following URL in your web browser:
👉 **[http://localhost:3000/api/docs](http://localhost:3000/api/docs)**

---

## 👥 2. Seeded User Credentials
You can authenticate using any of the following seeded user profiles:

| Email Address | Password | Role | Privileges |
| :--- | :--- | :--- | :--- |
| `admin@example.com` | `adminpassword123` | `ADMIN` | Complete access, system administration, tasks assignments. |
| `manager@example.com` | `managerpassword123` | `MANAGER` | Project ownership, project/task creation, updating, deletion. |
| `member1@example.com` | `memberpassword123` | `MEMBER` | Standard access, task comments addition, viewing profile. |
| `member2@example.com` | `memberpassword123` | `MEMBER` | Standard access, task comments addition, viewing profile. |

---

## 🔐 3. Authentication & Authorization Steps

### Step A: Retrieve an Access Token
1. Scroll to the **`auth`** section at the bottom of the Swagger UI.
2. Click the **`POST /auth/login`** route to expand it.
3. Click the **"Try it out"** button.
4. Replace the request body JSON with any user credentials from the table above (e.g. `admin@example.com` / `adminpassword123`).
5. Click the blue **"Execute"** button.
6. Scroll down to the **Response body**.
7. **Copy the long token string** listed in the `"accessToken"` key (excluding the surrounding quotes). For example:
   `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

### Step B: Fill the Authorization Modal
1. Scroll back to the top of the Swagger page.
2. Click the green **"Authorize"** button on the right side.
3. Paste the copied access token string directly into the **`Value:`** text box.
   * *Note: Do not type "Bearer " in front; simply paste the raw string.*
4. Click **"Authorize"**, then click **"Close"**.
5. You will see all padlock icons on the secured routes (`/projects`, `/tasks`, `/comments`) are now closed. You are successfully authorized!

---

## 🧪 4. Testing Endpoints & Caching Rules

Once authorized, you can test the REST workflows and verify our caching behavior in real-time:

### A. Testing API Caching (`GET` routes)
1. Expand the **`GET /projects`** endpoint.
2. Click **"Try it out"** and hit **"Execute"**.
3. In the Response Headers, look at the execution timing.
4. Hit **"Execute"** a second time. The execution completes almost instantly, and you will see a `WinstonLogger` printout inside your terminal log confirming a **"Cache hit"** in Redis!

### B. Testing Cache Invalidation (`POST/PUT/DELETE` routes)
1. Expand the **`POST /projects`** endpoint.
2. Click **"Try it out"**, fill in a project name and description, and hit **"Execute"** (Requires Admin or Manager token!).
3. The server creates the project and automatically deletes all related keys in Redis (invalidating the cache).
4. Run `GET /projects` again. The server registers a **"Cache miss"**, pulls fresh values, and caches the updated dataset.

---

## 📌 5. Logs & Trace Triggers
Whenever you execute a request in Swagger, check your running terminal log:
* Notice how a unique request UUID (`[req-id: ...]`) is automatically printed on every Winston log line.
* Copy this `req-id` and check your `docs/api_documentation.md` for standard tracing layouts.
