<?php
// Run once after copying the v6 update; safe to run again. No data reimport.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/upgrade_customers_v6.php';
upgrade_customers_v6();
try {
    foreach(['users'=>['auth_version'=>'INT NOT NULL DEFAULT 1'],
        'idempotency_keys'=>['deleted_order_no'=>'VARCHAR(40) NULL']] as $table=>$columns) {
        foreach($columns as $column=>$type) {
            if(!one('SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?',[$table,$column]))
                db()->exec("ALTER TABLE $table ADD COLUMN $column $type");
        }
    }
    db()->beginTransaction();
    one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    if(!one("SELECT value FROM app_meta WHERE name='revision_v6'")) {
        foreach(all("SELECT * FROM catalog_items WHERE category='Bundle' FOR UPDATE") as $item) {
            $config=decode($item['config_json']);
            if(!array_key_exists('requireReturnMethod',$config)) {
                $config['requireReturnMethod']=($config['bundleKind']??(in_array($item['id'],['bundle-full','item-6'],true)?'Full Service':'Self Service'))==='Full Service';
                query('UPDATE catalog_items SET config_json=? WHERE id=?',[json_encode_safe($config),$item['id']]);
            }
        }
        query("UPDATE app_meta SET value=value+1 WHERE name='catalog_version'");
        query("INSERT INTO app_meta(name,value) VALUES('revision_v6','1')");
    }
    db()->commit();
    echo "PowerWash v6 is ready. Existing orders, accounts, balances and photos preserved.\n";
} catch(Throwable $e) {
    if(db()->inTransaction())db()->rollBack();
    fwrite(STDERR,'v6 upgrade stopped: '.$e->getMessage()."\n");exit(1);
}
