<?php
// Add customer management without reimporting orders or changing their snapshots.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/../app/bootstrap.php';
require_once __DIR__.'/../app/handlers/customers.php';
function upgrade_customers_v6(): void {
try{
    foreach(['deleted_at'=>'DATETIME NULL','version'=>'INT NOT NULL DEFAULT 1','locality'=>'VARCHAR(80) NULL']as $column=>$type){
        if(!one('SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name="customers" AND column_name=?',[$column]))db()->exec("ALTER TABLE customers ADD COLUMN $column $type");
    }
    need((bool)one('SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name="customers" AND column_name="name_key"'),'Apply the existing v4.5 and v5 upgrades first.');
    if(!one('SELECT INDEX_NAME FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name="orders" AND index_name="customer_latest_order"'))db()->exec('CREATE INDEX customer_latest_order ON orders(customer_id,created_at,id)');
    db()->beginTransaction();
    one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    if(one("SELECT value FROM app_meta WHERE name='revision_customers_v6'")){
        db()->rollBack();echo "Customer Management is already up to date.\n";return;
    }
    $rows=all('SELECT id,name,phone,address,deleted_at FROM customers ORDER BY id FOR UPDATE');
    query('UPDATE customers SET name_key=NULL');
    foreach($rows as $c)query('UPDATE customers SET name_key=?,locality=? WHERE id=?',[$c['deleted_at']?null:customer_identity($c['name'],$c['phone']??''),customer_locality($c['address']??''),$c['id']]);
    query("INSERT INTO app_meta(name,value) VALUES('revision_customers_v6','1')");
    db()->commit();echo "Customer Management enabled. Customer IDs and recorded orders preserved.\n";
}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();fwrite(STDERR,'Customer upgrade stopped: '.$e->getMessage()."\n");exit(1);}

}
if(realpath($_SERVER["SCRIPT_FILENAME"]??"")===__FILE__)upgrade_customers_v6();
