<?php
function stock_item(int $id,bool $lock=false): ?array {
    $r=one('SELECT s.*,c.name category_name,c.icon_key category_icon,u.name unit_name,b.name branch_name FROM stock_items s JOIN categories c ON c.id=s.category_id JOIN units u ON u.id=s.unit_id JOIN branches b ON b.id=s.branch_id WHERE s.id=?'.($lock?' FOR UPDATE':''),[$id]);
    if($r) {
        check_branch((int)$r['branch_id']);
        foreach(['id','branch_id','category_id','unit_id']as $key)$r[$key]=(int)$r[$key];
        foreach(['quantity','reorder_level']as $key)$r[$key]=(float)$r[$key];
    }
    return $r;
}
function adjust_stock(array $s,float $change,string $reason,?string $details=null,?int $order=null): array {
    $balance=round($s['quantity']+$change,3);
    need($balance>=0,'Not enough stock for '.$s['name'].'.');
    $u=actor();
    query('UPDATE stock_items SET quantity=?,updated_at=NOW() WHERE id=?',[$balance,$s['id']]);
    query('INSERT INTO stock_adjustments(stock_item_id,branch_id,adjusted_by,actor_name,product_name,unit_name,type,quantity_change,reason,reason_details,balance_before,balance_after,created_at,order_id,actor_code) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[$s['id'],$s['branch_id'],$u['id'],full_name($u),$s['name'],$s['unit_name'],$change>=0?'restock':'deduction',$change,$reason,$details,$s['quantity'],$balance,stamp(),$order,$u['user_code']??null]);
    $id=(int)db()->lastInsertId();
    audit('Recorded stock adjustment','Stock adjustment','adjustment',(string)$id,(int)$s['branch_id'],$s['name'].' · '.$reason,[['label'=>'Stock balance','before'=>$s['quantity'],'after'=>$balance]]);
    return one('SELECT * FROM stock_adjustments WHERE id=?',[$id]);
}
function stock_route(string $method,array $parts,array $b): array {
    $u=actor();
    need(in_array($u['role'],['Owner','Admin','Stock Manager'],true),'Stock access required.',403);
    $area=$parts[1]??'lookups';
    $id=(int)($parts[2]??0);
    $action=$parts[3]??'';
    if($area==='lookups') {
        [$s,$p]=branch_scope('id');
        $reasons = [
            ['id' => 1, 'type' => 'restock', 'name' => 'Restock delivery'],
            ['id' => 4, 'type' => 'restock', 'name' => 'Returned stock'],
            ['id' => 5, 'type' => 'restock', 'name' => 'Initial stock'],
            ['id' => 6, 'type' => 'restock', 'name' => 'Correction (add)'],
            ['id' => 7, 'type' => 'deduction', 'name' => 'Used in laundry'],
            ['id' => 8, 'type' => 'deduction', 'name' => 'Issued to customers'],
            ['id' => 2, 'type' => 'deduction', 'name' => 'Damaged item'],
            ['id' => 9, 'type' => 'deduction', 'name' => 'Expired'],
            ['id' => 10, 'type' => 'deduction', 'name' => 'Correction (remove)'],
            ['id' => 3, 'type' => 'all', 'name' => 'Specific'],
        ];
        return [
            'branches' => all('SELECT * FROM branches WHERE '.$s, $p),
            'categories' => all("SELECT * FROM categories ORDER BY FIELD(name,'Detergent','Fabric Conditioner','Packaging','Drinks','Others'),id"),
            'units' => all('SELECT * FROM units'),
            'reasons' => $reasons,
            'current_user' => ['id' => (int)$u['id'], 'name' => full_name($u), 'role' => $u['role']],
        ];
    }
    if($area==='adjustments') {
        [$s,$p]=branch_scope('a.branch_id');
        $sql=' FROM stock_adjustments a JOIN branches b ON b.id=a.branch_id WHERE '.$s;
        if(!empty($_GET['branch_id'])&&$_GET['branch_id']!=='all'){
            $bid=branch_id($_GET['branch_id']);
            check_branch($bid);
            $sql.=' AND a.branch_id=?';
            $p[]=$bid;
        }
        if(!empty($_GET['id'])){
            $sql.=' AND a.id=?';
            $p[]=$_GET['id'];
        }
        if(!empty($_GET['up_to'])){
            $sql.=' AND a.created_at<=?';
            $p[]=$_GET['up_to'].' 23:59:59';
        }
        if(!empty($_GET['q'])){
            $sql.=" AND CONCAT_WS(' ',a.product_name,a.reason,a.reason_details,a.actor_name,a.quantity_change) LIKE ? ESCAPE '!'";
            $p[]='%'.search_literal(text($_GET['q'],200)).'%';
        }
        $counts=['all'=>(int)query('SELECT COUNT(*)'.$sql,$p)->fetchColumn(),'restock'=>0,'deduction'=>0];
        foreach(all('SELECT a.type,COUNT(*) n'.$sql.' GROUP BY a.type',$p)as $r)$counts[$r['type']]=(int)$r['n'];
        if(in_array($_GET['type']??'', ['restock','deduction'],true)){
            $sql.=' AND a.type=?';
            $p[]=$_GET['type'];
        }
        $total=(int)query('SELECT COUNT(*)'.$sql,$p)->fetchColumn();
        $per=max(1,min(100,(int)($_GET['per_page']??8)));
        $offset=(max(1,(int)($_GET['page']??1))-1)*$per;
        [$rank,$rankParams]=search_order(text($_GET['q']??'',200),['a.product_name','a.actor_name']);
        $rows=all('SELECT a.*,b.name branch_name,a.actor_name adjusted_by_name'.$sql." ORDER BY $rank,a.created_at DESC,a.id DESC LIMIT $per OFFSET $offset",array_merge($p,$rankParams));
        return ['rows'=>$rows,'total'=>$total,'counts'=>$counts];
    }
    if($area==='restock-lists'&&$method==='POST') {
        $bid=branch_id($b['branch_id']??'all');
        check_branch($bid);
        query('INSERT INTO restock_lists(branch_id,created_by,notes,created_at) VALUES(?,?,?,NOW())',[$bid,$u['id'],text($b['notes']??'',2000)]);
        $list=(int)db()->lastInsertId();
        foreach($b['items']??[]as $row){
            $s=stock_item((int)$row['stock_item_id']);
            need($s&&!$s['deleted_at']&&(!$bid||$bid===$s['branch_id']),'Invalid restock item.');
            query('INSERT INTO restock_list_items VALUES(?,?,?,?)',[$list,$s['id'],$s['name'],num($row['order_quantity'],'order quantity',0.001)]);
        }
        audit('Created restock list','Restock','restock',(string)$list,$bid);
        return ['id'=>$list];
    }
    need($area==='items','Unknown stock route.',404);
    if($method==='GET') {
        [$s,$p]=branch_scope('s.branch_id');
        $sql='SELECT s.*,c.name category_name,c.icon_key category_icon,u.name unit_name,b.name branch_name FROM stock_items s JOIN categories c ON c.id=s.category_id JOIN units u ON u.id=s.unit_id JOIN branches b ON b.id=s.branch_id WHERE '.$s;
        $sql.=empty($_GET['archived'])?' AND s.deleted_at IS NULL':' AND s.deleted_at IS NOT NULL';
        if(!empty($_GET['branch_id'])&&$_GET['branch_id']!=='all'){
            $bid=branch_id($_GET['branch_id']);
            check_branch($bid);
            $sql.=' AND s.branch_id=?';
            $p[]=$bid;
        }
        return ['items'=>all($sql.' ORDER BY s.name',$p)];
    }
    if(!$id&&$method==='POST') {
        $bid=branch_id($b['branch_id']??null);
        check_branch($bid);
        $ids=$bid?[$bid]:array_column(all('SELECT id FROM branches'),'id');
        $photo=upload_image();
        $created=[];
        foreach($ids as $branch) {
            need(!one('SELECT id FROM stock_items WHERE name=? AND branch_id=? AND deleted_at IS NULL',[text($b['name']),$branch]),'This item already exists at this branch.',409);
            query('INSERT INTO stock_items(name,category_id,unit_id,branch_id,quantity,reorder_level,photo_url) VALUES(?,?,?,?,0,?,?)',[text($b['name']),(int)$b['category_id'],(int)$b['unit_id'],$branch,num($b['reorder_level']??0),$photo]);
            $new=(int)db()->lastInsertId();
            $s=stock_item($new,true);
            if(num($b['quantity']??0)>0)adjust_stock($s,(float)$b['quantity'],'Initial stock');
            audit('Created stock item','Stock','stock',(string)$new,(int)$branch,$s['name']);
            $created[]=stock_item($new);
        }
        return ['items'=>$created];
    }
    $s=stock_item($id,true);
    need((bool)$s,'Stock item not found.',404);
    if($method==='PUT') {
        need(!$s['deleted_at'],'Restore the item before editing.',409);
        $adj=$b['adjustment']??null;
        $change=null;
        $photo=upload_image();
        if($photo===null)$photo=array_key_exists('photo_url',$b)?($b['photo_url']?image_value($b['photo_url']):null):$s['photo_url'];
        query('UPDATE stock_items SET name=?,category_id=?,unit_id=?,reorder_level=?,photo_url=?,updated_at=NOW() WHERE id=?',[text($b['name']),(int)$b['category_id'],(int)$b['unit_id'],num($b['reorder_level']),$photo,$id]);
        if($adj) {
            need(in_array($adj['type']??'', ['restock','deduction'],true),'Invalid adjustment.');
            $change=adjust_stock(stock_item($id,true),num($adj['quantity'],'adjustment quantity',0.001)*($adj['type']==='restock'?1:-1),text($adj['reason']??'Specific',100),text($adj['reason_details']??'',2000));
        }
        audit('Updated stock item','Stock','stock',(string)$id,(int)$s['branch_id'],$b['name']);
        return ['item'=>stock_item($id),'adjustment'=>$change];
    }
    if($action==='restore'&&$method==='POST') {
        need((bool)$s['deleted_at'],'Item is already active.',409);
        query('UPDATE stock_items SET deleted_at=NULL WHERE id=?',[$id]);
        audit('Restored stock item','Stock','stock',(string)$id,(int)$s['branch_id'],$s['name']);
        return ['item'=>stock_item($id)];
    }
    if($method==='DELETE') {
        $purge=$action==='permanent'||$action==='purge'||!empty($_GET['permanent']);
        if($purge){
            need((bool)$s['deleted_at'],'Archive before deleting.',409);
            query('DELETE FROM stock_items WHERE id=?',[$id]);
        }
        else query('UPDATE stock_items SET deleted_at=NOW() WHERE id=?',[$id]);
        audit($purge?'Deleted archived stock item':'Archived stock item','Stock','stock',(string)$id,(int)$s['branch_id'],$s['name']);
        return ['id'=>$id];
    }
    fail(405,'Unsupported stock action.');
}
