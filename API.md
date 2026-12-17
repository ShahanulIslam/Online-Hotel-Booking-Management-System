# Hotel Booking System API Contract

Base URL: `http://localhost:5000/api`

## Response conventions

All successful responses use:

```json
{
  "success": true,
  "data": {}
}
```

All error responses use:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": []
  }
}
```

`details` is an array and may be empty.

Registered user roles are `customer` and `owner`. A visitor is an unauthenticated caller of public endpoints, not a persisted user role. Public registration accepts only `customer` and `owner`.

Validation errors use `400` with `code: "VALIDATION_ERROR"`. Each field-level item in `details` has a `field` and `message`. Use `422` for a syntactically valid request that violates a business rule.

### Standard headers

- `Content-Type: application/json` for JSON requests.
- `Authorization: Bearer <JWT>` for protected endpoints.
- `multipart/form-data` for room image upload.

### Common status codes

- `400` — invalid or missing request data.
- `401` — missing or invalid JWT.
- `403` — authenticated, but the role or resource owner is not authorized.
- `404` — requested resource was not found.
- `409` — duplicate resource or booking date conflict.
- `413` — uploaded file exceeds the allowed size.
- `422` — request data is valid JSON but fails business validation.
- `500` — unexpected server error.

### Shared JSON shapes

**User**

```json
{
  "id": 1,
  "name": "Student User",
  "email": "student@example.com",
  "role": "customer",
  "created_at": "2026-01-10T09:30:00.000Z"
}
```

**Hotel**

```json
{
  "id": 1,
  "owner_id": 2,
  "name": "Seaside Hotel",
  "address": "12 Ocean Road",
  "city": "Mumbai",
  "description": "A comfortable hotel near the beach"
}
```

**Room**

```json
{
  "id": 1,
  "hotel_id": 1,
  "name": "Ocean View Room",
  "type": "deluxe",
  "price_per_night": 3500,
  "capacity": 2,
  "facilities": ["wifi", "ac", "breakfast"],
  "image_url": "https://example.com/room.jpg",
  "is_available": true,
  "hotel": {
    "id": 1,
    "name": "Seaside Hotel",
    "address": "12 Ocean Road",
    "city": "Mumbai",
    "description": "A comfortable hotel near the beach"
  }
}
```

**Booking**

```json
{
  "id": 1,
  "user_id": 3,
  "room_id": 1,
  "check_in": "2026-06-10",
  "check_out": "2026-06-13",
  "total_price": 10500,
  "status": "pending",
  "created_at": "2026-01-10T09:30:00.000Z",
  "room": {
    "id": 1,
    "name": "Ocean View Room",
    "type": "deluxe",
    "price_per_night": 3500,
    "image_url": "https://example.com/room.jpg",
    "hotel": {
      "id": 1,
      "name": "Seaside Hotel",
      "city": "Mumbai"
    }
  }
}
```

## `/api/auth`

### Register

- **Method:** `POST`
- **URL:** `/api/auth/register`
- **Auth:** No
- **Request body:**

```json
{
  "name": "Student User",
  "email": "student@example.com",
  "password": "Password123",
  "role": "customer"
}
```

`role` is required and must be `customer` or `owner`. Public registration must never accept `admin`.

- **Success — 201:**

```json
{
  "success": true,
  "data": {
    "token": "jwt-token",
    "user": {
      "id": 1,
      "name": "Student User",
      "email": "student@example.com",
      "role": "customer",
      "created_at": "2026-01-10T09:30:00.000Z"
    }
  }
}
```

- **Errors:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please correct the submitted fields",
    "details": [
      {
        "field": "email",
        "message": "Email is required"
      }
    ]
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "message": "An account with this email already exists",
    "details": []
  }
}
```

### Login

- **Method:** `POST`
- **URL:** `/api/auth/login`
- **Auth:** No
- **Request body:**

```json
{
  "email": "student@example.com",
  "password": "Password123"
}
```

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "token": "jwt-token",
    "user": {
      "id": 1,
      "name": "Student User",
      "email": "student@example.com",
      "role": "customer",
      "created_at": "2026-01-10T09:30:00.000Z"
    }
  }
}
```

- **Errors — 400/401:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email and password are required",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password",
    "details": []
  }
}
```

### Get current user

- **Method:** `GET`
- **URL:** `/api/auth/me`
- **Auth:** Yes — customer or owner
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "name": "Student User",
      "email": "student@example.com",
      "role": "customer",
      "created_at": "2026-01-10T09:30:00.000Z"
    }
  }
}
```

- **Error — 401:**

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required",
    "details": []
  }
}
```

## `/api/hotels`

### List hotels

- **Method:** `GET`
- **URL:** `/api/hotels`
- **Auth:** No — visitors, customers, and owners may browse
- **Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `keyword` | string | No | Partial match on hotel name or city |
| `city` | string | No | Partial match on city |
| `page` | integer | No | Default `1` |
| `limit` | integer | No | Default `12`; maximum `50` |

- **Success — 200:** `data.hotels` is an array of Hotel objects and `data.pagination` contains `page`, `limit`, `total`, and `total_pages`.
- **Errors — 400:** Invalid query parameters use the standard validation error response.

### Get hotel by ID

- **Method:** `GET`
- **URL:** `/api/hotels/:id`
- **Auth:** No
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "hotel": {
      "id": 1,
      "owner_id": 2,
      "name": "Seaside Hotel",
      "address": "12 Ocean Road",
      "city": "Mumbai",
      "description": "A comfortable hotel near the beach"
    }
  }
}
```

- **Error — 404:** `HOTEL_NOT_FOUND`

## `/api/rooms`

### List rooms

- **Method:** `GET`
- **URL:** `/api/rooms`
- **Auth:** No
- **Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `keyword` | string | No | Matches room name, hotel name, or hotel city |
| `city` | string | No | Filters by exact or partial hotel city |
| `minPrice` | number | No | Minimum price per night |
| `maxPrice` | number | No | Maximum price per night |
| `capacity` | integer | No | Minimum room capacity |
| `hotel_id` | integer | No | Restrict results to one hotel |
| `facilities` | string or array | No | Comma-separated or repeated values; each value must be present on the room. Common values include `wifi`, `ac`, `breakfast`, `tv`, and `balcony`. |
| `check_in` | date `YYYY-MM-DD` | No | Used to exclude rooms with confirmed overlap |
| `check_out` | date `YYYY-MM-DD` | No | Used to exclude rooms with confirmed overlap |
| `page` | integer | No | Default `1` |
| `limit` | integer | No | Default `12`; maximum `50` |
| `sort` | string | No | `price_asc`, `price_desc`, or `recommended` |

`check_in` and `check_out` must be supplied together, and check-out must be after check-in. `capacity` is the minimum room capacity. Rooms with `is_available: false` are not listed. When dates are provided, rooms with a confirmed booking overlap are also excluded. `recommended` uses the default newest-first ordering.

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "rooms": [
      {
        "id": 1,
        "hotel_id": 1,
        "name": "Ocean View Room",
        "type": "deluxe",
        "price_per_night": 3500,
        "capacity": 2,
        "facilities": ["wifi", "ac", "breakfast"],
        "image_url": "https://example.com/room.jpg",
        "is_available": true,
        "hotel": {
          "id": 1,
          "name": "Seaside Hotel",
          "address": "12 Ocean Road",
          "city": "Mumbai",
          "description": "A comfortable hotel near the beach"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 12,
      "total": 1,
      "total_pages": 1
    }
  }
}
```

- **Errors:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid room filter parameters",
    "details": []
  }
}
```

### Get room by ID

- **Method:** `GET`
- **URL:** `/api/rooms/:id`
- **Auth:** No
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "room": {
      "id": 1,
      "hotel_id": 1,
      "name": "Ocean View Room",
      "type": "deluxe",
      "price_per_night": 3500,
      "capacity": 2,
      "facilities": ["wifi", "ac", "breakfast"],
      "image_url": "https://example.com/room.jpg",
      "is_available": true,
      "hotel": {
        "id": 1,
        "name": "Seaside Hotel",
        "address": "12 Ocean Road",
        "city": "Mumbai",
        "description": "A comfortable hotel near the beach"
      }
    }
  }
}
```

- **Error — 404:**

```json
{
  "success": false,
  "error": {
    "code": "ROOM_NOT_FOUND",
    "message": "Room not found",
    "details": []
  }
}
```

### Create room

- **Method:** `POST`
- **URL:** `/api/rooms`
- **Auth:** Yes — owner, and owner must own `hotel_id`
- **Request body:** `multipart/form-data` or JSON

```json
{
  "hotel_id": 1,
  "name": "Garden Suite",
  "type": "suite",
  "price_per_night": 4200,
  "capacity": 3,
  "facilities": ["wifi", "ac", "breakfast", "tv"],
  "is_available": true,
  "image_url": "https://example.com/garden-suite.jpg"
}
```

If uploaded with field `image`, send `multipart/form-data` and include the fields above. The frontend encodes `facilities` as a JSON string (for example `["wifi","tv"]`) in multipart requests; scalar values are sent as strings. Accepted images are JPEG, PNG, or WebP up to 5 MB. The backend stores the Cloudinary secure URL in `image_url`.

Room validation: `name` is 2–120 characters, `type` is 2–60 characters, `price_per_night` must be greater than zero, `capacity` must be 1–50, and `facilities` must be an array of at most 30 facility-name strings.

- **Success — 201:**

```json
{
  "success": true,
  "data": {
    "room": {
      "id": 2,
      "hotel_id": 1,
      "name": "Garden Suite",
      "type": "suite",
      "price_per_night": 4200,
      "capacity": 3,
      "facilities": ["wifi", "ac", "breakfast", "tv"],
      "image_url": "https://res.cloudinary.com/example/garden-suite.jpg",
      "is_available": true
    }
  }
}
```

- **Errors:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You can only add rooms to hotels you own",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please correct the submitted room fields",
    "details": []
  }
}
```

### Update room

- **Method:** `PUT`
- **URL:** `/api/rooms/:id`
- **Auth:** Yes — owner of the room's hotel
- **Request body:** `multipart/form-data` or JSON

```json
{
  "hotel_id": 1,
  "name": "Garden Suite Updated",
  "type": "suite",
  "price_per_night": 4500,
  "capacity": 4,
  "facilities": ["wifi", "ac", "breakfast", "tv", "pool"],
  "is_available": false,
  "image_url": "https://example.com/garden-suite.jpg"
}
```

All fields are optional on update, but at least one field or an `image` file must be supplied. Multipart `facilities` uses the JSON-string encoding described above.

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "room": {
      "id": 2,
      "hotel_id": 1,
      "name": "Garden Suite Updated",
      "type": "suite",
      "price_per_night": 4500,
      "capacity": 4,
      "facilities": ["wifi", "ac", "breakfast", "tv", "pool"],
      "image_url": "https://example.com/garden-suite.jpg",
      "is_available": false
    }
  }
}
```

- **Errors — 403/404/400:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this room",
    "details": []
  }
}
```

### Delete room

- **Method:** `DELETE`
- **URL:** `/api/rooms/:id`
- **Auth:** Yes — owner of the room's hotel
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "message": "Room deleted successfully",
    "deleted_room_id": 2
  }
}
```

- **Errors — 403/404/409:**

```json
{
  "success": false,
  "error": {
    "code": "ROOM_HAS_BOOKINGS",
    "message": "A room with existing bookings cannot be deleted",
    "details": []
  }
}
```

## `/api/bookings`

### Create booking

- **Method:** `POST`
- **URL:** `/api/bookings`
- **Auth:** Yes — customer
- **Request body:**

```json
{
  "room_id": 1,
  "check_in": "2026-06-10",
  "check_out": "2026-06-13"
}
```

`check_in` and `check_out` must be valid `YYYY-MM-DD` dates, check-in cannot be in the past, and check-out must be later than check-in. The server calculates nights and `total_price` from the room's database price; any client-supplied total is ignored. The booking is created with status `pending`. Guest count is not part of this request; use the rooms endpoint's `capacity` filter to find rooms for the desired party size.

- **Success — 201:**

```json
{
  "success": true,
  "data": {
    "booking": {
      "id": 10,
      "user_id": 3,
      "room_id": 1,
      "check_in": "2026-06-10",
      "check_out": "2026-06-13",
      "total_price": 10500,
      "status": "pending",
      "created_at": "2026-01-10T09:30:00.000Z",
      "room": {
        "id": 1,
        "name": "Ocean View Room",
        "type": "deluxe",
        "price_per_night": 3500,
        "image_url": "https://example.com/room.jpg",
        "hotel": {
          "id": 1,
          "name": "Seaside Hotel",
          "city": "Mumbai"
        }
      }
    }
  }
}
```

- **Errors:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check-out must be after check-in",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "ROOM_NOT_AVAILABLE",
    "message": "The selected room is not available",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "BOOKING_OVERLAP",
    "message": "This room is already confirmed for the selected dates",
    "details": []
  }
}
```

Overlap checks run inside a transaction after locking the room row with `SELECT ... FOR UPDATE`. Only existing `confirmed` bookings block a new request; overlapping `pending` bookings are allowed. The overlap condition is:

```sql
existing.check_in < new.check_out
AND existing.check_out > new.check_in
```

The same confirmed-booking rule is used by room date searches. A pending booking must be checked again for overlap before it is confirmed.

### Get customer's bookings

- **Method:** `GET`
- **URL:** `/api/bookings/my`
- **Auth:** Yes — customer (the authenticated customer sees only their own bookings)
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "bookings": [
      {
        "id": 10,
        "user_id": 3,
        "room_id": 1,
        "check_in": "2026-06-10",
        "check_out": "2026-06-13",
        "total_price": 10500,
        "status": "pending",
        "created_at": "2026-01-10T09:30:00.000Z",
        "room": {
          "id": 1,
          "name": "Ocean View Room",
          "type": "deluxe",
          "price_per_night": 3500,
          "image_url": "https://example.com/room.jpg",
          "hotel": {
            "id": 1,
            "name": "Seaside Hotel",
            "city": "Mumbai"
          }
        }
      }
    ]
  }
}
```

- **Error — 401:**

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required",
    "details": []
  }
}
```

### Get booking by ID

- **Method:** `GET`
- **URL:** `/api/bookings/:id`
- **Auth:** Yes — customer who owns the booking
- **Request body:** None
- **Success — 200:** Returns `data.booking` in the same shape as a booking in `GET /api/bookings/my`.
- **Error — 404:** `BOOKING_NOT_FOUND` is returned if the booking does not exist or belongs to another customer.

### Cancel booking

- **Method:** `PATCH`
- **URL:** `/api/bookings/:id/cancel`
- **Auth:** Yes — customer who owns the booking
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "booking": {
      "id": 10,
      "user_id": 3,
      "room_id": 1,
      "check_in": "2026-06-10",
      "check_out": "2026-06-13",
      "total_price": 10500,
      "status": "cancelled",
      "created_at": "2026-01-10T09:30:00.000Z",
      "room": {
        "id": 1,
        "name": "Ocean View Room",
        "type": "deluxe",
        "price_per_night": 3500,
        "image_url": "https://example.com/room.jpg",
        "hotel": {
          "id": 1,
          "name": "Seaside Hotel",
          "city": "Mumbai"
        }
      }
    }
  }
}
```

- **Errors:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You can only cancel your own bookings",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "CANCELLATION_NOT_ALLOWED",
    "message": "A booking cannot be cancelled within 24 hours of check-in",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "BOOKING_STATUS_INVALID",
    "message": "Only pending or confirmed bookings can be cancelled",
    "details": []
  }
}
```

## `/api/owner`

### Get owner rooms

- **Method:** `GET`
- **URL:** `/api/owner/rooms`
- **Auth:** Yes — owner
- **Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `hotel_id` | integer | No | Filters rooms by a specific owned hotel |

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "rooms": [
      {
        "id": 1,
        "hotel_id": 1,
        "name": "Ocean View Room",
        "type": "deluxe",
        "price_per_night": 3500,
        "capacity": 2,
        "facilities": ["wifi", "ac", "breakfast"],
        "image_url": "https://example.com/room.jpg",
        "is_available": true
      }
    ]
  }
}
```

- **Error — 403:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Owner role required",
    "details": []
  }
}
```

### List owner hotels

- **Method:** `GET`
- **URL:** `/api/owner/hotels`
- **Auth:** Yes — owner
- **Request body:** None

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "hotels": [
      {
        "id": 1,
        "owner_id": 2,
        "name": "Seaside Hotel",
        "address": "12 Ocean Road",
        "city": "Mumbai",
        "description": "A comfortable hotel near the beach"
      }
    ]
  }
}
```

### Create hotel

- **Method:** `POST`
- **URL:** `/api/owner/hotels`
- **Auth:** Yes — owner
- **Request body:**

```json
{
  "name": "Seaside Hotel",
  "address": "12 Ocean Road",
  "city": "Mumbai",
  "description": "A comfortable hotel near the beach"
}
```

- **Success — 201:**

```json
{
  "success": true,
  "data": {
    "hotel": {
      "id": 1,
      "owner_id": 2,
      "name": "Seaside Hotel",
      "address": "12 Ocean Road",
      "city": "Mumbai",
      "description": "A comfortable hotel near the beach"
    }
  }
}
```

- **Error — 400:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please correct the submitted hotel fields",
    "details": []
  }
}
```

### Update hotel

- **Method:** `PUT`
- **URL:** `/api/owner/hotels/:id`
- **Auth:** Yes — owner of the hotel
- **Request body:**

```json
{
  "name": "Seaside Hotel and Resort",
  "address": "12 Ocean Road",
  "city": "Mumbai",
  "description": "An updated hotel description"
}
```

All fields are optional on update, but at least one field must be supplied.

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "hotel": {
      "id": 1,
      "owner_id": 2,
      "name": "Seaside Hotel and Resort",
      "address": "12 Ocean Road",
      "city": "Mumbai",
      "description": "An updated hotel description"
    }
  }
}
```

- **Errors — 403/404:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this hotel",
    "details": []
  }
}
```

### List owner bookings

- **Method:** `GET`
- **URL:** `/api/owner/bookings`
- **Auth:** Yes — owner
- **Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `status` | string | No | `pending`, `confirmed`, `cancelled`, or `all` |

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "bookings": [
      {
        "id": 10,
        "user_id": 3,
        "room_id": 1,
        "check_in": "2026-06-10",
        "check_out": "2026-06-13",
        "total_price": 10500,
        "status": "pending",
        "created_at": "2026-01-10T09:30:00.000Z",
        "customer": {
          "id": 3,
          "name": "Student User",
          "email": "student@example.com"
        },
        "room": {
          "id": 1,
          "name": "Ocean View Room",
          "hotel": {
            "id": 1,
            "name": "Seaside Hotel",
            "city": "Mumbai"
          }
        }
      }
    ]
  }
}
```

- **Error — 403:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Owner role required",
    "details": []
  }
}
```

### Get owner booking details

- **Method:** `GET`
- **URL:** `/api/owner/bookings/:id`
- **Auth:** Yes — owner of the booking's room hotel
- **Request body:** None

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "booking": {
      "id": 10,
      "user_id": 3,
      "room_id": 1,
      "check_in": "2026-06-10",
      "check_out": "2026-06-13",
      "total_price": 10500,
      "status": "pending",
      "created_at": "2026-01-10T09:30:00.000Z",
      "customer": {
        "id": 3,
        "name": "Student User",
        "email": "student@example.com"
      },
      "room": {
        "id": 1,
        "name": "Ocean View Room",
        "hotel": {
          "id": 1,
          "name": "Seaside Hotel",
          "city": "Mumbai"
        }
      }
    }
  }
}
```

- **Errors — 403/404:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this booking",
    "details": []
  }
}
```

### Confirm booking

- **Method:** `PATCH`
- **URL:** `/api/owner/bookings/:id/confirm`
- **Auth:** Yes — owner of the booking's room hotel
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "booking": {
      "id": 10,
      "user_id": 3,
      "room_id": 1,
      "check_in": "2026-06-10",
      "check_out": "2026-06-13",
      "total_price": 10500,
      "status": "confirmed",
      "created_at": "2026-01-10T09:30:00.000Z"
    }
  }
}
```

- **Errors:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this booking",
    "details": []
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "BOOKING_OVERLAP",
    "message": "Cannot confirm: another confirmed booking overlaps these dates",
    "details": []
  }
}
```

Before changing status to `confirmed`, the server reruns the overlap check inside a transaction.

### Reject booking

- **Method:** `PATCH`
- **URL:** `/api/owner/bookings/:id/reject`
- **Auth:** Yes — owner of the booking's room hotel
- **Request body:** None
- **Success — 200:**

Rejecting a booking changes its status to `cancelled`; `rejected` is not a separate booking status.

```json
{
  "success": true,
  "data": {
    "booking": {
      "id": 10,
      "user_id": 3,
      "room_id": 1,
      "check_in": "2026-06-10",
      "check_out": "2026-06-13",
      "total_price": 10500,
      "status": "cancelled",
      "created_at": "2026-01-10T09:30:00.000Z"
    }
  }
}
```

- **Errors — 403/404/409:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this booking",
    "details": []
  }
}
```

### Owner statistics

- **Method:** `GET`
- **URL:** `/api/owner/stats`
- **Auth:** Yes — owner
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "stats": {
      "total_rooms": 8,
      "total_bookings": 25,
      "pending_bookings": 4,
      "confirmed_bookings": 15,
      "cancelled_bookings": 6,
      "upcoming_checkins": 3,
      "monthly_revenue": 125000
    }
  }
}
```

`monthly_revenue` includes only `confirmed` bookings with `check_in` in the current calendar month.

- **Error — 403:**

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Owner role required",
    "details": []
  }
}
```

## Admin dashboard

Admin accounts are created by promoting an existing account directly in MySQL.
Public registration cannot create admin accounts.

### Admin statistics

- **Method:** `GET`
- **URL:** `/api/admin/stats`
- **Auth:** Yes — admin

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "stats": {
      "total_bookings": 25,
      "pending_bookings": 4,
      "confirmed_bookings": 15,
      "cancelled_bookings": 6,
      "confirmed_revenue": 125000
    }
  }
}
```

### List all bookings

- **Method:** `GET`
- **URL:** `/api/admin/bookings`
- **Auth:** Yes — admin
- **Query parameters:** `status=all|pending|confirmed|cancelled`

- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "bookings": [
      {
        "id": 10,
        "user_id": 3,
        "room_id": 1,
        "check_in": "2026-06-10",
        "check_out": "2026-06-13",
        "total_price": 10500,
        "status": "pending",
        "created_at": "2026-01-10T09:30:00.000Z",
        "customer": {
          "id": 3,
          "name": "Student User",
          "email": "student@example.com"
        },
        "room": {
          "id": 1,
          "name": "Ocean View Room",
          "hotel": {
            "id": 1,
            "name": "Seaside Hotel",
            "city": "Mumbai"
          }
        }
      }
    ]
  }
}
```

### Get booking details

- **Method:** `GET`
- **URL:** `/api/admin/bookings/:id`
- **Auth:** Yes — admin
- **Success — 200:** Returns one booking using the same shape as the list endpoint.

## Health check

- **Method:** `GET`
- **URL:** `/api/health`
- **Auth:** No
- **Request body:** None
- **Success — 200:**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "message": "Hotel Booking API is running"
  }
}
```
