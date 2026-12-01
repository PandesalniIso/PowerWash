<?php

/**
 * PowerWash Database Upgrade
 * Creates the sales_forecasts table if it does not exist.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Please run this upgrade using the command line.");
}

require_once __DIR__ . '/../app/bootstrap.php';

try {
    // Use the existing PowerWash database connection.
    $conn = db();

    $sql = "
        CREATE TABLE IF NOT EXISTS sales_forecasts (
            id INT(11) NOT NULL AUTO_INCREMENT,
            forecast_date DATE NOT NULL,
            branch VARCHAR(100) NOT NULL,
            predicted_sales_php DECIMAL(12,2) NOT NULL,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY unique_branch_date (forecast_date, branch)
        ) ENGINE=InnoDB
          DEFAULT CHARSET=utf8mb4
          COLLATE=utf8mb4_unicode_ci
    ";

    $conn->exec($sql);

    // Verify that the table exists.
    $check = $conn->query("SHOW TABLES LIKE 'sales_forecasts'");

    if ($check && $check->rowCount() > 0) {
        echo "\nSUCCESS: sales_forecasts table is ready.\n";
        echo "Database upgrade completed.\n";
    } else {
        throw new RuntimeException(
            "The sales_forecasts table could not be verified."
        );
    }

} catch (Throwable $error) {
    echo "\nDATABASE UPGRADE FAILED:\n";
    echo $error->getMessage() . "\n";
    exit(1);
}