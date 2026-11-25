<?php
function catalog_read(): array {
    $items=[];
    foreach(all('SELECT * FROM catalog_items') as $r) {
        $i=decode($r['config_json']);
        $i['requireReturnMethod']=(bool)($i['requireReturnMethod']??(($i['bundleKind']??(in_array($r['id'],['bundle-full','item-6'],true)?'Full Service':'Self Service'))==='Full Service'));
        $i=array_replace($i,['id'=>$r['id'],'name'=>$r['name'],'category'=>$r['category'],'subcategory'=>$r['subcategory']??'','price'=>$r['price']===null?null:(float)$r['price'],'description'=>$r['description'],'image'=>$r['image']??'','enabled'=>(bool)$r['enabled'],'archived'=>(bool)$r['archived']]);
        $items[]=$i;
    }
    return ['version'=>(int)(one("SELECT value FROM app_meta WHERE name='catalog_version'")['value']??1),'nextId'=>(int)(one("SELECT value FROM app_meta WHERE name='catalog_next_id'")['value']??1000),'items'=>$items,'laundryTypes'=>array_map(fn($r)=>decode($r['config_json']),all('SELECT config_json FROM laundry_types'))];
}
function stock_refs(): array {
    [$where,$p]=branch_scope('s.branch_id');
    return all("SELECT s.id,s.name,s.photo_url,s.category_id,c.name category_name,s.branch_id,b.name branch,u.name unit,s.quantity,s.reorder_level FROM stock_items s JOIN categories c ON c.id=s.category_id JOIN branches b ON b.id=s.branch_id JOIN units u ON u.id=s.unit_id WHERE s.deleted_at IS NULL AND $where",$p);
}
function catalog_route(string $method,array $body): array {
    if ($method==='GET') return ['catalog'=>catalog_read(),'stockItems'=>stock_refs()];
    manager();
    need($method==='PUT','Unsupported method.',405);
    $locked=one("SELECT value FROM app_meta WHERE name='catalog_version' FOR UPDATE");
    need((int)$locked['value']===(int)($body['version']??0),'The catalog changed. Refresh before saving.',409);
    if(isset($body['typeSettings'])) return laundry_settings($body);
    $c=$body['catalog']??null;
    need(is_array($c)&&is_array($c['items']??null)&&is_array($c['laundryTypes']??null),'Invalid catalog.');
    $old=catalog_read();
    $oldItems=array_column($old['items'],null,'id');
    $ids=[];
    foreach($c['items'] as &$i) {
        $id=text($i['id']??'',80);
        need($id!==''&&!isset($ids[$id]),'Duplicate or missing item ID.');
        $ids[$id]=true;
        need(in_array($i['category']??'', ['Service','Bundle','Add-Ons'],true),'Invalid item category.');
        need(text($i['name']??'')!=='','Item name is required.');
        if($i['category']==='Bundle') {
            $i['requireReturnMethod']=(bool)($i['requireReturnMethod']??$oldItems[$id]['requireReturnMethod']??false);
        }
        if ($i['category']!=='Bundle') num($i['price']??null,'price');
        if (isset($oldItems[$id]) && $oldItems[$id]==$i) continue;
        if (isset($oldItems[$id]) && !empty($i['enabled']) && empty($oldItems[$id]['enabled'])) {
            $linked = [];
            foreach ($i['branches']??[] as $branch) {
                $link = $i['branchSettings'][$branch]??[];
                if (!empty($link['stockLink'])) $linked[] = $link;
            }
            if ($linked) {
                $available = false;
                foreach ($linked as $link) {
                    $stock = one('SELECT quantity FROM stock_items WHERE id=? AND deleted_at IS NULL FOR UPDATE', [$link['stockLink']]);
                    $available = $available || ($stock && (float)$stock['quantity'] >= max(.001,(float)($link['stockQuantity']??1)));
                }
                need($available, 'Restock this item before enabling it.', 409);
            }
        }
        $i['image']=image_value($i['image']??'');
        if (isset($oldItems[$id]) && ($oldItems[$id]['archived']||!$oldItems[$id]['enabled']) && ($i['name']!==$oldItems[$id]['name'] || (float)($i['price']??0)!==(float)($oldItems[$id]['price']??0))) fail(409,'Enable this item before editing.');
        query('INSERT INTO catalog_items(id,name,category,subcategory,price,description,image,enabled,archived,config_json) VALUES(?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),category=VALUES(category),subcategory=VALUES(subcategory),price=VALUES(price),description=VALUES(description),image=VALUES(image),enabled=VALUES(enabled),archived=VALUES(archived),config_json=VALUES(config_json)',[$id,$i['name'],$i['category'],$i['subcategory']??null,$i['price']??null,$i['description']??'',$i['image'],(int)!empty($i['enabled']),(int)!empty($i['archived']),json_encode_safe($i)]);
        query('DELETE FROM catalog_branches WHERE item_id=?',[$id]);
        foreach($i['branches']??[] as $branch) {
            $bid=branch_id($branch);
            need($bid!==null,'Select a branch.');
            $setting=$i['branchSettings'][$branch]??[];
            $stockId=$setting['stockLink']??null;
            if ($stockId) need((bool)one('SELECT id FROM stock_items WHERE id=? AND branch_id=? AND deleted_at IS NULL',[$stockId,$bid]),'Choose active stock from the same branch.');
            $qty=num($setting['stockQuantity']??0);
            $price=$setting['price']??$i['branchPrices'][$branch]??null;
            if($price!==null)num($price,'branch price');
            query('INSERT INTO catalog_branches VALUES(?,?,?,?,?)',[$id,$bid,$price,$stockId?:null,$qty]);
        }
        $previous=$oldItems[$id]??null;
        $changes=changes_between($previous,$i,['name'=>'Name','image'=>'Photo','price'=>'Price','description'=>'Description','enabled'=>'Enabled','archived'=>'Archived','branches'=>'Branches','branchPrices'=>'Branch prices','branchSettings'=>'Branch settings','pricing'=>'Laundry pricing','requireReturnMethod'=>'Require return method'],array_column($c['laundryTypes'],'name','id'));
        if (!$previous || $changes) audit(!$previous?'Created catalog item':(!empty($i['archived'])&&!$previous['archived']?'Archived catalog item':(!$i['archived']&&$previous['archived']?'Restored catalog item':'Updated catalog item')),'Catalog','catalog',$id,null,$i['name'],$previous?$changes:[]);
    }
    unset($i);
    query('DELETE FROM bundle_prices');
    $typeIds=[];
    foreach($c['laundryTypes'] as $t) {
        $id=text($t['id'],80);
        need(!isset($typeIds[$id]),'Duplicate laundry type.');
        $typeIds[$id]=true;
        if(!empty($t['bundleId']))need(isset($ids[$t['bundleId']]),'Laundry type has an unknown bundle.');
        query('INSERT INTO laundry_types VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE bundle_id=VALUES(bundle_id),name=VALUES(name),config_json=VALUES(config_json)',[$id,$t['bundleId']??null,text($t['name'],100),json_encode_safe($t)]);
    }
    foreach($c['items'] as $i) foreach($i['pricing']??[] as $tid=>$rule) {
        $type=one('SELECT * FROM laundry_types WHERE id=?',[$tid]);
        need((bool)$type && (!$type['bundle_id']||$type['bundle_id']===$i['id']),'Laundry type belongs to another bundle.');
        foreach($i['branches']??[] as $branch) {
            $prices=$rule['byBranch'][$branch]??null;
            if($prices===null)continue;
            foreach(is_array($prices)?$prices:[$prices]as $price)num($price,'laundry price');
            $typeConfig=decode($type['config_json']);
            $capacity=$typeConfig['capacity'][$branch]??null;
            query('INSERT INTO bundle_prices VALUES(?,?,?,?,?,?)',[$i['id'],$tid,branch_id($branch),$capacity,(int)!in_array($branch,$rule['disabledBranches']??[],true),json_encode_safe($prices)]);
        }
    }
    foreach($oldItems as $id=>$i) if(!isset($ids[$id])) {
        need((bool)$i['archived'],'Archive an item before deleting it.');
        query('DELETE FROM catalog_items WHERE id=?',[$id]);
        audit('Deleted archived catalog item','Catalog','catalog',$id,null,$i['name']);
    }
    foreach(all('SELECT id FROM laundry_types')as $t)if(!isset($typeIds[$t['id']])) query('DELETE FROM laundry_types WHERE id=?',[$t['id']]);
    query("UPDATE app_meta SET value=? WHERE name='catalog_next_id'",[(int)$c['nextId']]);
    query("UPDATE app_meta SET value=value+1 WHERE name='catalog_version'");
    return ['catalog'=>catalog_read()];
}

function laundry_settings(array $body): array {
    $input=$body['typeSettings'];
    $bundleId=text($body['bundleId']??'',80);
    $bundle=one("SELECT * FROM catalog_items WHERE id=? AND category='Bundle' AND archived=0 AND enabled=1 FOR UPDATE",[$bundleId]);
    need((bool)$bundle,'Enable the bundle before editing its laundry types.');
    $id=text($input['id']??'',80);
    need(preg_match('/^[a-zA-Z0-9_-]+$/D',$id),'Invalid laundry type.');
    $old=one('SELECT * FROM laundry_types WHERE id=?',[$id]);
    need(!$old || $old['bundle_id']===$bundleId,'Laundry type belongs to another bundle.',409);
    $config=decode($bundle['config_json']);
    if(!empty($body['deleteType'])) {
        unset($config['pricing'][$id]);
        query('DELETE FROM bundle_prices WHERE bundle_id=? AND type_id=?',[$bundleId,$id]);
        query('DELETE FROM laundry_types WHERE id=?',[$id]);
        audit('Deleted laundry type','Catalog','catalog',$bundleId,null,$old['name']??$input['name']??'');
    } else {
        $name=text($input['name']??'',100);
        need($name!=='','Laundry type name is required.');
        need(!one('SELECT id FROM laundry_types WHERE bundle_id=? AND LOWER(name)=LOWER(?) AND id<>?',[$bundleId,$name,$id]),'That laundry type already exists.');
        $method=$input['defaultMethod']??'load';
        need(in_array($method,['load','load-unlimited','size'],true),'Choose a pricing setup.');
        $variants=array_values(array_unique(array_map(fn($v)=>text($v,60),$input['variants']??[])));
        if($method==='size')need(count($variants)>0&&count($variants)<=10&&!in_array('',$variants,true),'Enter between 1 and 10 distinct size names.');
        $type=$old?decode($old['config_json']):$input;
        $type=array_replace($type,['id'=>$id,'bundleId'=>$bundleId,'name'=>$name,'defaultMethod'=>$method,'variants'=>$variants]);
        $type['capacity']=$type['capacity']??[];
        query('INSERT INTO laundry_types VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),config_json=VALUES(config_json)',[$id,$bundleId,$name,json_encode_safe($type)]);
        if(isset($config['pricing'][$id])){
            $rule=&$config['pricing'][$id];$rule['method']=$method;
            foreach($rule['byBranch']??[] as $branch=>$amount){
                $base=is_array($amount)?(float)(array_values($amount)[0]??0):$amount;
                $value=$method==='size'?array_combine($variants,array_map(fn($variant)=>is_array($amount)?($amount[$variant]??$base):$base,$variants)):$base;
                $rule['byBranch'][$branch]=$value;
                query('UPDATE bundle_prices SET prices_json=?,max_kg=? WHERE bundle_id=? AND type_id=? AND branch_id=?',[json_encode_safe($value),$method==='load-unlimited'?null:($type['capacity'][$branch]??null),$bundleId,$id,branch_id($branch)]);
            }
            unset($rule);
        }
        audit($old?'Updated laundry type':'Created laundry type','Catalog','catalog',$bundleId,null,$name,$old?changes_between(decode($old['config_json']),$type,['name'=>'Name','defaultMethod'=>'Pricing setup','variants'=>'Variants']):[]);
        if(preg_match('/^type-(\d+)$/',$id,$match))query("UPDATE app_meta SET value=GREATEST(CAST(value AS UNSIGNED),?) WHERE name='catalog_next_id'",[(int)$match[1]]);
    }
    query('UPDATE catalog_items SET config_json=? WHERE id=?',[json_encode_safe($config),$bundleId]);
    query("UPDATE app_meta SET value=value+1 WHERE name='catalog_version'");
    return ['catalog'=>catalog_read()];
}
