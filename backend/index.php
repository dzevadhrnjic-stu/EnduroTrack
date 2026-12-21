<?php
declare(strict_types=1);

use EnduroTrack\Dao\AthleteProfileDao;
use EnduroTrack\Dao\CoachRecommendationDao;
use EnduroTrack\Dao\CompetitionDao;
use EnduroTrack\Dao\RegistrationDao;
use EnduroTrack\Dao\RoleDao;
use EnduroTrack\Dao\RouteDao;
use EnduroTrack\Dao\TrainingPlanDao;
use EnduroTrack\Dao\TrainingSessionDao;
use EnduroTrack\Dao\UserDao;
use EnduroTrack\Middleware\AuthenticationMiddleware;
use EnduroTrack\Middleware\AuthorizationMiddleware;
use EnduroTrack\Middleware\ErrorHandlingMiddleware;
use EnduroTrack\Middleware\RequestLoggingMiddleware;
use EnduroTrack\Services\AuthService;
use EnduroTrack\Services\JwtService;
use EnduroTrack\Services\AthleteProfileService;
use EnduroTrack\Services\CoachRecommendationService;
use EnduroTrack\Services\CompetitionService;
use EnduroTrack\Services\RegistrationService;
use EnduroTrack\Services\RoleService;
use EnduroTrack\Services\RouteService;
use EnduroTrack\Services\TrainingPlanService;
use EnduroTrack\Services\TrainingSessionService;
use EnduroTrack\Services\UserService;
require_once __DIR__ . '/../vendor/autoload.php';
require_once __DIR__ . '/services/ApiException.php';
require_once __DIR__ . '/services/BaseService.php';
require_once __DIR__ . '/services/JwtService.php';
require_once __DIR__ . '/services/AuthService.php';
require_once __DIR__ . '/services/EntityServices.php';
require_once __DIR__ . '/services/WeatherService.php';
require_once __DIR__ . '/middleware/AuthenticationMiddleware.php';
require_once __DIR__ . '/middleware/AuthorizationMiddleware.php';
require_once __DIR__ . '/middleware/ErrorHandlingMiddleware.php';
require_once __DIR__ . '/middleware/RequestLoggingMiddleware.php';
require_once __DIR__ . '/routes/api.php';

try {
    $pdo = require __DIR__ . '/database/bootstrap.php';
    $config = require __DIR__ . '/config/config.php';
} catch (Throwable $exception) {
    error_log(json_encode([
        'level' => 'error',
        'timestamp' => date(DATE_ATOM),
        'event' => 'startup_failure',
        'exception' => get_class($exception),
        'message' => $exception->getMessage(),
    ], JSON_UNESCAPED_SLASHES) . PHP_EOL, 3, __DIR__ . '/logs/error.log');
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Database connection is unavailable.']);
    exit;
}

$jwt = null;
try {
    $jwt = new JwtService(
        (string) ($config['jwt_secret'] ?? ''),
        (int) ($config['jwt_lifetime_seconds'] ?? 3600)
    );
} catch (Throwable $exception) {
    error_log(json_encode([
        'level' => 'error',
        'timestamp' => date(DATE_ATOM),
        'event' => 'configuration_failure',
        'exception' => get_class($exception),
        'message' => $exception->getMessage(),
    ], JSON_UNESCAPED_SLASHES) . PHP_EOL, 3, __DIR__ . '/logs/error.log');
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'API configuration is invalid.']);
    exit;
}

$athleteProfiles = new AthleteProfileDao($pdo);
$services = [
    'roles' => new RoleService(new RoleDao($pdo)),
    'users' => new UserService(new UserDao($pdo)),
    'athlete-profiles' => new AthleteProfileService($athleteProfiles),
    'routes' => new RouteService(new RouteDao($pdo)),
    'training-sessions' => new TrainingSessionService(new TrainingSessionDao($pdo)),
    'training-plans' => new TrainingPlanService(new TrainingPlanDao($pdo)),
    'competitions' => new CompetitionService(new CompetitionDao($pdo)),
    'registrations' => new RegistrationService(new RegistrationDao($pdo)),
    'coach-recommendations' => new CoachRecommendationService(new CoachRecommendationDao($pdo)),
];

$users = new UserDao($pdo);
$auth = new AuthService($pdo, $users, $jwt);
$errors = new ErrorHandlingMiddleware(__DIR__ . '/logs');
registerApiRoutes(
    $services,
    $config,
    $auth,
    $users,
    $athleteProfiles,
    new AuthenticationMiddleware($jwt),
    new AuthorizationMiddleware(),
    $errors,
    new RequestLoggingMiddleware($errors)
);
Flight::start();
