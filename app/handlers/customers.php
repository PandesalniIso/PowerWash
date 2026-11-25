<?php
// Customer identities are stable; orders retain their original contact snapshots.
function customer_phone(string $value): string {
    $digits=preg_replace('/\D/','',$value);
    if(strlen($digits)===10 && str_starts_with($digits,'9'))$digits='0'.$digits;
    return strlen($digits)===12 && str_starts_with($digits,'63') ? '0'.substr($digits,2) : $digits;
}
function customer_identity(string $name,string $phone): string {
    $name=trim(preg_replace('/\s+/u',' ',$name));
    $name=function_exists('mb_strtolower')?mb_strtolower($name,'UTF-8'):strtolower(strtr($name,['Ñ'=>'ñ','Á'=>'á','É'=>'é','Í'=>'í','Ó'=>'ó','Ú'=>'ú','Ü'=>'ü']));
    return hash('sha256',$name.'|'.customer_phone($phone));
}
function customer_locality(string $address): ?string {
    // Gazetteer: PSA PSGC, Province of Cavite, plus common spelling variants.
    // A province-only address is deliberately left unidentified.
    $address=strtolower(strtr($address,['ñ'=>'n','Ñ'=>'n','é'=>'e','É'=>'e','í'=>'i','Í'=>'i']));
    $names=[
        'Alfonso'=>['alfonso'],'Amadeo'=>['amadeo'],'Bacoor'=>['bacoor'],
        'Carmona'=>['carmona'],'Cavite City'=>['cavite city','city of cavite'],
        'Dasmariñas'=>['dasmarinas','dasma'],
        'General Emilio Aguinaldo'=>['general emilio aguinaldo','gen emilio aguinaldo','gen. emilio aguinaldo','general aguinaldo','bailen'],
        'General Mariano Alvarez'=>['general mariano alvarez','gen mariano alvarez','gen. mariano alvarez','gma'],
        'General Trias'=>['general trias','gen trias','gen. trias','gentri'],
        'Imus'=>['imus'],'Indang'=>['indang'],'Kawit'=>['kawit'],
        'Magallanes'=>['magallanes'],'Maragondon'=>['maragondon'],
        'Mendez'=>['mendez','mendez nunez','mendez-nunez'],
        'Naic'=>['naic'],'Noveleta'=>['noveleta'],'Rosario'=>['rosario'],
        'Silang'=>['silang'],'Tagaytay'=>['tagaytay'],'Tanza'=>['tanza'],
        'Ternate'=>['ternate'],'Trece Martires'=>['trece martires','trece']
    ];
    $found=null;$last=-1;
    foreach($names as $name=>$aliases) foreach($aliases as $alias){
        $pattern='/(?<![a-z])'.preg_quote($alias,'/').'(?![a-z])(?!\s+(?:st\.?|street|rd\.?|road|avenue)\b)/';
        if(preg_match_all($pattern,$address,$matches,PREG_OFFSET_CAPTURE))foreach($matches[0] as $match){
            if($match[1]>$last){$last=$match[1];$found=$name;}
        }
    }
    return $found;
}
function customers_ready(): void {
    need((bool)one("SELECT value FROM app_meta WHERE name='revision_customers_v6'"),
        'Customer setup is required. Run php tools/upgrade_customers_v6.php.',503);
}
function customer_input(array $b): array {
    $name=text($b['name']??'',200);$phone=text($b['phone']??'',40);
    $email=text($b['email']??'',190);$address=text($b['address']??'',500);
    need($name!==''&&$phone!==''&&$address!=='','Name, phone number and address are required.');
    need((bool)preg_match('/^\+?[0-9 ().-]+$/D',$phone)&&strlen(customer_phone($phone))>=7&&strlen(customer_phone($phone))<=15,'Enter a valid phone number.');
    need($email===''||(bool)filter_var($email,FILTER_VALIDATE_EMAIL),'Enter a valid email address.');
    return [$name,$phone,$email?:null,$address,customer_locality($address),customer_identity($name,$phone)];
}
function customer_create(array $b): array {
    customers_ready();
    [$name,$phone,$email,$address,$locality,$key]=customer_input($b);
    $insert=query('INSERT INTO customers(name,phone,email,address,locality,name_key) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',[$name,$phone,$email,$address,$locality,$key]);
    $created=$insert->rowCount()===1;
    $id=(int)db()->lastInsertId();
    $saved=one('SELECT id,name,phone,email,address,locality,deleted_at FROM customers WHERE id=?',[$id]);
    need(!$saved['deleted_at'],'This customer was removed. Ask an Admin to review the customer record.',409);
    // An exact name/phone match selects the existing identity, without overwriting contacts.
    if($created)audit('Created customer','Customer','customer',(string)$id,actor()['branch_id']?(int)actor()['branch_id']:null,$name);
    return ['customer'=>$saved,'existing'=>!$created];
}
function customer_order_join(): string {
    return ' LEFT JOIN (SELECT customer_id,COUNT(*) total_orders FROM orders GROUP BY customer_id) stats ON stats.customer_id=c.id
        LEFT JOIN orders latest ON latest.id=(SELECT lo.id FROM orders lo WHERE lo.customer_id=c.id ORDER BY lo.created_at DESC,lo.id DESC LIMIT 1)
        LEFT JOIN branches lb ON lb.id=latest.branch_id ';
}
function customer_public(array $c): array {
    $c['id']=(int)$c['id'];$c['version']=(int)($c['version']??1);$c['totalOrders']=(int)($c['total_orders']??0);
    $c['customerCode']='CUS-'.str_pad((string)$c['id'],5,'0',STR_PAD_LEFT);
    unset($c['total_orders'],$c['name_key'],$c['deleted_at']);return $c;
}
function customers_route(string $method,array $parts,array $b): array {
    manager();customers_ready();$id=(int)($parts[1]??0);
    if(!$id&&$method==='POST'){
        $saved=customer_create($b);return $saved;
    }
    if(!$id&&$method==='GET'){
        $scope='c.deleted_at IS NULL';$p=[];$search=text($_GET['q']??'',200);
        foreach(preg_split('/\s+/u',$search,-1,PREG_SPLIT_NO_EMPTY)as $word){
            $scope.=" AND CONCAT_WS(' ',c.id,CONCAT('CUS-',LPAD(c.id,GREATEST(5,CHAR_LENGTH(c.id)),'0')),c.name,c.phone,c.email,c.address,c.locality,lb.name,COALESCE(stats.total_orders,0)) LIKE ? ESCAPE '!'";
            $p[]='%'.search_literal($word).'%';
        }
        $join=customer_order_join();
        $total=(int)query('SELECT COUNT(*) FROM customers c'.$join.' WHERE '.$scope,$p)->fetchColumn();
        $page=max(1,min((int)($_GET['page']??1),max(1,(int)ceil($total/10))));$offset=($page-1)*10;
        [$rank,$rp]=search_order($search,['c.name','c.phone','c.email']);
        $rows=all('SELECT c.*,COALESCE(stats.total_orders,0) total_orders,lb.name latestBranch,latest.created_at latestOrderAt FROM customers c'.$join." WHERE $scope ORDER BY $rank,c.id DESC LIMIT 10 OFFSET $offset",array_merge($p,$rp));
        return ['customers'=>array_map('customer_public',$rows),'total'=>$total,'page'=>$page,'perPage'=>10];
    }
    need($id>0,'Unknown customer action.',405);
    $c=one('SELECT * FROM customers WHERE id=? AND deleted_at IS NULL'.($method==='GET'?'':' FOR UPDATE'),[$id]);
    need((bool)$c,'Customer not found.',404);
    if($method==='GET'){
        $customer=one('SELECT c.*,COALESCE(stats.total_orders,0) total_orders,lb.name latestBranch,latest.created_at latestOrderAt FROM customers c'.customer_order_join().' WHERE c.id=?',[$id]);
        $size=max(1,min(8,(int)($_GET['perPage']??8)));
        $page=max(1,min((int)($_GET['page']??1),max(1,(int)ceil($customer['total_orders']/$size))));$offset=($page-1)*$size;
        $orders=all('SELECT o.order_no,o.created_at,o.paid_at,o.total,o.status,o.archived,b.name branch FROM orders o JOIN branches b ON b.id=o.branch_id WHERE o.customer_id=? ORDER BY o.created_at DESC,o.id DESC LIMIT '.$size.' OFFSET '.$offset,[$id]);
        return ['customer'=>customer_public($customer),'orders'=>$orders,'orderPage'=>$page,'perPage'=>$size];
    }
    need((int)($b['version']??0)===(int)$c['version'],'Customer changed. Reopen the details before saving.',409);
    if($method==='PUT'){
        [$name,$phone,$email,$address,$locality,$key]=customer_input($b);
        need(!one('SELECT id FROM customers WHERE name_key=? AND id<>? AND deleted_at IS NULL',[$key,$id]),'A customer with this name and phone already exists.',409);
        query('UPDATE customers SET name=?,phone=?,email=?,address=?,locality=?,name_key=?,version=version+1 WHERE id=?',[$name,$phone,$email,$address,$locality,$key,$id]);
        audit('Updated customer','Customer','customer',(string)$id,null,$name,changes_between($c,['name'=>$name,'phone'=>$phone,'email'=>$email,'address'=>$address],['name'=>'Name','phone'=>'Phone','email'=>'Email','address'=>'Address']));
        return ['customer'=>customer_public(one('SELECT * FROM customers WHERE id=?',[$id]))];
    }
    if($method==='DELETE'){
        query('UPDATE customers SET deleted_at=NOW(),name_key=NULL,version=version+1 WHERE id=?',[$id]);
        audit('Deleted customer','Customer','customer',(string)$id,null,$c['name'].' removed from customer selection. Recorded orders preserved.');
        return ['id'=>$id];
    }
    fail(405,'Unsupported customer action.');
}
function pos_customer_search(): array {
    customers_ready();$q=text($_GET['q']??'',200);if($q==='')return ['customers'=>[]];
    $bid=branch_id($_GET['branch']??actor()['branch_id']);if($bid!==null)check_branch($bid);
    $p=[];$scope='c.deleted_at IS NULL';
    foreach(preg_split('/\s+/u',$q,-1,PREG_SPLIT_NO_EMPTY)as $word){
        $scope.=" AND CONCAT_WS(' ',c.name,c.phone,c.email,c.address) LIKE ? ESCAPE '!'";$p[]='%'.search_literal($word).'%';
    }
    [$rank,$rp]=search_order($q,['c.name','c.phone','c.email']);
    // Exact identity matches always lead. Broad matches use branch frequency;
    // multi-word/contact queries use text relevance before branch frequency.
    $specific=count(preg_split('/\s+/u',$q,-1,PREG_SPLIT_NO_EMPTY))>1 || str_contains($q,'@') || (bool)preg_match('/[0-9]{4}/',$q);
    $exact="CASE WHEN LOWER(c.name)=LOWER(?) OR c.phone=? OR LOWER(c.email)=LOWER(?) THEN 0 ELSE 1 END";
    $ordering=$specific ? "$rank,COALESCE(visits.total,0) DESC" : "COALESCE(visits.total,0) DESC,$rank";
    $rows=all('SELECT c.id,c.name,c.phone,c.email,c.address,lb.name latestBranch,COALESCE(visits.total,0) branchTransactions FROM customers c
        LEFT JOIN (SELECT customer_id,COUNT(*) total FROM orders WHERE branch_id=? GROUP BY customer_id) visits ON visits.customer_id=c.id
        LEFT JOIN orders latest ON latest.id=(SELECT lo.id FROM orders lo WHERE lo.customer_id=c.id ORDER BY lo.created_at DESC,lo.id DESC LIMIT 1)
        LEFT JOIN branches lb ON lb.id=latest.branch_id WHERE '.$scope.' ORDER BY '.$exact.','.$ordering.',c.name,c.id LIMIT 30',array_merge([$bid],$p,[$q,$q,$q],$rp));
    return ['customers'=>$rows];
}
