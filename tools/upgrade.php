<?php
// Apply once to an existing PowerWash database. Run from the XAMPP shell.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../app/bootstrap.php';

try {
    $pdo = db();
    $pdo->exec("CREATE TABLE IF NOT EXISTS user_presence (
        session_key CHAR(64) PRIMARY KEY,
        user_id BIGINT NOT NULL,
        seen_at DATETIME NOT NULL,
        INDEX(user_id, seen_at),
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB");
    foreach (['orders'=>'created_at', 'activity_log'=>'occurred_at'] as $table=>$column) {
        $index = 'idx_' . $column;
        if (!one("SELECT INDEX_NAME FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND index_name=?", [$table,$index])) {
            $pdo->exec("CREATE INDEX $index ON $table ($column)");
        }
    }
    $pdo->beginTransaction();
    // Serialize against another upgrade or a catalog save.
    one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    $marker = 'catalog_stock_revision_20261119';
    if (one('SELECT value FROM app_meta WHERE name=? FOR UPDATE', [$marker])) {
        $pdo->rollBack();
        echo "This upgrade has already been applied.\n";
        exit;
    }
    $owner = one("SELECT * FROM users WHERE role='Owner' AND deleted_at IS NULL ORDER BY id LIMIT 1");
    if (!$owner) throw new RuntimeException('The existing Owner account is required.');
    $who = full_name($owner);
    $reason = 'Garment-specific Dry Cleaning services retired.';
    $when = stamp();
    query("INSERT INTO categories(id,name,icon_key) VALUES (2,'Packaging','basket'),(3,'Equipment','package') ON DUPLICATE KEY UPDATE name=VALUES(name),icon_key=VALUES(icon_key)");
    query("UPDATE stock_items SET category_id=2 WHERE category_id=3 AND LOWER(name) REGEXP 'bag|packag|wrap|pouch'");
    // Pick ten existing branch-stock rows, preferring depleted rows and distributing across branches.
    $stocks = all("SELECT s.*,u.name unit_name FROM stock_items s JOIN units u ON u.id=s.unit_id WHERE s.deleted_at IS NULL ORDER BY s.quantity<>0,s.id FOR UPDATE");
    $branches = [];
    foreach ($stocks as $s) $branches[$s['branch_id']][] = $s['id'];
    $empty = [];
    while (count($empty)<min(10,count($stocks))) {
        foreach ($branches as &$ids) {
            if ($ids) $empty[] = array_shift($ids);
            if (count($empty)===10) break;
        }
        unset($ids);
    }
    foreach ($stocks as $s) {
        $quantity = in_array($s['id'],$empty,true) ? 0 : 20;
        if ((float)$s['quantity'] !== (float)$quantity) {
            $change = $quantity - (float)$s['quantity'];
            query("INSERT INTO stock_adjustments(stock_item_id,branch_id,adjusted_by,actor_name,product_name,unit_name,type,quantity_change,reason,reason_details,balance_before,balance_after,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                [$s['id'],$s['branch_id'],$owner['id'],$who,$s['name'],$s['unit_name'],$change>0?'restock':'deduction',$change,'Stock count','Opening balance adjustment',$s['quantity'],$quantity,$when]);
        }
        query("UPDATE stock_items SET quantity=?,reorder_level=5 WHERE id=?",[$quantity,$s['id']]);
    }
    audit('Updated opening stock balances','Stock adjustment','stock',null,null,count($empty).' stock entries at zero. Reorder level set to 5.',[],$owner);
    foreach (all('SELECT * FROM catalog_items FOR UPDATE') as $item) {
        $config = decode($item['config_json']);
        $name = $item['name'];
        $description = $item['description'];
        if ($item['category']==='Add-Ons' && preg_match('/^(.+?)\s*\((\d+(?:\.\d+)?\s*(?:g|kg|ml|l)\b[^()]*)\)$/iu',$name,$m)) {
            $name = trim($m[1]);
            $description = $m[2].' • '.($description ?: 'pcs');
        }
        if (in_array($item['id'],['bundle-full','bundle-self'],true)) {
            $config['bundleKind'] = $item['id']==='bundle-full'?'Full Service':'Self Service';
        }
        $retire = in_array($item['sku'],['SRV-016','SRV-017','SRV-018','SRV-019'],true);
        $archived = $retire || $item['archived'];
        $config = array_replace($config,['name'=>$name,'description'=>$description,'archived'=>$archived]);
        query('UPDATE catalog_items SET name=?,description=?,archived=?,config_json=? WHERE id=?',[$name,$description,(int)$archived,json_encode_safe($config),$item['id']]);
        if ($retire && !$item['archived']) audit('Archived catalog item','Catalog','catalog',$item['id'],null,$name,[],$owner);
    }
    $pdo->exec("CREATE TEMPORARY TABLE retiring_orders(id BIGINT PRIMARY KEY) ENGINE=InnoDB");
    $pdo->exec("INSERT INTO retiring_orders SELECT DISTINCT order_id FROM order_items WHERE product_sku IN ('SRV-016','SRV-017','SRV-018','SRV-019') OR catalog_id IN ('SRV-016','SRV-017','SRV-018','SRV-019')");
    $summary = [];
    foreach (['paid'=>'refunded','unpaid'=>'archived'] as $status=>$action) {
        $title = 'Order '.$action;
        $where = " FROM orders o JOIN retiring_orders r ON r.id=o.id WHERE o.status=?".($status==='unpaid'?' AND o.archived=0':'');
        $summary[$action] = (int)query('SELECT COUNT(*)'.$where,[$status])->fetchColumn();
        query('INSERT INTO activity_log(actor_id,actor_name,branch_id,title,action,source_type,source_ref,description,changes_json,occurred_at) SELECT ?,?,o.branch_id,?,"Transaction","transaction",o.order_no,?,"[]",?'.$where,[$owner['id'],$who,$title,$reason,$when,$status]);
        $set = $status==='paid' ? "o.status='refunded',o.archived=0,o.refunded_at=NOW(),o.refund_reason=?" : "o.archived=1,o.archive_reason=?";
        query("UPDATE orders o JOIN retiring_orders r ON r.id=o.id SET $set,o.version=o.version+1,
            o.activity_json=JSON_ARRAY_INSERT(o.activity_json,'$[0]',JSON_OBJECT('message',?,'actor',?,'time',?))
            WHERE o.status=?".($status==='unpaid'?' AND o.archived=0':''),[$reason,$title.'. '.$reason,$who,$when,$status]);
    }
    // Keep original import provenance in is_import and simulated_time.
    query("UPDATE activity_log a JOIN orders o ON o.order_no=a.source_ref SET a.title='Recorded POS order',
        a.description=CONCAT('Recorded order ',o.order_no,' for ',o.customer_name,'. Order total ₱',FORMAT(o.total,2),'.')
        WHERE a.is_import=1 AND a.source_type='transaction'");
    query("UPDATE app_meta SET value=value+1 WHERE name='catalog_version'");
    query('INSERT INTO app_meta(name,value) VALUES(?,?)',[$marker,json_encode_safe($summary)]);
    $pdo->commit();
    echo "Upgrade complete. Refunded {$summary['refunded']} paid orders and archived {$summary['archived']} unpaid orders.\n";
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR,"Upgrade stopped: ".$e->getMessage()."\n");
    exit(1);
}
