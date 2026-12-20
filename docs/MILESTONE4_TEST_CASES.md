# Milestone 4 authentication, authorization and frontend tests

## Prerequisites

1. Start Apache and MySQL in XAMPP and import `backend/database/schema.sql`.
2. Ensure `backend/config/config.php` has working database settings and a
   unique `jwt_secret` of at least 32 characters.
3. Open PowerShell in the repository root:

```powershell
cd C:\xampp\htdocs\EnduroTrack
$baseUrl = 'http://localhost/EnduroTrack/backend/api'
```

## TC-01: Public health endpoint

```powershell
Invoke-RestMethod "$baseUrl"
```

Expected: HTTP `200` and API name/version. An info entry is written to
`backend/logs/info.log`.

## TC-02: Register an athlete

```powershell
$registration = @{
  first_name = 'Test'
  last_name = 'Athlete'
  email = "m4-$([guid]::NewGuid().ToString('N'))@endurotrack.test"
  password = 'TestPassword123'
  discipline = 'running'
  role_id = 1
} | ConvertTo-Json

$created = Invoke-RestMethod "$baseUrl/auth/register" `
  -Method Post -ContentType 'application/json' -Body $registration
$token = $created.data.token
```

Expected: HTTP `201`; response includes a JWT and user with role `athlete`.
The submitted `role_id` is ignored, a profile is created, and no password hash
is returned.

## TC-03: Login and current-user endpoint

```powershell
$login = @{
  email = 'athlete@endurotrack.test'
  password = 'password'
} | ConvertTo-Json
$signedIn = Invoke-RestMethod "$baseUrl/auth/login" `
  -Method Post -ContentType 'application/json' -Body $login
$headers = @{ Authorization = "Bearer $($signedIn.data.token)" }
Invoke-RestMethod "$baseUrl/me" -Headers $headers
```

Expected: login is HTTP `200`; `/me` returns the authenticated user without
`password_hash`. An incorrect password returns HTTP `401`.

## TC-04: Missing, invalid and expired token

```powershell
try { Invoke-RestMethod "$baseUrl/training-sessions" } catch {
  $_.Exception.Response.StatusCode.value__
}
```

Expected: protected routes return HTTP `401` without a valid bearer token.
Repeat with a modified token and an expired token.

## TC-05: Role and ownership rules

With the athlete token:

```powershell
Invoke-RestMethod "$baseUrl/training-sessions" -Headers $headers
Invoke-RestMethod "$baseUrl/routes" -Headers $headers
```

Expected: the athlete sees only their own sessions and can read routes. The
athlete cannot read the users collection or create a competition; those
requests return HTTP `403`. Attempts to create a training session for another
athlete must not assign ownership to that other user.

Sign in as the sample coach (`coach@endurotrack.test`, password `password`).
Expected: the coach can manage plans and recommendations, can select athlete
records, and cannot manage users or competitions.

Sign in as the sample admin (`admin@endurotrack.test`, password `password`).
Expected: admin CRUD access is available for all nine resources.

## TC-06: CRUD from the frontend

1. Open `http://localhost/EnduroTrack/` and log in as each sample role.
2. Create, edit and delete permitted records from the corresponding pages.
3. Confirm role-restricted links and write buttons are hidden, while direct API
   requests remain protected.
4. Confirm expired/missing authentication returns the user to login and a
   forbidden operation displays an access message.
5. Confirm dashboard sessions, competitions, profile data and the weather
   forecast are loaded from the API.

## TC-07: Logging

After making successful and failing requests, inspect `backend/logs/info.log`
and `backend/logs/error.log`. Each line is JSON; info entries contain request
method, path, status and duration. Error entries record rejected/error
requests. Neither log may contain a password, password hash, JWT, or JWT
secret. These files must remain untracked by Git.
