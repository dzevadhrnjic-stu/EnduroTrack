<?php
declare(strict_types=1);

use EnduroTrack\Dao\UserDao;
use EnduroTrack\Dao\AthleteProfileDao;
use EnduroTrack\Middleware\AuthenticationMiddleware;
use EnduroTrack\Middleware\AuthorizationMiddleware;
use EnduroTrack\Middleware\ErrorHandlingMiddleware;
use EnduroTrack\Middleware\RequestLoggingMiddleware;
use EnduroTrack\Services\ApiException;
use EnduroTrack\Services\AuthService;
use EnduroTrack\Services\WeatherService;

function registerApiRoutes(
    array $services,
    array $config,
    AuthService $auth,
    UserDao $users,
    AthleteProfileDao $athleteProfiles,
    AuthenticationMiddleware $authentication,
    AuthorizationMiddleware $authorization,
    ErrorHandlingMiddleware $errors,
    RequestLoggingMiddleware $logging
): void {
    $run = static function (callable $action) use ($errors, $logging): void {
        $logging->handle(static function (callable $setUser) use ($errors, $action): void {
            $errors->handle(static function () use ($action, $setUser): void {
                $action($setUser);
            });
        });
    };
    $jsonBody = static function (): array {
        $body = Flight::request()->getBody();
        $data = json_decode($body);
        if (!is_object($data)) {
            throw new ApiException('Request body must be a JSON object.');
        }

        return json_decode($body, true, 512, JSON_THROW_ON_ERROR);
    };
    $currentUser = static function (callable $setUser) use ($authentication): array {
        $user = $authentication->authenticate();
        $setUser((int) $user['id']);

        return $user;
    };

    Flight::route('GET /api', static function () use ($run): void {
        $run(static function (): void {
            Flight::json(['name' => 'EnduroTrack API', 'version' => '0.4.0']);
        });
    });

    Flight::route('POST /api/auth/register', static function () use ($run, $auth, $jsonBody): void {
        $run(static function () use ($auth, $jsonBody): void {
            Flight::json(['data' => $auth->register($jsonBody())], 201);
        });
    });
    Flight::route('POST /api/auth/login', static function () use ($run, $auth, $jsonBody): void {
        $run(static function () use ($auth, $jsonBody): void {
            Flight::json(['data' => $auth->login($jsonBody())]);
        });
    });
    Flight::route('GET /api/me', static function () use ($run, $currentUser, $users): void {
        $run(static function (callable $setUser) use ($currentUser, $users): void {
            $principal = $currentUser($setUser);
            $user = $users->findById((int) $principal['id']);
            if ($user === null) {
                throw new ApiException('User not found.', 404);
            }
            Flight::json(['data' => $user]);
        });
    });
    Flight::route('GET /api/weather', static function () use ($run, $currentUser, $config): void {
        $run(static function (callable $setUser) use ($currentUser, $config): void {
            $currentUser($setUser);
            $query = Flight::request()->query;
            $latitude = $query->latitude;
            $longitude = $query->longitude;
            $date = $query->date;
            if (!is_numeric($latitude) || !is_numeric($longitude) || !is_string($date)) {
                throw new ApiException('latitude, longitude and date query parameters are required.');
            }
            $weather = new WeatherService($config['open_meteo_base_url']);
            Flight::json(['data' => $weather->forecast((float) $latitude, (float) $longitude, $date)]);
        });
    });
    Flight::route('GET /api/athletes', static function () use ($run, $currentUser, $users): void {
        $run(static function (callable $setUser) use ($currentUser, $users): void {
            $user = $currentUser($setUser);
            if (!in_array($user['role'], ['admin', 'coach'], true)) {
                throw new ApiException('You do not have permission to view athletes.', 403);
            }
            $athletes = array_values(array_map(
                static fn (array $record): array => [
                    'id' => (int) $record['id'],
                    'first_name' => $record['first_name'],
                    'last_name' => $record['last_name'],
                    'email' => $record['email'],
                ],
                array_filter($users->findAll(), static fn (array $record): bool => $record['role'] === 'athlete')
            ));
            Flight::json(['data' => $athletes]);
        });
    });
    Flight::route('GET /api/coach/athletes/@id:[0-9]+/profile', static function (string $id) use (
        $run, $currentUser, $athleteProfiles
    ): void {
        $run(static function (callable $setUser) use ($id, $currentUser, $athleteProfiles): void {
            $user = $currentUser($setUser);
            if (($user['role'] ?? '') !== 'coach') {
                throw new ApiException('Only coaches can view athlete profiles here.', 403);
            }
            $profile = $athleteProfiles->findForCoach((int) $user['id'], (int) $id);
            if ($profile === null) {
                throw new ApiException('Athlete profile is not available.', 404);
            }
            Flight::json(['data' => $profile]);
        });
    });

    Flight::route('GET /api/@resource', static function (string $resource) use (
        $run, $services, $authorization, $currentUser
    ): void {
        $run(static function (callable $setUser) use ($resource, $services, $authorization, $currentUser): void {
            if (!isset($services[$resource])) {
                throw new ApiException('Resource not found.', 404);
            }
            $user = $currentUser($setUser);
            $authorization->authorize($user, $resource, 'list');
            $records = $services[$resource]->list();
            Flight::json(['data' => $authorization->filterVisibleRecords($user, $resource, $records)]);
        });
    });
    Flight::route('GET /api/@resource/@id:[0-9]+', static function (string $resource, string $id) use (
        $run, $services, $authorization, $currentUser
    ): void {
        $run(static function (callable $setUser) use ($resource, $id, $services, $authorization, $currentUser): void {
            if (!isset($services[$resource])) {
                throw new ApiException('Resource not found.', 404);
            }
            $user = $currentUser($setUser);
            $record = $services[$resource]->get((int) $id);
            $authorization->authorize($user, $resource, 'read', $record);
            Flight::json(['data' => $record]);
        });
    });

    Flight::route('POST /api/@resource', static function (string $resource) use (
        $run, $services, $authorization, $currentUser, $jsonBody
    ): void {
        $run(static function (callable $setUser) use ($resource, $services, $authorization, $currentUser, $jsonBody): void {
            if (!isset($services[$resource])) {
                throw new ApiException('Resource not found.', 404);
            }
            $user = $currentUser($setUser);
            $authorization->authorize($user, $resource, 'create');
            $input = $authorization->applyOwnership($user, $resource, $jsonBody());
            Flight::json(['data' => $services[$resource]->create($input)], 201);
        });
    });
    foreach (['PUT', 'PATCH'] as $method) {
        Flight::route($method . ' /api/@resource/@id:[0-9]+', static function (string $resource, string $id) use (
            $run, $services, $authorization, $currentUser, $jsonBody
        ): void {
            $run(static function (callable $setUser) use ($resource, $id, $services, $authorization, $currentUser, $jsonBody): void {
                if (!isset($services[$resource])) {
                    throw new ApiException('Resource not found.', 404);
                }
                $user = $currentUser($setUser);
                $record = $services[$resource]->get((int) $id);
                $authorization->authorize($user, $resource, 'update', $record);
                $input = $authorization->applyOwnership($user, $resource, $jsonBody());
                Flight::json(['data' => $services[$resource]->update((int) $id, $input)]);
            });
        });
    }
    Flight::route('DELETE /api/@resource/@id:[0-9]+', static function (string $resource, string $id) use (
        $run, $services, $authorization, $currentUser
    ): void {
        $run(static function (callable $setUser) use ($resource, $id, $services, $authorization, $currentUser): void {
            if (!isset($services[$resource])) {
                throw new ApiException('Resource not found.', 404);
            }
            $user = $currentUser($setUser);
            $record = $services[$resource]->get((int) $id);
            $authorization->authorize($user, $resource, 'delete', $record);
            $services[$resource]->delete((int) $id);
            Flight::json(['message' => 'Resource deleted.']);
        });
    });
}
