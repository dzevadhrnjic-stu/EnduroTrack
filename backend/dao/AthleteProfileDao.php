<?php
declare(strict_types=1);

namespace EnduroTrack\Dao;

use PDO;

final class AthleteProfileDao extends BaseDao
{
    public function __construct(PDO $connection)
    {
        parent::__construct($connection, 'athlete_profiles', [
            'user_id', 'discipline', 'experience_level', 'season_goal',
        ]);
    }

    public function findForCoach(int $coachId, int $athleteId): ?array
    {
        $statement = $this->connection->prepare(
            'SELECT u.id, u.first_name, u.last_name, p.discipline, p.experience_level, p.season_goal
             FROM users u
             JOIN roles r ON r.id = u.role_id AND r.name = :role
             LEFT JOIN athlete_profiles p ON p.user_id = u.id
             WHERE u.id = :athlete_id
               AND (
                 EXISTS (
                   SELECT 1 FROM training_plans tp
                   WHERE tp.coach_id = :plan_coach_id AND tp.athlete_id = u.id
                 )
                 OR EXISTS (
                   SELECT 1 FROM coach_recommendations cr
                   WHERE cr.coach_id = :recommendation_coach_id AND cr.athlete_id = u.id
                 )
               )'
        );
        $statement->execute([
            'role' => 'athlete',
            'athlete_id' => $athleteId,
            'plan_coach_id' => $coachId,
            'recommendation_coach_id' => $coachId,
        ]);
        $profile = $statement->fetch();

        return $profile === false ? null : $profile;
    }
}
