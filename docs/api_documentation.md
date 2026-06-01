# Task Management Platform — API Documentation (Phase 1)

This document contains the endpoint contracts, request schemas, response envelopes, headers, and cookie properties for the authentication module built in Phase 1.

---

## 🌐 Global API Standards

### Standard Headers
*   `x-request-id`: Automatically returned in all response headers. Use this identifier to correlate logs and troubleshoot issues.
*   `Authorization`: Pass `Bearer <AccessToken>` for endpoints secured by `JwtAuthGuard`.

### Success Envelope
All successful requests return a standard JSON envelope:
```json
{
  "success": true,
  "data": {}
}
```

### Error Envelope
All error responses conform to a unified standard:
```json
{
  "success": false,
  "message": "Detailed error context or validation indicator",
  "errors": [
    "[property_name]: Validation constraint message..."
  ]
}
```

---

## 🔑 Authentication Endpoints

### 1. User Registration
Creates a new user profile. Default role is `MEMBER` unless specified.

*   **URL**: `/auth/register`
*   **Method**: `POST`
*   **Auth Required**: No
*   **Content-Type**: `application/json`

#### Request Body
| Field | Type | Required | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `email` | `string` | Yes | Valid email format | The user's registration email address. |
| `password` | `string` | Yes | Min length 6 | The user's plain-text password. |
| `role` | `enum` | No | `ADMIN`, `MANAGER`, `MEMBER` | Target access role (default: `MEMBER`). |

##### Example
```json
{
  "email": "developer@example.com",
  "password": "securepassword123",
  "role": "MEMBER"
}
```

#### Success Response
*   **Code**: `201 Created`
*   **Payload**:
```json
{
  "success": true,
  "data": {
    "id": "e4a2c5a8-20fa-4c4f-89c3-784ef3bcf914",
    "email": "developer@example.com",
    "role": "MEMBER",
    "createdAt": "2026-06-01T17:00:00.000Z",
    "updatedAt": "2026-06-01T17:00:00.000Z"
  }
}
```

#### Error Responses
*   **Code**: `400 Bad Request` (Invalid or missing input parameters)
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
*   **Code**: `409 Conflict` (Email already registered)
```json
{
  "success": false,
  "message": "Email developer@example.com is already registered",
  "errors": []
}
```

---

### 2. User Login
Authenticates credentials, returns an access token in the response payload, and returns a refresh token in a secure cookie.

*   **URL**: `/auth/login`
*   **Method**: `POST`
*   **Auth Required**: No
*   **Content-Type**: `application/json`

#### Request Body
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `email` | `string` | Yes | The authenticated email address. |
| `password` | `string` | Yes | Plain-text password. |

##### Example
```json
{
  "email": "developer@example.com",
  "password": "securepassword123"
}
```

#### Success Response
*   **Code**: `200 OK`
*   **Headers**:
    *   `Set-Cookie`: `refreshToken=<jwt-string>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=604800`
*   **Payload**:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsIn...",
    "user": {
      "id": "e4a2c5a8-20fa-4c4f-89c3-784ef3bcf914",
      "email": "developer@example.com",
      "role": "MEMBER",
      "createdAt": "2026-06-01T17:00:00.000Z",
      "updatedAt": "2026-06-01T17:00:00.000Z"
    }
  }
}
```

#### Error Responses
*   **Code**: `400 Bad Request` (Malformed validation structures)
*   **Code**: `401 Unauthorized` (Invalid email or password mismatch)
```json
{
  "success": false,
  "message": "Invalid credentials",
  "errors": []
}
```

---

### 3. Session Refresh (Token Rotation)
Exchanges the long-lived refresh token cookie for a new pair of access and refresh tokens (Refresh Token Rotation - RTR). The old refresh token is revoked in Redis.

*   **URL**: `/auth/refresh`
*   **Method**: `POST`
*   **Auth Required**: Yes (Valid `refreshToken` inside request cookies)

#### Request Credentials
*   **Cookies**: `refreshToken=<jwt-string>`

#### Success Response
*   **Code**: `200 OK`
*   **Headers**:
    *   `Set-Cookie`: `refreshToken=<new-jwt-string>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=604800`
*   **Payload**:
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsIn..."
  }
}
```

#### Error Responses
*   **Code**: `401 Unauthorized` (Refresh token is missing, expired, or replayed/revoked)
```json
{
  "success": false,
  "message": "Session has expired or token is invalid",
  "errors": []
}
```

---

### 4. User Logout
Logs the user out by clearing the refresh token from Redis and invalidating client cookies.

*   **URL**: `/auth/logout`
*   **Method**: `POST`
*   **Auth Required**: Yes (Bearer Access Token in headers)

#### Headers
*   `Authorization: Bearer <AccessToken>`

#### Success Response
*   **Code**: `200 OK`
*   **Headers**:
    *   `Set-Cookie`: `refreshToken=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0` *(Cookie cleared)*
*   **Payload**:
```json
{
  "success": true,
  "data": {
    "message": "Logged out successfully"
  }
}
```

#### Error Responses
*   **Code**: `401 Unauthorized` (Missing or invalid access token)
```json
{
  "success": false,
  "message": "Unauthorized",
  "errors": []
}
```
