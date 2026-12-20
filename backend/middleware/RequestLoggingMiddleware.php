<?php
declare(strict_types=1);

namespace EnduroTrack\Middleware;

final class RequestLoggingMiddleware
{
    private static string $requestId = '';

    public static function requestId(): string
    {
        return self::$requestId;
    }

    public function __construct(private ErrorHandlingMiddleware $logger)
    {
    }

    public function handle(callable $callback): void
    {
        self::$requestId = bin2hex(random_bytes(8));
        $startedAt = microtime(true);
        try {
            $callback(function (int $id): void {
                $this->userId = $id;
            });
        } finally {
            $this->logger->write('info.log', [
                'level' => 'info',
                'timestamp' => date(DATE_ATOM),
                'request_id' => self::$requestId,
                'method' => $_SERVER['REQUEST_METHOD'] ?? 'UNKNOWN',
                'path' => parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH),
                'status' => http_response_code() ?: 200,
                'duration_ms' => round((microtime(true) - $startedAt) * 1000, 2),
                'user_id' => $this->userId,
            ]);
            $this->userId = null;
        }
    }

    private ?int $userId = null;
}
