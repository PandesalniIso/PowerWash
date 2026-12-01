<?php

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');

try {
    require_once __DIR__ . '/../../app/bootstrap.php';
    // Every Sales Overview endpoint requires an activated Owner or Admin.
    manager();
    $conn = db();

    // These endpoints only read data; allow parallel chart requests.
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }
} catch (Throwable $e) {
    $status = $e instanceof HttpError ? $e->status : 500;
    http_response_code($status);
    if ($status === 500) {
        error_log($e->__toString());
    }
    echo json_encode([
        'success' => false,
        'message' => $status === 500 ? 'Unable to load sales data.' : $e->getMessage(),
    ]);
    exit;
}
