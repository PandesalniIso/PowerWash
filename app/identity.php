<?php
declare(strict_types=1);

// Permanent branch identifiers are stored by the migration. Display-name edits
// therefore do not change existing employee codes or order reservations.
function pw81_next_number(PDO $pdo, string $scope): int {
    $q = $pdo->prepare('INSERT INTO identity_counters(scope,last_number) VALUES (?,LAST_INSERT_ID(1))
        ON DUPLICATE KEY UPDATE last_number=LAST_INSERT_ID(last_number+1)');
    $q->execute([$scope]);
    return (int)$pdo->lastInsertId();
}

function pw81_user_code(PDO $pdo, int $userId, string $role, ?int $branchId): string {
    // All callers hold a transaction. Lock the account before allocating a code.
    $lock = $pdo->prepare('SELECT id FROM users WHERE id=? FOR UPDATE');
    $lock->execute([$userId]);
    if (!$lock->fetchColumn()) throw new RuntimeException('Account does not exist.');
    $branchKey = in_array($role, ['Owner','Admin'], true) ? 0 : ($branchId ?? 0);
    $q = $pdo->prepare('SELECT code FROM account_codes WHERE user_id=? AND role=? AND branch_key=?');
    $q->execute([$userId, $role, $branchKey]);
    $code = $q->fetchColumn();
    if ($code !== false) return $code;
    if ($role === 'Owner') $prefix = 'USR-OWN';
    elseif ($role === 'Admin') $prefix = 'USR-A2';
    else {
        $q = $pdo->prepare('SELECT staff_prefix FROM branch_identifiers WHERE branch_id=?');
        $q->execute([$branchKey]);
        $branchPrefix = $q->fetchColumn();
        if (!$branchPrefix || !in_array($role, ['Cashier','Stock Manager'], true)) {
            throw new RuntimeException('Configure a branch identifier before assigning this account.');
        }
        $prefix = 'USR-'.($role === 'Cashier' ? 'C' : 'S').$branchPrefix.($role === 'Cashier' ? '3' : '4');
    }
    $code = $prefix.pw81_next_number($pdo, $prefix);
    $q = $pdo->prepare('INSERT INTO account_codes(user_id,role,branch_key,code) VALUES (?,?,?,?)');
    $q->execute([$userId, $role, $branchKey, $code]);
    return $code;
}

function pw81_reserve_order(array $body): array {
    $u = actor();
    need(in_array($u['role'], ['Owner','Admin','Cashier'], true), 'POS access required.',403);
    $branch = branch_id($body['branch'] ?? null);
    need($branch !== null, 'Select a branch.');
    check_branch($branch);
    $key = $body['draftKey'] ?? '';
    need(is_string($key) && preg_match('/^[a-zA-Z0-9-]{16,100}$/D', $key) === 1, 'Invalid draft key.');
    // A row lock on the account serializes repeat reservations for this user.
    query('SELECT id FROM users WHERE id=? FOR UPDATE', [$u['id']]);
    $u = actor();
    need(in_array($u['role'], ['Owner','Admin','Cashier'], true), 'POS access required.',403);
    check_branch($branch);
    $draft = one('SELECT * FROM pos_drafts WHERE draft_key=? FOR UPDATE', [$key]);
    if ($draft) {
        need((int)$draft['user_id'] === (int)$u['id'] && (int)$draft['branch_id'] === $branch,
            'This reservation belongs to another account or branch.',409);
        return ['order'=>$draft['order_no'], 'committed'=>(bool)$draft['committed_at']];
    }
    $prefix = one('SELECT order_prefix FROM branch_identifiers WHERE branch_id=?', [$branch]);
    need((bool)$prefix, 'Branch identifier is missing.',409);
    $number = pw81_next_number(db(), 'orders');
    $order = 'WM-'.$prefix['order_prefix'].'-'.str_pad((string)$number,6,'0',STR_PAD_LEFT);
    query('INSERT INTO pos_drafts(draft_key,user_id,branch_id,order_no) VALUES (?,?,?,?)',
        [$key,$u['id'],$branch,$order]);
    return ['order'=>$order, 'committed'=>false];
}

// These POS operations only write transactional database rows. Retry the whole
// operation after a lock conflict, preserving the draft and idempotency keys.
function pw81_retry_pos(callable $operation): array {
    for ($attempt = 0; ; $attempt++) {
        try {
            return $operation();
        } catch (PDOException $error) {
            $driverCode = (int)($error->errorInfo[1] ?? 0);
            if (!in_array($driverCode, [1020,1205,1213], true) || $attempt >= 5) throw $error;
            if (db()->inTransaction()) db()->rollBack();
            usleep(random_int(20000,60000) * ($attempt + 1));
            db()->beginTransaction();
        }
    }
}
