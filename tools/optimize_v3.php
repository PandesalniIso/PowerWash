<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__ . '/../app/bootstrap.php';

// Index-only upgrade for existing XAMPP installations.
$indexes = [
    'pw_archived_created' => 'archived, created_at, id',
    'pw_refunded_date' => 'archived, status, refunded_at, id'
];
foreach ($indexes as $name => $columns) {
    $present = one('SELECT index_name FROM information_schema.statistics
        WHERE table_schema=DATABASE() AND table_name=? AND index_name=? LIMIT 1', ['orders', $name]);
    if (!$present) db()->exec("CREATE INDEX $name ON orders ($columns)");
    echo "$name ready.\n";
}
