<?php
// Apply the spelling changes and repair the missing initial order event once.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/../app/bootstrap.php';
function rename_branch_values($value) {
    if (is_string($value)) return str_replace('Pala-pala','Pala-Pala',$value);
    if (!is_array($value)) return $value;
    $renamed = [];
    foreach ($value as $key=>$entry) $renamed[is_string($key)?str_replace('Pala-pala','Pala-Pala',$key):$key] = rename_branch_values($entry);
    return $renamed;
}
try {
    db()->beginTransaction();
    one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    if (one("SELECT value FROM app_meta WHERE name='revision_v4'")) {
        db()->rollBack(); echo "V4 was already applied.\n"; exit;
    }
    query("UPDATE branches SET name=REPLACE(name,'Pala-pala','Pala-Pala') WHERE name LIKE '%Pala-pala%'");
    query("UPDATE categories SET name='Others' WHERE name='Equipment'");
    foreach (['catalog_items','laundry_types'] as $table) {
        foreach (all("SELECT id,config_json FROM $table") as $row) {
            $old = decode($row['config_json']);
            $new = rename_branch_values($old);
            if ($new !== $old) query("UPDATE $table SET config_json=? WHERE id=?",[json_encode_safe($new),$row['id']]);
        }
    }
    // Use the original stored time and cashier. Existing later events remain intact.
    echo "Repairing initial order history using stored order details...\n";
    $repaired = 0;
    foreach (all('SELECT id,created_at,cashier_name,activity_json,source_id FROM orders') as $order) {
        $events = decode($order['activity_json']);
        $hasInitial = false;
        foreach ($events as $event) if (str_starts_with($event['message']??'','Order processed')) $hasInitial = true;
        if ($hasInitial) continue;
        $events[] = ['message'=>'Order processed', 'actor'=>$order['cashier_name'],
            'time'=>date('M j, Y g:i A',strtotime($order['created_at']))];
        query('UPDATE orders SET activity_json=?,version=version+1 WHERE id=?',[json_encode_safe($events),$order['id']]);
        $repaired++;
        if ($repaired % 10000 === 0) echo "$repaired orders checked.\n";
    }
    query("UPDATE app_meta SET value=value+1 WHERE name='catalog_version'");
    query("INSERT INTO app_meta(name,value) VALUES('revision_v4','1')");
    db()->commit();
    echo "V4 applied. Branch spelling and category updated. Initial history added to $repaired orders.\n";
} catch (Throwable $error) {
    if (db()->inTransaction()) db()->rollBack();
    fwrite(STDERR,'V4 stopped: '.$error->getMessage()."\n"); exit(1);
}
