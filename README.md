# EnduroTrack

**EnduroTrack** is a responsive single-page application for runners and
cyclists. Athletes can record training sessions, save routes, track progress
and register for competitions. Coaches can prepare training plans and review
athlete progress, while administrators manage users and system data.

This repository contains the **Milestone 1** frontend baseline, **Milestone 2**
database and DAO layer, **Milestone 3** REST API, and **Milestone 4**
authentication, authorization, logging and connected frontend.

## Project structure

```text
EnduroTrack/
├── frontend/
│   ├── css/
│   ├── js/
│   ├── static/
│   └── views/
├── backend/
│   ├── config/
│   ├── dao/
│   ├── database/
│   ├── logs/
│   ├── middleware/
│   ├── routes/
│   └── services/
└── docs/
```

The frontend contains the responsive static SPA and page templates. The
backend now includes a PDO connection factory, a reusable base DAO and
entity-specific DAO classes, business services, FlightPHP CRUD routes and an
Open-Meteo weather endpoint.

## Planned entities and relationships

- `users` belong to one `roles` record.
- `athlete_profiles` extend one user profile.
- `training_sessions` belong to an athlete and may use one route.
- `routes` can be used by many training sessions and training plans.
- `training_plans` are created by a coach and assigned to an athlete.
- `competitions` contain many athlete registrations through `registrations`.
- `coach_recommendations` connect a coach with an athlete.

The draft ERD is available in [docs/ERD.md](docs/ERD.md), with an export in
[docs/ERD.svg](docs/ERD.svg), and the planned MySQL schema is in
[backend/database/schema.sql](backend/database/schema.sql). The seed script
includes at least three sample records in each of the nine application tables.

## Roles and test accounts

The accounts below are sample records for the database:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@endurotrack.test` | `password` |
| Coach | `coach@endurotrack.test` | `password` |
| Athlete | `athlete@endurotrack.test` | `password` |
| Athlete | `lejla@endurotrack.test` | `password` |
| Athlete | `adnan@endurotrack.test` | `password` |

The sample accounts are seeded database records. New registrations always
receive the athlete role; coaches and administrators must be assigned by an
administrator.

## Local setup

1. Clone or copy the project into the XAMPP `htdocs` directory.
2. Create a MySQL database named `endurotrack_db`.
3. Import [backend/database/schema.sql](backend/database/schema.sql) using
   phpMyAdmin or the MySQL client.
4. Copy `backend/config/config.example.php` to `backend/config/config.php`,
   fill in local database values, and replace `jwt_secret` with a unique random
   secret of at least 32 characters. For example, generate one with
   `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"`. Do not commit the copied
   file.
5. Use the DAO classes from `backend/dao/` through
   `backend/database/bootstrap.php`. The local PHP installation must have the
   PDO MySQL extension enabled.
6. Install backend dependencies with `composer install`.
7. Open `http://localhost/EnduroTrack/` in XAMPP. The root page redirects to
   the frontend SPA.

## API and Swagger

The backend API base URL is:

```text
http://localhost/EnduroTrack/backend/api
```

Authentication endpoints are `POST /api/auth/register`, `POST /api/auth/login`
and `GET /api/me`. Protected API requests require
`Authorization: Bearer <token>`. CRUD resources are available for roles, users,
athlete profiles, routes, training sessions, training plans, competitions,
registrations and coach recommendations. Admins can manage every resource;
other roles are limited by role and record ownership. The API also provides
the Open-Meteo weather endpoint. Coaches can use
`GET /api/coach/athletes/{id}/profile` only for athletes linked to one of their
training plans or recommendations.
The visual API documentation is available at:

```text
http://localhost/EnduroTrack/backend/docs/swagger.html
```

Manual API test cases are available in
[docs/MILESTONE3_TEST_CASES.md](docs/MILESTONE3_TEST_CASES.md) and
[docs/MILESTONE4_TEST_CASES.md](docs/MILESTONE4_TEST_CASES.md).

Weather forecasts are available through:

```text
/backend/api/weather?latitude=43.8563&longitude=18.4131&date=2026-11-15
```

## Milestone 1 scope

- Responsive static SPA navigation without full-page reloads.
- Login and registration screens.
- Athlete, coach and admin dashboards.
- Training sessions, routes, training plans, competitions and profile screens.
- Draft entity relationships and SQL schema (ERD.md) in docs.

## Milestone 2 scope

- MySQL schema with nine related entities, primary/foreign keys and sample data.
- PDO configuration and connection bootstrap.
- Reusable `BaseDao` with prepared-statement CRUD operations.
- Entity DAO classes for roles, users, athlete profiles, routes, training
  sessions, training plans, competitions, registrations and recommendations.

## Milestone 3 scope

- Business service classes with input validation for every database entity.
- FlightPHP JSON CRUD routes with explicit success and error status codes.
- OpenAPI documentation and a Swagger UI page.
- Open-Meteo weather service with timeout and provider-error handling.

## Milestone 4 scope

- Athlete registration, password verification and signed JWT authentication.
- Reusable authentication and role/ownership authorization middleware.
- Request info and error logs in `backend/logs/`; log files are excluded from Git.
- Connected SPA login, registration, role-aware navigation and CRUD interfaces
  for all nine resources, including authenticated weather forecasts.
- Coach dashboard summaries for linked athletes, plans and recommendations,
  with access-controlled athlete profile details.
- Consistent `401` handling by returning to login and readable `403` messages.
