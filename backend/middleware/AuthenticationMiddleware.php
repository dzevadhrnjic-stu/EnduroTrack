<?php
declare(strict_types=1);

namespace EnduroTrack\Middleware;

use EnduroTrack\Services\ApiException;
use EnduroTrack\Services\JwtService;

final class AuthenticationMiddleware
{
    public function __construct(private JwtService $jwt)
    {
    }

    public function authenticate(): array
    {
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if ($authorization === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            $authorization = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }
        if (!preg_match('/^Bearer\s+(\S+)$/i', $authorization, $matches)) {
            throw new ApiException('Authentication token is required.', 401);
        }

        return $this->jwt->verify($matches[1]);
    }
}
