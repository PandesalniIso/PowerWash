<?php
declare(strict_types=1);
use Phinx\Migration\AbstractMigration;

final class AddV9StockManagers extends AbstractMigration {
    public function up(): void {
        $input = $this->getInput();
        if ($input && $input->hasOption('dry-run') && $input->getOption('dry-run')) {
            throw new RuntimeException('Use phinx status to review this migration.');
        }
        foreach (['users','branches','app_meta','account_codes','branch_identifiers','identity_counters'] as $table) {
            if (!$this->hasTable($table)) throw new RuntimeException('Complete the V8.1 migrations first.');
        }
        require_once __DIR__.'/../../app/identity.php';
        $pdo = $this->getAdapter()->getConnection();
        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) $pdo->beginTransaction();
        try {
            $marker = $pdo->query("SELECT value FROM app_meta WHERE name='revision_v9_stock_accounts' FOR UPDATE")->fetchColumn();
            if ($marker !== false) {
                if ($ownsTransaction) $pdo->commit();
                return;
            }
            // Initial credentials are for local demonstration accounts only.
            $accounts = [
            ['Stephen', 'Steven', 'stephen.steven', 'stephen.steven@powerwash.example.test', 'BR-001', '$2y$12$7V3kQE9UDLby48Zznw6gwuKNt49ht157qMwYUdsjJPIsAsk3Yt16m'],
            ['Waco', 'Maco', 'waco.maco', 'waco.maco@powerwash.example.test', 'BR-003', '$2y$12$hEJZBy2kIYhqRSYwbTnlD.IK3suhDL4dditwbzF18D2RJu3uY8wJy'],
            ];
            foreach ($accounts as [$first,$last,$username,$email,$branchCode,$hash]) {
                $q = $pdo->prepare('SELECT id FROM branches WHERE code=?');
                $q->execute([$branchCode]);
                $branchId = $q->fetchColumn();
                if ($branchId === false) throw new RuntimeException('Required demo branch is missing: '.$branchCode);
                $q = $pdo->prepare('SELECT * FROM users WHERE username=? OR email=? FOR UPDATE');
                $q->execute([$username,$email]);
                $existing = $q->fetchAll(PDO::FETCH_ASSOC);
                if ($existing) {
                    if (count($existing) !== 1 || $existing[0]['username'] !== $username || $existing[0]['email'] !== $email
                        || $existing[0]['first_name'] !== $first || $existing[0]['last_name'] !== $last
                        || $existing[0]['role'] !== 'Stock Manager' || (int)$existing[0]['branch_id'] !== (int)$branchId
                        || $existing[0]['deleted_at'] !== null) {
                        throw new RuntimeException('A demo account conflicts with an existing account: '.$username);
                    }
                    // Preserve an existing matching account's password and status.
                    $id = (int)$existing[0]['id'];
                } else {
                    $q = $pdo->prepare("INSERT INTO users(username,first_name,last_name,email,password_hash,role,branch_id,status)
                        VALUES (?,?,?,?,?,'Stock Manager',?,'activated')");
                    $q->execute([$username,$first,$last,$email,$hash,$branchId]);
                    $id = (int)$pdo->lastInsertId();
                }
                $code = pw81_user_code($pdo,$id,'Stock Manager',(int)$branchId);
                $q = $pdo->prepare('UPDATE users SET user_code=? WHERE id=?');
                $q->execute([$code,$id]);
            }
            $pdo->exec("INSERT INTO app_meta(name,value) VALUES ('revision_v9_stock_accounts','1')");
            if ($ownsTransaction) $pdo->commit();
        } catch (Throwable $error) {
            if ($ownsTransaction && $pdo->inTransaction()) $pdo->rollBack();
            throw $error;
        }
    }
    public function down(): void {
        throw new RuntimeException('Restore the pre-V9 backup to undo this migration. Archive demo accounts through Employee Management when no longer needed.');
    }
}
