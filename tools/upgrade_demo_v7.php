<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../app/bootstrap.php';

$apply = ($argv[1] ?? '') === '--apply';
if ($argc > 2 || ($argc === 2 && !$apply)) {
    fwrite(STDERR, "Usage: php tools/upgrade_demo_v7.php [--apply]\n");
    exit(2);
}

try {
    $pdo = db();
    $dataFile = PW_ROOT . '/storage/v7_demo_data.json';
    need(is_readable($dataFile), 'The v7 demo data file is missing.');
    $dataset = json_decode(file_get_contents($dataFile), true, 512, JSON_THROW_ON_ERROR);
    need($dataset['version'] === 1 && count($dataset['history']) === 55708
        && count($dataset['extension']) === 1071 && count($dataset['forecasts']) === 2196,
        'Unexpected demo data package.');
    $pdo->beginTransaction();
    // Serialize this migration and protect the imported snapshots during validation.
    need((bool)one("SELECT name FROM app_meta WHERE name='catalog_version' FOR UPDATE"), 'PowerWash catalog setup is missing.');
    if (one("SELECT name FROM app_meta WHERE name='revision_demo_v7' FOR UPDATE")) {
        $pdo->rollBack();
        echo "v7 demo data already applied.\n";
        exit;
    }
    need((bool)one("SELECT name FROM app_meta WHERE name='revision_customers_v6'"), 'Run the existing Customer Management upgrade first.');
    foreach (['orders','order_items','payments','customers','activity_log','app_meta','sales_forecasts'] as $table) {
        $schema = one('SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?', [$table]);
        need(strcasecmp($schema['ENGINE'] ?? '', 'InnoDB') === 0, "$table must exist and use InnoDB. For forecasts, run tools/create_sales_forecast_table.php first.");
    }
    $forecastKey = one("SELECT INDEX_NAME FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='sales_forecasts' AND NON_UNIQUE=0
        GROUP BY INDEX_NAME HAVING GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) IN ('forecast_date,branch','branch,forecast_date') LIMIT 1");
    need((bool)$forecastKey, 'The forecast table needs its unique branch/date key.');
    $branches = array_column(all('SELECT id,name,code FROM branches'), null, 'id');
    foreach ([1,2,3,4] as $branchId) {
        need(($branches[$branchId]['code'] ?? '') === sprintf('BR-%03d', $branchId), 'Branch IDs do not match the demo.');
    }
    $customers = array_column(all('SELECT id,name,phone,email,address,deleted_at FROM customers FOR UPDATE'), null, 'id');
    foreach ($dataset['customers'] as $id => $name) {
        $customer = $customers[$id] ?? null;
        need($customer && !$customer['deleted_at'] && strcasecmp(trim($customer['name']), trim($name)) === 0,
            "Customer $id differs from the expected demo account.");
    }
    $history = array_column(all("SELECT id,source_id,branch_id,created_at,customer_name
        FROM orders WHERE source_id IS NOT NULL FOR UPDATE"), null, 'source_id');
    need(count($history) === count($dataset['history']), 'Imported order count differs from the bundled demo.');
    foreach ($dataset['history'] as [$sourceId, $customerId, $branchId, $date, $name]) {
        $order = $history[$sourceId] ?? null;
        need($order && (int)$order['branch_id'] === $branchId && substr($order['created_at'], 0, 10) === $date
            && strcasecmp(trim($order['customer_name']), trim($name)) === 0,
            "Imported transaction $sourceId differs from the expected demo history.");
    }
    $occupied = one("SELECT id FROM orders WHERE order_no LIKE 'V7-DEMO-%' LIMIT 1 FOR UPDATE");
    need(!$occupied, 'Existing V7-DEMO orders were found without a completed migration marker. Check the earlier import before retrying.');
    $localOrders = all("SELECT id FROM orders WHERE source_id IS NULL
        AND created_at >= '2026-11-25' AND created_at <= '2026-12-03 09:00:00'
        FOR UPDATE");
    echo 'Preserving ' . count($localOrders) . " existing locally created orders in the extension period.\n";
    $skus = array_fill_keys(array_column(all('SELECT sku FROM products'), 'sku'), true);
    $staff = [];
    foreach (all("SELECT id,branch_id,CONCAT_WS(' ',first_name,NULLIF(middle_name,''),last_name) name
        FROM users WHERE role='Cashier' AND deleted_at IS NULL") as $user) {
        $staff[$user['branch_id']][strtolower($user['name'])] = $user['id'];
    }
    foreach ($dataset['extension'] as $row) {
        need($row['when'] >= '2026-11-25' && $row['when'] < '2026-12-03 09:00:00', 'Extension timestamp is outside the demo window.');
        foreach ($row['items'] as [$sku]) {
            need($sku === '' || isset($skus[$sku]), "Demo product $sku is missing from products.");
        }
    }

    if (!$apply) {
        $pdo->rollBack();
        echo "Preflight passed. Apply would reassign 55,708 demo orders, add 1,071 demo orders and fill missing branch/date forecasts.\n";
        exit;
    }

    $reassign = $pdo->prepare('UPDATE orders SET customer_id=?,customer_name=?,phone=?,email=?,customer_address=?,version=version+1 WHERE id=?');
    foreach ($dataset['history'] as [$sourceId, $customerId]) {
        $c = $customers[$customerId];
        $reassign->execute([$customerId,$c['name'],$c['phone'],$c['email'],$c['address'],$history[$sourceId]['id']]);
    }

    $insertOrder = $pdo->prepare('INSERT INTO orders
        (order_no,customer_id,branch_id,user_id,customer_name,phone,email,customer_address,cashier_name,
         created_at,paid_at,subtotal,total,status,collection_method,collection_fee,return_method,return_fee,simulated_time,activity_json)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)');
    $insertItem = $pdo->prepare('INSERT INTO order_items
        (order_id,product_sku,name,kind,quantity,unit_price,line_total,details_json) VALUES (?,?,?,?,?,?,?,?)');
    $insertPayment = $pdo->prepare('INSERT INTO payments
        (order_id,method,status,amount_due,amount_paid,amount_received,change_amount,outstanding,reference_no,paid_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)');
    $insertActivity = $pdo->prepare("INSERT INTO activity_log
        (actor_id,actor_name,branch_id,title,action,source_type,source_ref,description,changes_json,occurred_at,is_import)
        VALUES (?,?,?,'Imported v7 demo transaction','Sale','transaction',?,'Synthetic demo order','[]',?,1)");
    foreach ($dataset['extension'] as $r) {
        $c = $customers[$r['customer']];
        $no = 'V7-DEMO-' . $r['id'];
        $userId = $staff[$r['branch']][strtolower($r['cashier'])] ?? null;
        $activity = json_encode_safe([['message'=>'Imported v7 demo transaction','actor'=>$r['cashier'],'time'=>$r['when']]]);
        $insertOrder->execute([$no,$r['customer'],$r['branch'],$userId,$c['name'],$c['phone'],$c['email'],$c['address'],$r['cashier'],
            $r['when'],$r['paid_at'],$r['subtotal'],$r['total'],$r['status'],$r['collection'],$r['collection_fee'],$r['return_method'],$r['return_fee'],$activity]);
        $orderId = (int)$pdo->lastInsertId();
        foreach ($r['items'] as [$sku,$name,$kind,$qty,$price,$total,$type,$laundry,$kg,$size]) {
            $details = array_filter(['bundleKind'=>$type,'laundry'=>$laundry,'weight'=>$kg,'comfort'=>$size], fn($value) => $value !== '');
            $insertItem->execute([$orderId,$sku ?: null,$name,$kind,$qty,$price,$total,json_encode_safe($details)]);
        }
        [$method,$paid,$received,$change,$remaining] = $r['payment'];
        $insertPayment->execute([$orderId,$method === 'Unpaid' ? null : $method,$r['status'],$r['total'],$paid,$received,$change,$remaining,
            $method === 'GCash' ? $no : null,$r['paid_at']]);
        $insertActivity->execute([$userId,$r['cashier'],$r['branch'],$no,$r['when']]);
    }
    $forecast = $pdo->prepare('INSERT INTO sales_forecasts (forecast_date,branch,predicted_sales_php)
        VALUES (?,?,?) ON DUPLICATE KEY UPDATE predicted_sales_php=predicted_sales_php');
    $forecastsAdded = 0;
    foreach ($dataset['forecasts'] as [$date,$branch,$amount]) {
        $forecast->execute([$date,$branches[$branch]['name'],$amount]);
        $forecastsAdded += $forecast->rowCount();
    }
    query("INSERT INTO app_meta (name,value) VALUES ('revision_demo_v7','1')");
    $pdo->commit();
    echo "Applied v7 demo data. Added 1,071 orders and $forecastsAdded missing forecasts.\n";
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, 'v7 demo upgrade stopped: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
