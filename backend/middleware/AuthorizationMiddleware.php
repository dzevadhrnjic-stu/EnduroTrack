<?php
declare(strict_types=1);

namespace EnduroTrack\Middleware;

use EnduroTrack\Services\ApiException;

final class AuthorizationMiddleware
{
    public function authorize(array $user, string $resource, string $action, ?array $record = null): void
    {
        if (($user['role'] ?? '') === 'admin') {
            return;
        }

        $role = (string) ($user['role'] ?? '');
        if (in_array($resource, ['roles', 'users'], true)) {
            $this->deny();
        }

        if ($action === 'list' || $action === 'read') {
            if ($resource === 'routes' || $resource === 'competitions') {
                return;
            }
            if ($record !== null && $this->canViewRecord($user, $resource, $record)) {
                return;
            }
            if ($action === 'list' && in_array($resource, [
                'athlete-profiles', 'training-sessions', 'training-plans',
                'registrations', 'coach-recommendations',
            ], true)) {
                return;
            }
            $this->deny();
        }

        $allowed = match ($resource) {
            'athlete-profiles' => $role === 'athlete',
            'routes' => in_array($action, ['create', 'update', 'delete'], true),
            'training-sessions' => $role === 'athlete',
            'training-plans', 'coach-recommendations' => $role === 'coach',
            'registrations' => $role === 'athlete',
            default => false,
        };
        if (!$allowed) {
            $this->deny();
        }

        if ($record !== null && !$this->canManageRecord($user, $resource, $record)) {
            $this->deny();
        }
    }

    public function filterVisibleRecords(array $user, string $resource, array $records): array
    {
        if (($user['role'] ?? '') === 'admin') {
            return $records;
        }
        if (in_array($resource, ['routes', 'competitions'], true)) {
            return $records;
        }

        return array_values(array_filter(
            $records,
            fn (array $record): bool => $this->canViewRecord($user, $resource, $record)
        ));
    }

    public function applyOwnership(array $user, string $resource, array $input): array
    {
        if (($user['role'] ?? '') === 'admin') {
            return $input;
        }
        $ownerField = match ($resource) {
            'athlete-profiles' => 'user_id',
            'routes' => 'created_by',
            'training-sessions', 'registrations' => 'athlete_id',
            'training-plans', 'coach-recommendations' => 'coach_id',
            default => null,
        };
        if ($ownerField !== null) {
            $input[$ownerField] = (int) $user['id'];
        }

        return $input;
    }

    private function canViewRecord(array $user, string $resource, array $record): bool
    {
        $id = (int) $user['id'];

        return match ($resource) {
            'athlete-profiles' => (int) ($record['user_id'] ?? 0) === $id,
            'training-sessions', 'registrations' => (int) ($record['athlete_id'] ?? 0) === $id,
            'routes', 'competitions' => true,
            'training-plans' => (int) ($record['athlete_id'] ?? 0) === $id
                || ((string) $user['role'] === 'coach' && (int) ($record['coach_id'] ?? 0) === $id),
            'coach-recommendations' => (int) ($record['athlete_id'] ?? 0) === $id
                || ((string) $user['role'] === 'coach' && (int) ($record['coach_id'] ?? 0) === $id),
            default => false,
        };
    }

    private function canManageRecord(array $user, string $resource, array $record): bool
    {
        $id = (int) $user['id'];

        return match ($resource) {
            'athlete-profiles' => (string) $user['role'] === 'athlete'
                && (int) ($record['user_id'] ?? 0) === $id,
            'routes' => (int) ($record['created_by'] ?? 0) === $id,
            'training-sessions', 'registrations' => (int) ($record['athlete_id'] ?? 0) === $id,
            'training-plans', 'coach-recommendations' => (string) $user['role'] === 'coach'
                && (int) ($record['coach_id'] ?? 0) === $id,
            default => false,
        };
    }

    private function deny(): never
    {
        throw new ApiException('You do not have permission to perform this action.', 403);
    }
}
