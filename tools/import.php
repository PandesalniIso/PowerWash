<?php
// XAMPP Shell: php tools/import.php
// This installer refuses to overwrite a database containing tables.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
function import_statements(string $file): Generator {
    $stream = fopen($file, 'rb');
    if (!$stream) throw new RuntimeException('Cannot read ' . basename($file));
    $statement = '';
    $quoted = false;
    $escaped = false;
    try {
        while (($line = fgets($stream)) !== false) {
            // Bundled SQL uses single-quoted values and no comments/delimiters.
            // Track quoted newlines and escaped/doubled quotes across lines.
            for ($i = 0, $length = strlen($line); $i < $length; $i++) {
                $char = $line[$i];
                $statement .= $char;
                if ($escaped) {
                    $escaped = false;
                    continue;
                }
                if ($quoted && $char === '\\') {
                    $escaped = true;
                    continue;
                }
                if ($char === "'") {
                    if ($quoted && ($line[$i + 1] ?? '') === "'") {
                        $statement .= $line[++$i];
                    }
                    else {
                        $quoted = !$quoted;
                    }
                }
                if ($char === ';' && !$quoted) {
                    yield $statement;
                    $statement = '';
                }
            }
        }
        if ($quoted) throw new RuntimeException('Unclosed SQL value in ' . basename($file));
        if (trim($statement) !== '') yield $statement;
    }
    finally {
        fclose($stream);
    }
}
require_once __DIR__.'/../app/env.php';
$config = pw_database_config();
try {
    if ($config['name'] !== 'powerwash') throw new RuntimeException('The bundled installer uses database name powerwash. Keep that name for the initial import.');
    $pdo = new PDO("mysql:host={$config['host']};port={$config['port']};charset=utf8mb4", $config['user'], $config['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $exists = $pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='powerwash'")->fetchColumn();
    if ((int)$exists > 0) throw new RuntimeException('The powerwash database already contains tables. Use a fresh database; this installer will not overwrite it.');
    foreach (glob(__DIR__ . '/../database/*.sql') as $file) {
        echo 'Importing ' . basename($file) . "\n";
        foreach (import_statements($file) as $statement) $pdo->exec($statement);
    }
    require __DIR__ . '/upgrade.php';
    require __DIR__ . '/optimize_v3.php';
    require __DIR__ . '/upgrade_v4.php';
    require __DIR__ . '/upgrade_v45.php';
    require __DIR__ . '/upgrade_v5.php';
    echo "Import completed. Run php tools/verify.php, then open http://localhost/powerwash/\nUse the temporary credentials in LOCAL_ACCOUNTS.md.\n";
}
catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR, 'Import stopped: ' . $e->getMessage() . "\nIf import partly completed, restore an empty database before retrying.\n");
    exit(1);
}
