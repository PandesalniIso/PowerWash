<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../app/bootstrap.php';

try {
    $pdo = db();
    $pdo->beginTransaction();
    need((bool)one("SELECT name FROM app_meta WHERE name='catalog_version' FOR UPDATE"), 'Catalog setup is missing.');
    need((bool)one("SELECT name FROM app_meta WHERE name='revision_demo_v7'"), 'Complete the v7 demo import first.');
    if (one("SELECT name FROM app_meta WHERE name='revision_v7_record_labels' FOR UPDATE")) {
        $pdo->rollBack();
        echo "v7 record labels are already updated.\n";
        exit;
    }

    $orders = all("SELECT id,order_no,activity_json FROM orders
        WHERE order_no LIKE 'V7-DEMO-%' AND source_id IS NULL ORDER BY id FOR UPDATE");
    need(count($orders) > 0, 'No v7 demo orders were found.');
    $mapping = [];
    foreach ($orders as $order) {
        need((bool)preg_match('/^V7-DEMO-[0-9]+$/D', $order['order_no']), 'Unexpected v7 order number.');
        $newNumber = 'WM-' . str_pad((string)$order['id'], 5, '0', STR_PAD_LEFT);
        need(!one('SELECT id FROM orders WHERE order_no=? FOR UPDATE', [$newNumber]),
            "Order number $newNumber is already used. No labels were changed.");
        $mapping[$order['order_no']] = $newNumber;
    }

    foreach ($orders as $order) {
        $oldNumber = $order['order_no'];
        $newNumber = $mapping[$oldNumber];
        $events = decode($order['activity_json']);
        foreach ($events as &$event) {
            if (($event['message'] ?? '') === 'Imported v7 demo transaction') {
                $event['message'] = 'Recorded POS order';
                $event['origin'] = 'Synthetic v7 demo import';
                $event['importReference'] = $oldNumber;
            }
        }
        unset($event);
        query('UPDATE orders SET order_no=?,activity_json=?,version=version+1 WHERE id=?',
            [$newNumber,json_encode_safe($events),$order['id']]);
        $activities = all("SELECT id,title,description FROM activity_log
            WHERE source_type='transaction' AND source_ref=? FOR UPDATE", [$oldNumber]);
        foreach ($activities as $activity) {
            $title = $activity['title'];
            $description = $activity['description'] ?? '';
            if ($title === 'Imported v7 demo transaction') {
                $title = 'Recorded POS order';
                $description = 'Synthetic demonstration transaction imported with the v7 demo data migration. Original import reference: '
                    . $oldNumber . '.';
            }
            query('UPDATE activity_log SET source_ref=?,title=?,description=? WHERE id=?',
                [$newNumber,$title,$description,$activity['id']]);
        }
    }

    query("INSERT INTO app_meta(name,value) VALUES('revision_v7_record_labels',?)",
        [json_encode_safe(['updatedAt'=>stamp(),'orderNumberMapping'=>$mapping,'syntheticDemo'=>true])]);
    $pdo->commit();
    echo 'Updated ' . count($orders) . " demo order labels and their activity references.\n";
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, 'v7 label update stopped: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
