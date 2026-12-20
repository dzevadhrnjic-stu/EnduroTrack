<?php
declare(strict_types=1);

namespace EnduroTrack\Services;

final class JwtService
{
    public function __construct(
        private string $secret,
        private int $lifetimeSeconds = 3600
    ) {
        if (strlen($secret) < 32 || str_starts_with(strtoupper($secret), 'REPLACE_WITH_')) {
            throw new \RuntimeException('Configure a unique JWT secret of at least 32 characters.');
        }
        if ($lifetimeSeconds < 1) {
            throw new \RuntimeException('JWT lifetime must be a positive number of seconds.');
        }
    }

    public function issue(array $user): string
    {
        $now = time();
        $header = $this->encode(['typ' => 'JWT', 'alg' => 'HS256']);
        $payload = $this->encode([
            'sub' => (int) $user['id'],
            'role' => (string) $user['role'],
            'iat' => $now,
            'exp' => $now + $this->lifetimeSeconds,
        ]);
        $unsigned = $header . '.' . $payload;

        return $unsigned . '.' . $this->base64UrlEncode(
            hash_hmac('sha256', $unsigned, $this->secret, true)
        );
    }

    public function verify(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new ApiException('Invalid or expired token.', 401);
        }

        [$headerPart, $payloadPart, $signaturePart] = $parts;
        $header = $this->decode($headerPart);
        $claims = $this->decode($payloadPart);
        if (($header['alg'] ?? null) !== 'HS256') {
            throw new ApiException('Invalid or expired token.', 401);
        }

        $expected = $this->base64UrlEncode(
            hash_hmac('sha256', $headerPart . '.' . $payloadPart, $this->secret, true)
        );
        if (!hash_equals($expected, $signaturePart)
            || !isset($claims['sub'], $claims['role'], $claims['iat'], $claims['exp'])
            || !is_numeric($claims['sub'])
            || (int) $claims['sub'] < 1
            || !is_string($claims['role'])
            || !is_numeric($claims['iat'])
            || !is_numeric($claims['exp'])
            || (int) $claims['iat'] > time() + 30
            || (int) $claims['exp'] <= (int) $claims['iat']
            || (int) $claims['exp'] <= time()
        ) {
            throw new ApiException('Invalid or expired token.', 401);
        }

        return ['id' => (int) $claims['sub'], 'role' => $claims['role']];
    }

    private function encode(array $value): string
    {
        return $this->base64UrlEncode((string) json_encode($value, JSON_THROW_ON_ERROR));
    }

    private function decode(string $value): array
    {
        $decoded = base64_decode(strtr($value, '-_', '+/'), true);
        if ($decoded === false) {
            throw new ApiException('Invalid or expired token.', 401);
        }
        try {
            $data = json_decode($decoded, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new ApiException('Invalid or expired token.', 401);
        }

        if (!is_array($data)) {
            throw new ApiException('Invalid or expired token.', 401);
        }

        return $data;
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
