<?php
declare(strict_types=1);
use Phinx\Migration\AbstractMigration;

final class ExtendDecemberDemo extends AbstractMigration {
    public function up(): void {
        $input = $this->getInput();
        if ($input && $input->hasOption('dry-run') && $input->getOption('dry-run')) {
            throw new RuntimeException('Use phinx status to review pending migrations. This data import requires a transaction.');
        }
        $pdo = $this->getAdapter()->getConnection();
        $ownTransaction = !$pdo->inTransaction();
        if ($ownTransaction) $pdo->beginTransaction();
        try {
            $this->appendDemo($pdo);
            if ($ownTransaction) $pdo->commit();
        } catch (Throwable $error) {
            if ($ownTransaction && $pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
    }

    private function appendDemo(PDO $pdo): void {
        $markers = $pdo->query("SELECT name FROM app_meta WHERE name IN ('catalog_version','revision_demo_v7','revision_demo_v8') ORDER BY name FOR UPDATE")->fetchAll(PDO::FETCH_COLUMN);
        if (in_array('revision_demo_v8',$markers,true)) return;
        if (!in_array('revision_demo_v7',$markers,true)) throw new RuntimeException('This extension requires the v7 demo database. See V8_UPDATE.md.');
        $file = __DIR__.'/../data/december-demo.json';
        if (hash_file('sha256',$file) !== '9b8cdf45d4342e301c29de6e16891b89af08a8ca34abf7fd61c5699c3431e5c4') throw new RuntimeException('Unexpected V8 data file.');
        $dataset = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
        $customers = $pdo->query('SELECT id,name,phone,email,address FROM customers WHERE deleted_at IS NULL')->fetchAll(PDO::FETCH_UNIQUE|PDO::FETCH_ASSOC);
        $branches = $pdo->query('SELECT id,name FROM branches')->fetchAll(PDO::FETCH_KEY_PAIR);
        $staff = [];
        foreach ($pdo->query("SELECT id,branch_id,CONCAT_WS(' ',first_name,NULLIF(middle_name,''),last_name) name FROM users WHERE role='Cashier' AND deleted_at IS NULL") as $user) {
            $staff[$user['branch_id']][strtolower($user['name'])] = $user['id'];
        }
        foreach ($dataset['orders'] as $row) {
            if (!isset($customers[$row['customer']])) throw new RuntimeException('Expected demo customer missing. No orders were imported.');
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
            VALUES (?,?,?,'Recorded POS order','Sale','transaction',?,'Synthetic v8 demonstration order','[]',?,1)");
        $label = $pdo->prepare('UPDATE orders SET order_no=? WHERE id=?');
        foreach ($dataset['orders'] as $index => $r) {
            $c = $customers[$r['customer']];
            $no = 'V8-DEMO-' . ($index + 1);
            $userId = $staff[$r['branch']][strtolower($r['cashier'])] ?? throw new RuntimeException('Expected branch cashier missing.');
            $activity = json_encode([['message'=>'Recorded POS order','actor'=>$r['cashier'],'time'=>$r['when'],'origin'=>'Synthetic v8 demo','importReference'=>$no]]);
            $insertOrder->execute([$no,$r['customer'],$r['branch'],$userId,$c['name'],$c['phone'],$c['email'],$c['address'],$r['cashier'],
                $r['when'],$r['paid_at'],$r['subtotal'],$r['total'],$r['status'],$r['collection'],$r['collection_fee'],$r['return_method'],$r['return_fee'],$activity]);
            $orderId = (int)$pdo->lastInsertId();
            $no = 'WM-'.str_pad((string)$orderId,5,'0',STR_PAD_LEFT);
            $label->execute([$no, $orderId]);
            foreach ($r['items'] as [$sku,$name,$kind,$qty,$price,$total,$type,$laundry,$kg,$size]) {
                $details = array_filter(['bundleKind'=>$type,'laundry'=>$laundry,'weight'=>$kg,'comfort'=>$size], fn($value) => $value !== '');
                $insertItem->execute([$orderId,$sku ?: null,$name,$kind,$qty,$price,$total,json_encode($details)]);
            }
            [$method,$paid,$received,$change,$remaining] = $r['payment'];
            $insertPayment->execute([$orderId,$method === 'Unpaid' ? null : $method,$r['status'],$r['total'],$paid,$received,$change,$remaining,
                $method === 'GCash' ? $no : null,$r['paid_at']]);
            $insertActivity->execute([$userId,$r['cashier'],$r['branch'],$no,$r['when']]);
        }
        $forecast = $pdo->prepare('INSERT INTO sales_forecasts(forecast_date,branch,predicted_sales_php) VALUES (?,?,?) ON DUPLICATE KEY UPDATE predicted_sales_php=IF(predicted_sales_php=?,VALUES(predicted_sales_php),predicted_sales_php)');
        foreach ($dataset['forecasts'] as [$day,$branch,$old,$new]) {
            $forecast->execute([$day,$branches[$branch],$new,$old]);
        }
        $pdo->exec("INSERT INTO app_meta(name,value) VALUES ('revision_demo_v8','1')");
    }
    public function down(): void {
        throw new RuntimeException('Restore the pre-V8 backup to undo this demo import.');
    }
}
