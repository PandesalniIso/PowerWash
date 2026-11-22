<?php
// Consolidate this demo's matching customer names while retaining old-ID lookups.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
ini_set('memory_limit','384M');
require_once __DIR__.'/../app/bootstrap.php';
try {
    // DDL is deliberately completed before starting the data transaction.
    if (!one("SELECT column_name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customers' AND column_name='name_key'")) {
        db()->exec('ALTER TABLE customers ADD COLUMN name_key VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL');
    }
    if (!one("SELECT index_name FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='customers' AND index_name='customer_name_key'")) {
        db()->exec('CREATE UNIQUE INDEX customer_name_key ON customers(name_key)');
    }
    db()->exec('CREATE TABLE IF NOT EXISTS customer_merges (
        old_id BIGINT PRIMARY KEY, customer_id BIGINT NOT NULL, original_json LONGTEXT NOT NULL,
        merged_at DATETIME NOT NULL, INDEX(customer_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    db()->beginTransaction();
    one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    if (one("SELECT value FROM app_meta WHERE name='revision_v45'")) {
        db()->rollBack(); echo "V4.5 was already applied.\n"; exit;
    }
    $groups = [];
    $rows = all("SELECT *,LOWER(TRIM(REGEXP_REPLACE(name,'[[:space:]]+',' '))) normalized_name FROM customers ORDER BY id FOR UPDATE");
    foreach ($rows as $row) {
        $key = $row['normalized_name'] ?: '__unnamed_'.$row['id'];
        $groups[$key][] = $row;
    }
    unset($rows);
    $merged = 0;
    foreach ($groups as $key=>$members) {
        $keep = $members[0];
        foreach ($members as $candidate) {
            $digits = preg_replace('/[^0-9]/','',$candidate['phone']??'');
            if (strlen($digits)>=7 && strlen($digits)<=15) { $keep=$candidate; break; }
        }
        query('UPDATE customers SET name_key=? WHERE id=?',[(string)$key,$keep['id']]);
        foreach ($members as $member) {
            if ($member['id']===$keep['id']) continue;
            unset($member['normalized_name']);
            query('INSERT INTO customer_merges(old_id,customer_id,original_json,merged_at) VALUES(?,?,?,NOW())',
                [$member['id'],$keep['id'],json_encode_safe($member)]);
            $merged++;
        }
    }
    // Existing orders retain their recorded names, phones, amounts and history.
    query('UPDATE orders o JOIN customer_merges m ON m.old_id=o.customer_id SET o.customer_id=m.customer_id');
    query('DELETE c FROM customers c JOIN customer_merges m ON m.old_id=c.id');
    query("INSERT INTO app_meta(name,value) VALUES('revision_v45','1')");
    db()->commit();
    echo 'V4.5 applied. '.count($groups)." customer records retained. $merged duplicate records consolidated.\n";
} catch (Throwable $error) {
    if (db()->inTransaction()) db()->rollBack();
    fwrite(STDERR,'V4.5 stopped: '.$error->getMessage()."\n"); exit(1);
}
