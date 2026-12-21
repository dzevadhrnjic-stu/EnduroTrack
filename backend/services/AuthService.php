<?php
declare(strict_types=1);

namespace EnduroTrack\Services;

use EnduroTrack\Dao\UserDao;
use PDO;

final class AuthService
{
    public function __construct(
        private PDO $connection,
        private UserDao $users,
        private JwtService $jwt
    ) {
    }

    public function register(array $input): array
    {
        foreach (['first_name', 'last_name', 'email', 'password', 'discipline'] as $field) {
            if (!isset($input[$field]) || !is_string($input[$field]) || trim($input[$field]) === '') {
                throw new ApiException(sprintf('Field "%s" is required.', $field));
            }
        }
        if (!filter_var($input['email'], FILTER_VALIDATE_EMAIL)) {
            throw new ApiException('Email address is invalid.');
        }
        if (strlen(trim($input['first_name'])) > 80 || strlen(trim($input['last_name'])) > 80
            || strlen(trim($input['email'])) > 160
        ) {
            throw new ApiException('One or more account fields exceed the allowed length.');
        }
        if (strlen($input['password']) < 8 || strlen($input['password']) > 72) {
            throw new ApiException('Password must be between 8 and 72 bytes.');
        }
        if (!in_array($input['discipline'], ['running', 'cycling', 'both'], true)) {
            throw new ApiException('Discipline is invalid.');
        }

        $role = $this->users->findRoleIdByName('athlete');
        if ($role === null) {
            throw new ApiException('Athlete role is not configured.', 500);
        }

        try {
            $this->connection->beginTransaction();
            $userId = $this->users->create([
                'role_id' => $role,
                'first_name' => trim($input['first_name']),
                'last_name' => trim($input['last_name']),
                'email' => strtolower(trim($input['email'])),
                'password_hash' => password_hash($input['password'], PASSWORD_DEFAULT),
            ]);
            $profile = $this->connection->prepare(
                'INSERT INTO athlete_profiles (user_id, discipline) VALUES (:user_id, :discipline)'
            );
            $profile->execute(['user_id' => $userId, 'discipline' => $input['discipline']]);
            $this->connection->commit();
        } catch (\PDOException $exception) {
            if ($this->connection->inTransaction()) {
                $this->connection->rollBack();
            }
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                throw new ApiException('An account with this email already exists.', 409);
            }
            throw $exception;
        }

        $user = $this->users->findById($userId);
        if ($user === null) {
            throw new ApiException('Unable to load the registered account.', 500);
        }

        return $this->authenticatedResponse($user);
    }

    public function login(array $input): array
    {
        $email = $input['email'] ?? null;
        $password = $input['password'] ?? null;
        if (!is_string($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || !is_string($password) || $password === '' || strlen($password) > 72
        ) {
            throw new ApiException('Email and password are required.');
        }

        $user = $this->users->findByEmail(strtolower(trim($email)));
        if ($user === null || !password_verify($password, $user['password_hash'])) {
            throw new ApiException('Email or password is incorrect.', 401);
        }
        unset($user['password_hash']);

        return $this->authenticatedResponse($user);
    }

    private function authenticatedResponse(array $user): array
    {
        return [
            'token' => $this->jwt->issue($user),
            'user' => [
                'id' => (int) $user['id'],
                'first_name' => $user['first_name'],
                'last_name' => $user['last_name'],
                'email' => $user['email'],
                'role' => $user['role'],
            ],
        ];
    }
}
