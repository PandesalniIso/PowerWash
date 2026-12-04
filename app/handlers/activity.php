<?php
function activity_event(array $a, array $typeNames): array {
    $sessionEvent = $a['action'] === 'Session' || in_array($a['title'], ['Logged in','Logged out','Logged out after inactivity'], true);
    $ref = $sessionEvent ? null : $a['source_ref'];
    $availability = $ref ? 'unavailable' : 'none';
    $url=null;
    $routes=[
        'transaction'=>['11 - Transaction Records/transac_his.php','order'],
        'customer'=>['15 - Customer Management/customers.php','customer'],
        'catalog'=>['09 - Item Management/item_management.php','item'],
        'stock'=>['07 - Stock Management/stock-management.php','item'],
        'account'=>['10 - Employee Management/employee.php','account'],
        'adjustment'=>['07 - Stock Management/adjustment-history.php','adjustment']
    ];
    if ($ref && isset($routes[$a['source_type']])) {
        [$path,$key]=$routes[$a['source_type']];
        $target=$ref;
        $exists=match ($a['source_type']) {
            'transaction'=>one('SELECT id FROM orders WHERE order_no=?',[$ref]),
            'customer'=>one('SELECT id,deleted_at FROM customers WHERE id=?',[(int)$ref]) ?: one('SELECT c.id,c.deleted_at FROM customer_merges m JOIN customers c ON c.id=m.customer_id WHERE m.old_id=?',[(int)$ref]),
            'catalog'=>one('SELECT id FROM catalog_items WHERE id=?',[$ref]),
            'stock'=>one('SELECT id,deleted_at FROM stock_items WHERE id=?',[$ref]),
            'adjustment'=>one('SELECT id FROM stock_adjustments WHERE id=?',[$ref]),
            'account'=>one('SELECT id,role,deleted_at FROM users WHERE id=?',[(int)str_replace('account-','',$ref)])
        };
        $availability = $exists ? 'available' : 'deleted';
        if ($exists && in_array($a['source_type'],['account','customer'],true) && !empty($exists['deleted_at'])) {
            $availability = 'deleted';
            $exists = null;
        }
        if ($exists && $a['source_type']==='account') {
            $target=$exists['id'];
            if ((int)$target===(int)actor()['id']) $path='14 - My Profile/profile.php';
            elseif ($exists['role']==='Owner') { $exists=null; $availability='unavailable'; }
        }
        if ($exists && $a['source_type']==='customer') $target=$exists['id'];
        if ($exists) $url=base_url().'/'.str_replace(' ','%20',$path).'?'.$key.'='.rawurlencode((string)$target).(!empty($exists['deleted_at'])?'&archived=1':'');
    }
    if ($ref && !isset($routes[$a['source_type']])) {
        $exists = match ($a['source_type']) {
            'restock'=>one('SELECT id FROM restock_lists WHERE id=?',[$ref]),
            'customer'=>one('SELECT id FROM customers WHERE id=?',[$ref]) ?: one('SELECT customer_id FROM customer_merges WHERE old_id=?',[$ref]),
            default=>true
        };
        $availability = $exists ? 'unavailable' : 'deleted';
    }
    $changes=[];
    foreach (decode($a['changes_json']) as $change) {
        $before=$change['before']??null;
        $after=$change['after']??null;
        foreach (['before','after'] as $key) {
            $v=$$key;
            if (is_string($v) && preg_match('/^\s*[\[{]/',$v)) {
                $decoded=json_decode($v,true);
                if (is_array($decoded)) $$key=$decoded;
            }
        }
        array_push($changes,...field_changes($change['label']??'Change',$before,$after,$typeNames));
    }
    return ['id'=>'ACT-'.$a['id'],'kind'=>'user','actorId'=>'account-'.$a['actor_id'],'actorCode'=>$a['actor_code']??'','actorName'=>$a['actor_name'],'branch'=>$a['branch_name']?:'All Branches','timestamp'=>iso($a['occurred_at']),'title'=>$a['title'],'action'=>$a['action'],'sourceRef'=>$ref,'description'=>$a['description']??'','changes'=>$changes,'originalRecordUrl'=>$url,'originalRecordState'=>$availability,'isImport'=>(bool)$a['is_import']];
}
function activity_data(): array {
    manager();
    $day=selected_day($_GET['date']??null);
    [$scope,$p]=filtered_branch('a.branch_id');
    $scope.=' AND '.day_range('a.occurred_at');
    array_push($p,$day,$day);
    $user=$_GET['user']??'';
    if ($user!=='') {
        $scope.=' AND a.actor_id=?';
        $p[]=(int)str_replace('account-','',$user);
    }
    $from=' FROM activity_log a LEFT JOIN users u ON u.id=a.actor_id LEFT JOIN branches b ON b.id=a.branch_id ';
    foreach (preg_split('/\s+/u',text($_GET['q']??'',200),-1,PREG_SPLIT_NO_EMPTY) as $term) {
        $scope.=" AND CONCAT_WS(' ',CONCAT('ACT-',a.id),a.actor_name,a.actor_code,u.first_name,u.middle_name,u.last_name,u.role,b.name,a.title,a.action,a.description,a.source_ref) LIKE ? ESCAPE '!'";
        $p[]='%'.search_literal($term).'%';
    }
    $query=text($_GET['q']??'',200);
    [$personRank,$personParams]=search_order($query,["CONCAT_WS(' ',u.first_name,NULLIF(u.middle_name,''),u.last_name)", 'a.actor_name']);
    [$eventRank,$eventParams]=search_order($query,$user!==''?['a.title',"CONCAT('ACT-',a.id)", 'a.source_ref']:['a.actor_name','a.title',"CONCAT('ACT-',a.id)"]);
    $users=[];
    foreach(all('SELECT u.*,b.name branch_name FROM users u LEFT JOIN branches b ON b.id=u.branch_id ORDER BY u.id') as $u) {
        $users[$u['id']]=['id'=>'account-'.$u['id'],'name'=>full_name($u),'role'=>$u['role'],'branch'=>$u['branch_name']?:'All Branches','initials'=>substr($u['first_name'],0,1).substr($u['last_name'],0,1)];
    }
    $page=max(1,(int)($_GET['page']??1));
    if (($_GET['view']??'grid')==='grid' && !$user) {
        $groups=all("SELECT a.actor_id,COUNT(*) qty,MAX(a.occurred_at) last_at,MIN($personRank) search_rank $from WHERE $scope GROUP BY a.actor_id ORDER BY search_rank,a.actor_id",array_merge($personParams,$p));
        $total=count($groups);
        $page=min($page,max(1,(int)ceil($total/9)));
        $cards=[];
        foreach(array_slice($groups,($page-1)*9,9) as $g) {
            if (!isset($users[$g['actor_id']])) continue;
            $latest=one("SELECT a.title $from WHERE $scope AND a.actor_id=? AND a.occurred_at=? ORDER BY a.id DESC LIMIT 1",array_merge($p,[$g['actor_id'],$g['last_at']]));
            $cards[]=$users[$g['actor_id']]+['count'=>(int)$g['qty'],'latest'=>['timestamp'=>iso($g['last_at']),'title'=>$latest['title']]];
        }
        return ['users'=>$cards,'events'=>[],'total'=>$total,'page'=>$page];
    }
    $total=(int)query("SELECT COUNT(*) $from WHERE $scope",$p)->fetchColumn();
    $size=$user?max(1,min(20,(int)($_GET['perPage']??20))):10;
    $page=min($page,max(1,(int)ceil($total/$size)));
    $offset=($page-1)*$size;
    $rows=all("SELECT a.*,b.name branch_name $from WHERE $scope ORDER BY $eventRank,a.occurred_at DESC,a.id DESC LIMIT $size OFFSET $offset",array_merge($p,$eventParams));
    $types=array_column(all('SELECT id,name FROM laundry_types'),'name','id');
    return ['users'=>array_values($users),'events'=>array_map(fn($r)=>activity_event($r,$types),$rows),'total'=>$total,'page'=>$page,'perPage'=>$size];
}
