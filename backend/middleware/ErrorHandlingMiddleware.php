<?php
declare(strict_types=1);

namespace EnduroTrack\Middleware;

use EnduroTrack\Services\ApiException;
use Throwable;

final class ErrorHandlingMiddleware
{
    public function __construct(private string $logDirectory)
    {
    }

    public function handle(callable $callback): void
    {
        try {
            $callback();
        } catch (Throwable $exception) {
            $status = $exception instanceof ApiException ? $exception->statusCode() : 500;
            if ($status >= 400) {
                $this->write('error.log', [
                    'level' => 'error',
                    'timestamp' => date(DATE_ATOM),
                    'request_id' => RequestLoggingMiddleware::requestId(),
                    'exception' => get_class($exception),
                    'message' => $exception->getMessage(),
                ]);
            }
            \Flight::json([
                'error' => $status >= 500 ? 'Internal server error.' : $exception->getMessage(),
            ], $status);
        }
    }

    public function write(string $file, array $entry): void
    {
        if (!is_dir($this->logDirectory) && !mkdir($this->logDirectory, 0775, true) && !is_dir($this->logDirectory)) {
            throw new \RuntimeException('Unable to create the API log directory.');
        }
        $encoded = json_encode($entry, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($encoded === false || file_put_contents($this->logDirectory . DIRECTORY_SEPARATOR . $file, $encoded . PHP_EOL, FILE_APPEND | LOCK_EX) === false) {
            throw new \RuntimeException('Unable to write the API log.');
        }
    }
}
