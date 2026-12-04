<?php
declare(strict_types=1);
use Phinx\Migration\AbstractMigration;

final class ConvertHistoricalOrderNumbers extends AbstractMigration {
    public function up(): void {
        $input = $this->getInput();
        if ($input && $input->hasOption('dry-run') && $input->getOption('dry-run')) {
            throw new RuntimeException('Use phinx status to review this migration.');
        }
        if (!$this->hasTable('branch_identifiers') || !$this->hasTable('pos_drafts')) {
            throw new RuntimeException('Complete the V8.1 identifier migration first.');
        }
        $this->execute("CREATE TABLE IF NOT EXISTS order_number_aliases (
            alias VARCHAR(100) PRIMARY KEY,order_id BIGINT NOT NULL,
            replacement VARCHAR(40) NOT NULL,INDEX(order_id)
        ) ENGINE=InnoDB");
        require_once __DIR__.'/../../app/identity.php';
        $pdo = $this->getAdapter()->getConnection();
        $pdo->beginTransaction();
        try {
            $marker = $pdo->query("SELECT value FROM app_meta WHERE name='revision_order_labels_v811' FOR UPDATE")->fetchColumn();
            if ($marker !== false) { $pdo->commit(); return; }
            $rows = $pdo->query('SELECT o.id,o.order_no,b.order_prefix FROM orders o
                JOIN branch_identifiers b ON b.branch_id=o.branch_id ORDER BY o.id FOR UPDATE')->fetchAll(PDO::FETCH_ASSOC);
            $used = array_fill_keys(array_column($rows,'order_no'),true);
            foreach ($pdo->query('SELECT order_no FROM pos_drafts')->fetchAll(PDO::FETCH_COLUMN) as $reserved) $used[$reserved] = true;
            $insert = $pdo->prepare('INSERT INTO order_number_aliases(alias,order_id,replacement) VALUES (?,?,?)');
            foreach ($rows as $r) {
                $prefix = 'WM-'.$r['order_prefix'].'-';
                if (preg_match('/^'.preg_quote($prefix,'/').'[0-9]{6,}$/D', $r['order_no'])) continue;
                $number = preg_match('/^WM-([0-9]+)$/D',$r['order_no'],$match) ? (int)$match[1] : (int)$r['id'];
                $new = $prefix.str_pad((string)$number,6,'0',STR_PAD_LEFT);
                while (isset($used[$new])) {
                    $new = $prefix.str_pad((string)pw81_next_number($pdo,'orders'),6,'0',STR_PAD_LEFT);
                }
                $used[$new] = true;
                $insert->execute([$r['order_no'],$r['id'],$new]);
            }
            // Join on complete references to avoid changing unrelated text or keys.
            $pdo->exec("UPDATE activity_log l JOIN order_number_aliases a ON a.alias=l.source_ref
                SET l.description=REPLACE(l.description,a.alias,a.replacement),l.source_ref=a.replacement
                WHERE l.source_type='transaction'");
            $pdo->exec('UPDATE stock_adjustments s JOIN order_number_aliases a ON a.alias=s.reason_details
                SET s.reason_details=a.replacement');
            $pdo->exec('UPDATE idempotency_keys k JOIN order_number_aliases a ON a.alias=k.deleted_order_no
                SET k.deleted_order_no=a.replacement');
            $pdo->exec('UPDATE orders o JOIN order_number_aliases a ON a.order_id=o.id AND a.alias=o.order_no
                SET o.order_no=a.replacement');
            $pdo->exec("INSERT INTO app_meta(name,value) VALUES ('revision_order_labels_v811','1')");
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
    }
    public function down(): void {
        throw new RuntimeException('Restore the pre-V8.1.1 database backup to undo historical numbering.');
    }
}
