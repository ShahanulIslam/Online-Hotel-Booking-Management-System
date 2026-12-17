# Authentication API

All responses use this success shape:

```json
{
  "success": true,
  "data": {}
}
```

Errors use this shape:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": []
  }
}
```

## Register

`POST /api/auth/register`

```json
{
  "name": "Nusrat Jahan",
  "email": "nusrat@example.com",
  "password": "Password123",
  "role": "customer"
}
```

`role` is optional and defaults to `customer`. It accepts only `customer` or `owner`.

Successful response (`201`):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 7,
      "name": "Nusrat Jahan",
      "email": "nusrat@example.com",
      "role": "customer",
      "createdAt": "2026-12-17T12:00:00.000Z"
    },
    "token": "<jwt>"
  }
}
```

Duplicate email response (`409`):

```json
{
  "success": false,
  "error": {
    "code": "EMAIL_EXISTS",
    "message": "An account with this email already exists",
    "details": []
  }
}
```

## Login

`POST /api/auth/login`

```json
{
  "email": "nusrat@example.com",
  "password": "Password123"
}
```

Successful response (`200`) uses the same `user` and `token` shape as registration.

Invalid credentials response (`401`):

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email or password is incorrect",
    "details": []
  }
}
```

## Current user

`GET /api/auth/me`

Send the JWT in the `Authorization` header:

```text
Authorization: Bearer <jwt>
```

Successful response (`200`):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 7,
      "name": "Nusrat Jahan",
      "email": "nusrat@example.com",
      "role": "customer",
      "createdAt": "2026-12-17T12:00:00.000Z"
    }
  }
}
```

Missing or invalid token response (`401`):

```json
{
  "success": false,
  "error": {
    "code": "INVALID_TOKEN",
    "message": "Authentication token is invalid",
    "details": []
  }
}
```
