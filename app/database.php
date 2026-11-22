<?php
function db(): PDO {
    static $pdo;
    if (!$pdo) {
        $c = pw_database_config();
        $pdo = new PDO("mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset=utf8mb4", $c['user'], $c['password'], [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
        $pdo->exec("SET time_zone = '+08:00'");
    }
    return $pdo;
}
function query(string $sql, array $params=[]): PDOStatement {
    $q=db()->prepare($sql);
    $q->execute($params);
    return $q;
}
function one(string $sql,array $p=[]): ?array {
    return query($sql,$p)->fetch() ?: null;
}
function all(string $sql,array $p=[]): array {
    return query($sql,$p)->fetchAll();
}
