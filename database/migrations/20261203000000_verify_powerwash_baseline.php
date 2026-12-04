<?php
declare(strict_types=1);
use Phinx\Migration\AbstractMigration;

final class VerifyPowerwashBaseline extends AbstractMigration {
    public function up(): void {
        if (!$this->hasTable('app_meta') || !$this->hasTable('sales_forecasts') ||
            count($this->fetchAll("SELECT name FROM app_meta WHERE name IN ('revision_v6','revision_customers_v6')")) !== 2) {
            throw new RuntimeException('Complete the existing v6 and forecast table setup first. See V8_UPDATE.md.');
        }
    }
    public function down(): void {
        // The baseline only verifies existing tables.
    }
}
