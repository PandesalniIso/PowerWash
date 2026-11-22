<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/../app/bootstrap.php';
try{
    db()->beginTransaction();
    one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    if(one("SELECT value FROM app_meta WHERE name='revision_v5'")){
        db()->rollBack();echo "V5 was already applied.\n";exit;
    }
    $contacts=[];
    foreach(all("SELECT id,email,phone FROM users WHERE deleted_at IS NULL") as $u){
        if(trim($u['email']??'')!=='' || trim($u['phone']??'')!=='')continue;
        $email='staff.'.$u['id'].'@powerwash.example.test';
        $n=0;while(one('SELECT id FROM users WHERE email=?',[$email]))$email='staff.'.$u['id'].'.'.++$n.'@powerwash.example.test';
        query('UPDATE users SET email=? WHERE id=?',[$email,$u['id']]);
        $contacts[$u['id']]=$email;
    }
    $count=0;
    // Synthetic imported weights use the historical limit written in the item name.
    // Original names, quantities, prices, totals, payments and timestamps stay intact.
    foreach(all("SELECT id,name,quantity,details_json FROM order_items WHERE source_line_id IS NOT NULL AND name LIKE '%(max %' ") as $line){
        $detail=decode($line['details_json']);
        if(!empty($detail['weight']) || !empty($detail['configurations']))continue;
        if(!preg_match('/\\(max\\s*([0-9.]+)\\s*kg\\)/i',$line['name'],$match))continue;
        $laundry=trim(preg_replace('/^.*?\\s[–—]\\s/u','',$line['name']));
        $laundry=trim(preg_replace('/\\s*\\(max\\s*[0-9.]+\\s*kg\\)/i','',$laundry));
        if(str_starts_with($laundry,'Wash & Dry'))$laundry='Mixed Clothes';
        $detail['laundry']=$laundry;
        $detail['weight']=(float)$match[1];
        $detail['syntheticWeight']=true;
        $detail['weightBasis']='historical_type_capacity';
        $detail['configurations']=array_fill(0,max(1,(int)$line['quantity']),['laundry'=>$laundry,'weight'=>(float)$match[1],'syntheticWeight'=>true]);
        query('UPDATE order_items SET details_json=? WHERE id=?',[json_encode_safe($detail),$line['id']]);$count++;
    }
    query("INSERT INTO app_meta(name,value) VALUES('v5_demo_contacts',?)",[json_encode_safe($contacts)]);
    query("INSERT INTO app_meta(name,value) VALUES('revision_v5','1')");
    db()->commit();
    echo "V5 applied. Synthetic weight details added to $count imported item rows.\n";
    foreach($contacts as $id=>$email)echo "Account $id login email: $email (existing password retained)\n";
}catch(Throwable $e){if(db()->inTransaction())db()->rollBack();fwrite(STDERR,'V5 stopped: '.$e->getMessage()."\n");exit(1);}
