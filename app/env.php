<?php
// Load local settings without executing their contents or replacing server variables.
function pw_load_env(string $path): void {
    static $loaded = [];
    if (isset($loaded[$path]) || !is_file($path)) return;
    $loaded[$path] = true;
    foreach (file($path, FILE_IGNORE_NEW_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) continue;
        if (!preg_match('/^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/', $line, $match)) continue;
        [$all, $key, $value] = $match;
        if (getenv($key) !== false) continue;
        $value = trim($value);
        if (strlen($value) >= 2 && (($value[0] === '"' && substr($value,-1) === '"') || ($value[0] === "'" && substr($value,-1) === "'"))) {
            $value = substr($value, 1, -1);
        } else {
            $value = preg_replace('/\s+#.*$/', '', $value);
        }
        if (!str_contains($value, "\0") && !str_contains($value, "\n")) putenv($key.'='.$value);
    }
}
pw_load_env(__DIR__.'/../.env');

function pw_database_config(): array {
    $config=require __DIR__.'/../config/database.php';
    foreach(['host'=>'PW_DB_HOST','port'=>'PW_DB_PORT','name'=>'PW_DB_NAME','user'=>'PW_DB_USER','password'=>'PW_DB_PASSWORD'] as $key=>$env){
        if(getenv($env)!==false)$config[$key]=getenv($env);
    }
    return $config;
}
