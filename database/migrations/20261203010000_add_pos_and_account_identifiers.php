<?php
declare(strict_types=1);

use Phinx\Migration\AbstractMigration;

final class AddPosAndAccountIdentifiers extends AbstractMigration {
    public function up(): void {
        $input = $this->getInput();
        if ($input && $input->hasOption('dry-run') && $input->getOption('dry-run')) {
            throw new RuntimeException('Use phinx status to review this migration before applying.');
        }
        foreach (['users','orders','activity_log','stock_adjustments'] as $table) {
            if (!$this->hasTable($table)) throw new RuntimeException('Complete the existing PowerWash database setup first.');
        }
        $this->execute("CREATE TABLE IF NOT EXISTS identity_counters (
            scope VARCHAR(64) PRIMARY KEY,last_number BIGINT UNSIGNED NOT NULL DEFAULT 0
        ) ENGINE=InnoDB");
        $this->execute("CREATE TABLE IF NOT EXISTS branch_identifiers (
            branch_id INT PRIMARY KEY,staff_prefix VARCHAR(16) NOT NULL UNIQUE,order_prefix VARCHAR(16) NOT NULL UNIQUE
        ) ENGINE=InnoDB");
        $this->execute("CREATE TABLE IF NOT EXISTS account_codes (
            user_id BIGINT NOT NULL,role VARCHAR(24) NOT NULL,branch_key INT NOT NULL,code VARCHAR(64) NOT NULL UNIQUE,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,role,branch_key)
        ) ENGINE=InnoDB");
        $this->execute("CREATE TABLE IF NOT EXISTS pos_drafts (
            draft_key VARCHAR(100) PRIMARY KEY,user_id BIGINT NOT NULL,branch_id INT NOT NULL,order_no VARCHAR(80) NOT NULL UNIQUE,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,committed_at DATETIME NULL,INDEX(user_id,branch_id)
        ) ENGINE=InnoDB");
        foreach (['users'=>'user_code','orders'=>'cashier_code','activity_log'=>'actor_code','stock_adjustments'=>'actor_code'] as $name=>$column) {
            $table = $this->table($name);
            if (!$table->hasColumn($column)) $table->addColumn($column,'string',['limit'=>64,'null'=>true])->update();
        }
        require_once __DIR__.'/../../app/identity.php';
        $pdo = $this->getAdapter()->getConnection();
        // MySQL DDL commits implicitly. Use a separate transaction for all backfill.
        $pdo->beginTransaction();
        try {
            $prefixes = ['BR-001'=>['BD','BUR'],'BR-002'=>['PD','PAL'],'BR-003'=>['BS','BIG'],'BR-004'=>['SG','SAG']];
            $insert = $pdo->prepare('INSERT INTO branch_identifiers(branch_id,staff_prefix,order_prefix) VALUES (?,?,?) ON DUPLICATE KEY UPDATE branch_id=branch_id');
            foreach ($pdo->query('SELECT id,code FROM branches ORDER BY id')->fetchAll(PDO::FETCH_ASSOC) as $b) {
                [$staff,$order] = $prefixes[$b['code']] ?? ['B'.$b['id'],'B'.$b['id']];
                $insert->execute([$b['id'],$staff,$order]);
            }
            $users = $pdo->query('SELECT * FROM users ORDER BY created_at,id')->fetchAll(PDO::FETCH_ASSOC);
            $update = $pdo->prepare('UPDATE users SET user_code=? WHERE id=?');
            foreach ($users as $u) {
                $code = pw81_user_code($pdo,(int)$u['id'],$u['role'],$u['branch_id'] ? (int)$u['branch_id'] : null);
                $update->execute([$code,$u['id']]);
            }
            // Use recorded event branches when allocating historical staff codes.
            $scopes = $pdo->query("SELECT DISTINCT u.id,u.role,h.branch_id FROM users u JOIN (
                SELECT user_id user_id,branch_id FROM orders WHERE user_id IS NOT NULL
                UNION SELECT actor_id,branch_id FROM activity_log WHERE actor_id IS NOT NULL
                UNION SELECT adjusted_by,branch_id FROM stock_adjustments WHERE adjusted_by IS NOT NULL
            ) h ON h.user_id=u.id WHERE u.role IN ('Cashier','Stock Manager') AND h.branch_id IS NOT NULL ORDER BY u.id,h.branch_id")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($scopes as $s) pw81_user_code($pdo,(int)$s['id'],$s['role'],(int)$s['branch_id']);
            foreach (['orders'=>['cashier_code','user_id'],'activity_log'=>['actor_code','actor_id'],'stock_adjustments'=>['actor_code','adjusted_by']] as $table=>[$column,$userColumn]) {
                $pdo->exec("UPDATE $table h JOIN users u ON u.id=h.$userColumn JOIN account_codes c
                    ON c.user_id=u.id AND c.role=u.role AND c.branch_key=CASE WHEN u.role IN ('Owner','Admin') THEN 0 ELSE h.branch_id END
                    SET h.$column=c.code WHERE h.$column IS NULL");
            }
            $max = (int)$pdo->query('SELECT COALESCE(MAX(id),0) FROM orders')->fetchColumn();
            $q = $pdo->prepare("INSERT INTO identity_counters(scope,last_number) VALUES ('orders',?) ON DUPLICATE KEY UPDATE last_number=GREATEST(last_number,VALUES(last_number))");
            $q->execute([$max]);
            $pdo->commit();
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
    }
    public function down(): void {
        throw new RuntimeException('Restore the pre-V8.1 backup to undo the identifier migration.');
    }
}
