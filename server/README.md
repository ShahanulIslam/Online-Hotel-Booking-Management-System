# Hotel Booking Backend

This directory contains the Express/MySQL backend for the Hotel Booking Management System.

## Requirements

- Node.js 18 or later
- npm
- MySQL 8.0 or later
- A Cloudinary account only if room image uploads will be used

## Installation

From the repository root:

```powershell
cd server
npm install
```

## Environment setup

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with local values. Never commit `.env` or real credentials.

```env
PORT=5000
CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_local_password
DB_NAME=hotel_booking_db

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

`JWT_SECRET` should be a long random value. The Cloudinary variables are optional unless room image uploads are used.

## MySQL setup

The schema file creates `hotel_booking_db` and the required tables.

### MySQL Workbench

1. Open MySQL Workbench and connect to your local MySQL server.
2. Open `database/schema.sql`.
3. Execute the entire script.
4. Confirm that `hotel_booking_db` contains `users`, `hotels`, `rooms`, and `bookings`.

### MySQL command line

From the `server` directory:

```powershell
Get-Content database/schema.sql | mysql -u root -p
```

Enter the MySQL password when prompted. The schema uses InnoDB, foreign keys, indexes, and check constraints.

### Create an admin account

Public registration intentionally allows only `customer` and `owner` roles. To create
an admin, register a normal account first, then promote that account directly in
MySQL:

```sql
UPDATE hotel_booking_db.users
SET role = 'admin'
WHERE email = 'admin@example.com';
```

Log out and log back in after promotion so the JWT contains the admin role.

## Start the backend

Development mode with automatic restart:

```powershell
npm run dev
```

Production mode:

```powershell
npm start
```

The server listens on `PORT` and defaults to port `5000`.

Health check:

```text
GET http://localhost:5000/api/health
```

## API endpoint summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/hotels` | Public |
| GET | `/api/hotels/:id` | Public |
| GET | `/api/rooms` | Public |
| GET | `/api/rooms/:id` | Public |
| POST | `/api/bookings` | Customer |
| GET | `/api/bookings/my` | Customer |
| GET | `/api/bookings/:id` | Customer |
| PATCH | `/api/bookings/:id/cancel` | Customer |
| GET | `/api/owner/hotels` | Owner |
| POST | `/api/owner/hotels` | Owner |
| PUT | `/api/owner/hotels/:id` | Owner |
| GET | `/api/owner/rooms` | Owner |
| POST | `/api/rooms` | Owner |
| PUT | `/api/rooms/:id` | Owner |
| DELETE | `/api/rooms/:id` | Owner |
| GET | `/api/owner/stats` | Owner |
| GET | `/api/owner/dashboard` | Owner |
| GET | `/api/owner/bookings` | Owner |
| GET | `/api/owner/bookings/:id` | Owner |
| PATCH | `/api/owner/bookings/:id/confirm` | Owner |
| PATCH | `/api/owner/bookings/:id/reject` | Owner |
| GET | `/api/admin/stats` | Admin |
| GET | `/api/admin/bookings` | Admin |
| GET | `/api/admin/bookings/:id` | Admin |
| GET | `/api/health` | Public |

Protected routes expect:

```text
Authorization: Bearer <jwt>
```

The complete request and response contract is documented in the repository's `API.md`.

## Tests

Run the full backend test suite:

```powershell
npm test
```

Tests use injected database fixtures and do not require a live MySQL server.
