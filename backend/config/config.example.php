<?php
declare(strict_types=1);

return [
    'database' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'endurotrack_db',
        'user' => 'root',
        'password' => '',
    ],
    'jwt_secret' => 'REPLACE_WITH_A_UNIQUE_RANDOM_SECRET_AT_LEAST_32_CHARACTERS',
    'jwt_lifetime_seconds' => 3600,
    'open_meteo_base_url' => 'https://api.open-meteo.com/v1/forecast',
];

