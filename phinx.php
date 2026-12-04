<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/app/env.php';
$db = pw_database_config();
return [
    'paths' => ['migrations' => __DIR__.'/database/migrations'],
    'environments' => [
        'default_migration_table' => 'phinxlog',
        'default_environment' => 'powerwash',
        'powerwash' => ['adapter'=>'mysql','host'=>$db['host'],'port'=>$db['port'],
            'name'=>$db['name'],'user'=>$db['user'],'pass'=>$db['password'],'charset'=>'utf8mb4'],
    ],
];
