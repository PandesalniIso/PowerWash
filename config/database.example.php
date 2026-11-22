<?php
return [
    'host' => getenv('PW_DB_HOST') ?: '127.0.0.1',
    'port' => getenv('PW_DB_PORT') ?: '3306',
    'name' => getenv('PW_DB_NAME') ?: 'powerwash',
    'user' => getenv('PW_DB_USER') ?: 'root',
    'password' => getenv('PW_DB_PASSWORD') ?: '',
];
