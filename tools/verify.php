<?php
// Run immediately after installation: php tools/verify.php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../app/bootstrap.php';
$checks = [ ['Imported transactions', "SELECT COUNT(*) FROM orders WHERE source_id IS NOT NULL", 55708], ['Imported line items', "SELECT COUNT(*) FROM order_items WHERE source_line_id IS NOT NULL", 193380], ['Imported payments', "SELECT COUNT(*) FROM payments WHERE source_json IS NOT NULL", 54339], ['Preserved source rows', "SELECT COUNT(*) FROM source_rows", 313457], ['Imported activity entries', "SELECT COUNT(*) FROM activity_log WHERE is_import=1", 55708], ['Initial accounts Activated', "SELECT COUNT(*) FROM users WHERE id<=10 AND status='activated' AND deleted_at IS NULL", 10], ['Missing source payment records', "SELECT COUNT(*) FROM import_issues WHERE code='PAYMENT_MISSING'", 1369], ['Subtotal differences preserved', "SELECT COUNT(*) FROM import_issues WHERE code='LINE_SUBTOTAL_MISMATCH'", 62], ['Original transaction total', "SELECT SUM(total) FROM orders WHERE source_id IS NOT NULL", 21963675], ['Historical times within 08:00-18:00', "SELECT COUNT(*) FROM orders WHERE source_id IS NOT NULL AND (TIME(created_at)<'08:00:00' OR TIME(created_at)>'18:00:00')", 0], ['Orphan order items', "SELECT COUNT(*) FROM order_items l LEFT JOIN orders o ON o.id=l.order_id WHERE o.id IS NULL", 0], ];
$failed = false;
try {
    foreach ($checks as [$name, $sql, $expected]) {
        $value = query($sql)->fetchColumn();
        $pass = (float)$value === (float)$expected;
        echo ($pass ? 'PASS ' : 'FAIL ') . $name . ': ' . $value . ' (expected ' . $expected . ")\n";
        $failed = $failed || !$pass;
    }
}
catch (Throwable $e) {
    fwrite(STDERR, 'Verification stopped: ' . $e->getMessage() . "\n");
    exit(1);
}
echo "These are installation checks. Subsequent edits/refunds can change operational counts and totals.\n";
exit($failed ? 1 : 0);
