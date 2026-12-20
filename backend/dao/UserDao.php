<?php
declare(strict_types=1);

namespace EnduroTrack\Dao;

use PDO;

final class UserDao extends BaseDao
{
    public function __construct(PDO $connection)
    {
        parent::__construct($connection, 'users', [
            'role_id', 'first_name', 'last_name', 'email', 'password_hash',
        ]);
    }

    public function findAll(): array
    {
        $statement = $this->connection->query(
            'SELECT u.id, u.role_id, r.name AS role, u.first_name, u.last_name, u.email, u.created_at
             FROM `users` u JOIN `roles` r ON r.id = u.role_id ORDER BY u.id DESC'
        );

        return $statement->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $statement = $this->connection->prepare(
            'SELECT u.id, u.role_id, r.name AS role, u.first_name, u.last_name, u.email, u.created_at
             FROM `users` u JOIN `roles` r ON r.id = u.role_id WHERE u.id = :id'
        );
        $statement->execute(['id' => $id]);
        $record = $statement->fetch();

        return $record === false ? null : $record;
    }

    public function findByEmail(string $email): ?array
    {
        $statement = $this->connection->prepare(
            'SELECT u.id, u.role_id, r.name AS role, u.first_name, u.last_name, u.email,
                    u.password_hash, u.created_at
             FROM `users` u JOIN `roles` r ON r.id = u.role_id WHERE u.email = :email'
        );
        $statement->execute(['email' => $email]);
        $record = $statement->fetch();

        return $record === false ? null : $record;
    }

    public function findRoleIdByName(string $name): ?int
    {
        $statement = $this->connection->prepare('SELECT id FROM `roles` WHERE name = :name');
        $statement->execute(['name' => $name]);
        $id = $statement->fetchColumn();

        return $id === false ? null : (int) $id;
    }
}
