<?php
function transaction_data(array $o,bool $details=false): array {
    $lines=$details?all('SELECT * FROM order_items WHERE order_id=? ORDER BY id',[$o['id']]):[];
    $summary=$o['services']??query("SELECT GROUP_CONCAT(CONCAT(TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM quantity)),' × ',name) SEPARATOR ', ') FROM order_items WHERE order_id=?",[$o['id']])->fetchColumn();
    $p=array_key_exists('payment_method',$o)?['method'=>$o['payment_method'],'amount_received'=>$o['amount_received'],'reference_no'=>$o['reference_no']]:one('SELECT * FROM payments WHERE order_id=?',[$o['id']]);
    $r=['order'=>$o['order_no'],'customer'=>$o['customer_name'],'phone'=>$o['phone']??'','email'=>$o['email']??'','address'=>$o['customer_address']??'','branch'=>$o['branch_name']??one('SELECT name FROM branches WHERE id=?',[$o['branch_id']])['name'],'cashierCode'=>$o['cashier_code']??'','cashier'=>$o['cashier_name'],'date'=>substr($o['created_at'],0,10),'time'=>date('g:i A',strtotime($o['created_at'])),'createdAt'=>iso($o['created_at']),'paidAt'=>iso($o['paid_at']),'amount'=>(float)$o['total'],'status'=>$o['status'],'paymentMethod'=>$p['method']??null,'amountReceived'=>isset($p['amount_received'])?(float)$p['amount_received']:null,'gcashReference'=>$p['reference_no']??'','services'=>$summary?:'','laundryType'=>'','weight'=>'','detergent'=>'','fabricConditioner'=>'','collectionMethod'=>$o['collection_method'],'collectionDetail'=>$o['collection_detail'],'returnMethod'=>$o['return_method'],'returnDetail'=>$o['return_detail'],'collectionFee'=>(float)$o['collection_fee'],'returnFee'=>(float)$o['return_fee'],'archived'=>(bool)$o['archived'],'archiveReason'=>$o['archive_reason'],'refundedAt'=>iso($o['refunded_at']),'refundReason'=>$o['refund_reason'],'receiptIssued'=>(bool)$o['receipt_issued'],'receiptPrints'=>(int)$o['receipt_prints'],'laundryStatus'=>$o['laundry_status'],'version'=>(int)$o['version'],'activity'=>decode($o['activity_json']),'paymentMissing'=>(bool)$o['payment_missing']];
    if($details){
        $r['lines']=array_map(fn($l)=>['itemId'=>$l['catalog_id']??$l['product_sku'],'name'=>$l['name'],'kind'=>$l['kind'],'quantity'=>(float)$l['quantity'],'price'=>(float)$l['unit_price'],'lineTotal'=>(float)$l['line_total']]+decode($l['details_json']),$lines);
        foreach($r['lines']as $l){
            if(!empty($l['laundry'])){
                $r['laundryType']=$l['laundry'];
                $r['weight']=$l['weight']??'';
            }
            if(str_contains($l['name'],'Included Detergent'))$r['detergent']=$l['name'];
        }
    }
    return $r;
}
function order_route(array $b,bool $review=false): array {
    $u=actor();
    query('SELECT id FROM users WHERE id=? FOR UPDATE',[$u['id']]);
    $u=actor();
    need(in_array($u['role'],['Owner','Admin','Cashier'],true),'POS access required.',403);
    $bid=branch_id($b['branch']??null);
    need($bid!==null,'Select a branch.');
    check_branch($bid);
    $draftKey = $b['draftKey'] ?? '';
    need(is_string($draftKey) && preg_match('/^[a-zA-Z0-9-]{16,100}$/D', $draftKey) === 1, 'Reserve an order number before checkout.');
    $reservation = one('SELECT * FROM pos_drafts WHERE draft_key=? FOR UPDATE', [$draftKey]);
    need($reservation && (int)$reservation['user_id'] === (int)$u['id'] && (int)$reservation['branch_id'] === $bid, 'Order reservation does not match this account and branch.', 409);
    $key=$_SERVER['HTTP_IDEMPOTENCY_KEY']??'';
    if(!$review) {
    need(strlen($key)>=16&&strlen($key)<=100,'Missing checkout request key.');
    $hash=hash('sha256',json_encode_safe($b));
    query('INSERT INTO idempotency_keys(request_key,user_id,request_hash) VALUES(?,?,?) ON DUPLICATE KEY UPDATE request_key=request_key',[$key,$u['id'],$hash]);
    $k=one('SELECT * FROM idempotency_keys WHERE request_key=? FOR UPDATE',[$key]);
    need((int)$k['user_id']===(int)$u['id']&&$k['request_hash']===$hash,'Checkout key already used for a different request.',409);
    need(empty($k['deleted_order_no']),'This checkout was already saved and its archived record was deleted. Start a new order.',409);
    if($k['order_id'])return ['transaction'=>transaction_data(one('SELECT * FROM orders WHERE id=?',[$k['order_id']]),true)];
    }
    need(empty($reservation['committed_at']), 'This order number was already used. Start a new order.', 409);
    need(is_array($b['lines']??null)&&count($b['lines'])>0&&count($b['lines'])<=200,'Add at least one item.');
    $prepared=[];
    $uses=[];
    $subtotalMoney=pw_pesos(0);
    $returnRequired=false;
    $branchName=one('SELECT name FROM branches WHERE id=?',[$bid])['name'];
    foreach($b['lines']as $line){
        $id=$line['itemId']??'';
        $i=one('SELECT * FROM catalog_items WHERE id=? AND archived=0 AND enabled=1',[$id]);
        need((bool)$i,'Item is unavailable.');
        $setting=one('SELECT * FROM catalog_branches WHERE item_id=? AND branch_id=?',[$id,$bid]);
        need((bool)$setting,'Item is unavailable at this branch.');
        $quantity=num($line['quantity']??null,'quantity',0.001);
        need($quantity<=10000,'Quantity is too large.');
        $price=$setting['price']??$i['price'];
        $config=decode($i['config_json']);
        if($i['category']==='Bundle'){
            $isFull=($config['bundleKind']??($id==='bundle-full'||$id==='item-6'?'Full Service':'Self Service'))==='Full Service';
            $returnRequired=$returnRequired||!empty($config['requireReturnMethod']);
            $type=one('SELECT * FROM laundry_types WHERE (id=? OR name=?) AND (bundle_id=? OR bundle_id IS NULL) ORDER BY bundle_id DESC LIMIT 1',[$line['laundryTypeId']??'',$line['laundry']??'',$id]);
            need((bool)$type,'Choose a laundry type for this bundle.');
            $rule=one('SELECT * FROM bundle_prices WHERE bundle_id=? AND type_id=? AND branch_id=? AND enabled=1',[$id,$type['id'],$bid]);
            need((bool)$rule,'Laundry type unavailable at this branch.');
            $prices=decode($rule['prices_json'],null);
            if(is_array($prices)){
                $price=$prices[$line['comfort']??'']??null;
                need($price!==null,'Choose a valid comforter size.');
            }
            else{
                $price=$prices;
                $typeConfig=decode($type['config_json']);
                if(($typeConfig['defaultMethod']??'load')!=='load-unlimited'){
                    $weight=num($line['weight']??null,'weight',0.001);
                    need($rule['max_kg']&&$weight<=(float)$rule['max_kg'],'Weight exceeds this laundry type’s maximum.');
                } else { unset($line['weight']); }

            }
            if($isFull)foreach(['detergent'=>1,'conditioner'=>6]as $name=>$category){
                $ref=$line[$name]??'';
                if(!$ref)continue;
                $sid=str_starts_with($ref,'stock:')?(int)substr($ref,6):null;
                if(!$sid){
                    $link=one('SELECT cb.stock_item_id FROM catalog_branches cb WHERE cb.item_id=? AND cb.branch_id=?',[$ref,$bid]);
                    $sid=(int)($link['stock_item_id']??0);
                }
                $s=stock_item((int)$sid,true);
                need($s&&!$s['deleted_at']&&$s['branch_id']===$bid&&(int)$s['category_id']===$category,'Invalid included supply.');
                $line[$name.'Name']=$s['name'];
                $dose=$s['unit_name']==='pcs'?1:($s['unit_name']==='kg'?.05:.03);
                $uses[$sid]=($uses[$sid]??0)+$dose*$quantity;
            }
        }
        else if($setting['stock_item_id']){
            $q=num($setting['stock_quantity'],'stock quantity per sale',0.001);
            $sid=(int)$setting['stock_item_id'];
            $uses[$sid]=($uses[$sid]??0)+$q*$quantity;
        }
        $price=num($price,'price');
        need(abs((float)($line['price']??-1)-$price)<.01,'Price changed. Refresh the catalog.',409);
        $lineMoney=pw_pesos($price)->multipliedBy((string)$quantity, \Brick\Math\RoundingMode::HalfUp);
        $total=(string)$lineMoney->getAmount();
        $subtotalMoney=$subtotalMoney->plus($lineMoney);
        $prepared[]=[$id,$i['sku'],$i['name'],$i['category'],$quantity,$price,$total,$line];
    }
    $collection=$b['collection']??[];
    $return=$b['return']??[];
    need(in_array($collection['method']??'', ['dropoff','pickup','other','none'],true),'Choose a collection method.');
    need(!$returnRequired||in_array($return['method']??'', ['store','delivery','other'],true),'Choose a return method for this bundle.');
    need(($return['method']??'')===''||in_array($return['method'],['store','delivery','other'],true),'Invalid return method.');
    need($collection['method']!=='other'||text($collection['detail']??'',500)!=='','Specify the collection method.');
    need(($return['method']??'')!=='other'||text($return['detail']??'',500)!=='','Specify the return method.');
    $cf=in_array($collection['method'],['pickup','other'],true)?num($collection['fee']??0,'collection fee'):0;
    $rf=in_array($return['method']??'', ['delivery','other'],true)?num($return['fee']??0,'return fee'):0;
    $subtotal=(string)$subtotalMoney->getAmount();
    $totalMoney=$subtotalMoney->plus(pw_pesos($cf))->plus(pw_pesos($rf));
    $total=(string)$totalMoney->getAmount();
    need(pw_pesos($b['expectedTotal']??-1)->isEqualTo($totalMoney),'The total changed. Review the order.',409);
    $payment=$b['payment']??[];
    $status=strtolower($payment['status']??'');
    need(in_array($status,['paid','unpaid'],true),'Invalid payment status.');
    $method=$status==='paid'?($payment['method']??'Cash'):null;
    need(!$method||in_array($method,['Cash','GCash'],true),'Invalid payment method.');
    $received=$status==='paid'?num($payment['received']??0,'amount received'):0;
    need($status!=='paid'||$received>=$total,'Amount received must cover the total.');
    need($method!=='GCash'||text($payment['reference']??'')!=='','Enter the GCash reference.');
    $customer=$b['customer']??null;
    need(is_array($customer)&&!empty($customer['id']),'Select a customer.');
    $customerId = (int)$customer['id'];
    $customer=one('SELECT * FROM customers WHERE id=? AND deleted_at IS NULL FOR UPDATE',[$customerId])
        ?: one('SELECT c.* FROM customer_merges m JOIN customers c ON c.id=m.customer_id WHERE m.old_id=? AND c.deleted_at IS NULL FOR UPDATE',[$customerId]);
    need((bool)$customer,'Customer no longer exists.');
    ksort($uses);
    foreach($uses as $sid=>$amount) {
        $stock=stock_item((int)$sid,true);
        need($stock&&!$stock['deleted_at']&&(int)$stock['branch_id']===$bid,'Stock unavailable.');
        need((float)$stock['quantity']+0.000001 >= $amount,'Insufficient stock. Review the order.',409);
    }
    if($review)return ['reviewed'=>true,'total'=>(float)$total,'customer'=>['name'=>$customer['name'],'phone'=>$customer['phone'],'email'=>$customer['email'],'address'=>$customer['address']]];
    $when=stamp();
    $no=$reservation['order_no'];
    query('INSERT INTO orders(order_no,customer_id,branch_id,user_id,customer_name,phone,email,customer_address,cashier_name,created_at,paid_at,subtotal,total,status,collection_method,collection_detail,collection_fee,return_method,return_detail,return_fee,activity_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[$no,$customer['id'],$bid,$u['id'],$customer['name'],$customer['phone'],$customer['email'],$customer['address'],full_name($u),$when,$status==='paid'?$when:null,$subtotal,$total,$status,$collection['method'],text($collection['detail']??'',500),$cf,$return['method']??'',text($return['detail']??'',500),$rf,'[]']);
    $order=(int)db()->lastInsertId();
    
    query('UPDATE orders SET cashier_code=? WHERE id=?',[$u['user_code'],$order]);
    query('UPDATE pos_drafts SET committed_at=NOW() WHERE draft_key=?',[$draftKey]);
    foreach($prepared as [$id,$sku,$name,$kind,$q,$price,$lineTotal,$line])query('INSERT INTO order_items(order_id,product_sku,catalog_id,name,kind,quantity,unit_price,line_total,details_json) VALUES(?,?,?,?,?,?,?,?,?)',[$order,$sku,$id,$name,$kind,$q,$price,$lineTotal,json_encode_safe($line)]);
    ksort($uses);
    foreach($uses as $sid=>$q){
        $s=stock_item((int)$sid,true);
        need($s&&!$s['deleted_at']&&$s['branch_id']===$bid,'Stock unavailable.');
        adjust_stock($s,-$q,'POS order',$no,$order);
    }
    query('INSERT INTO payments(order_id,method,status,amount_due,amount_paid,amount_received,change_amount,outstanding,reference_no,paid_at) VALUES(?,?,?,?,?,?,?,?,?,?)',[$order,$method,$status,$total,$status==='paid'?$total:0,$status==='paid'?$received:null,$status==='paid'?(string)pw_pesos($received)->minus($totalMoney)->getAmount():null,$status==='paid'?0:$total,$payment['reference']??'',$status==='paid'?$when:null]);
    $activity = [['message'=>'Order processed · '.ucfirst($status), 'actor'=>full_name($u), 'actorCode'=>$u['user_code'],
        'time'=>date('M j, Y g:i A',strtotime($when))]];
    query('UPDATE orders SET activity_json=? WHERE id=?',[json_encode_safe($activity),$order]);
    query('UPDATE idempotency_keys SET order_id=? WHERE request_key=?',[$order,$key]);
    audit('Completed POS transaction','Sale','transaction',$no,$bid,'Recorded order '.$no.' for '.$customer['name'].'. Total ₱'.number_format((float)$total,2).'. '.ucfirst($status).'.');
    return ['transaction'=>transaction_data(one('SELECT * FROM orders WHERE id=?',[$order]),true)];
}
function transactions_route(string $method,array $parts,array $b): array {
    actor();
    $no=$parts[1]??null;
    if(!$no)return records_page();
    $alias=one('SELECT o.order_no FROM order_number_aliases a JOIN orders o ON o.id=a.order_id WHERE a.alias=?',[$no]);
    $no=$alias['order_no']??$no;
    $o=one('SELECT * FROM orders WHERE order_no=? FOR UPDATE',[$no]);
    need((bool)$o,'Transaction not found.',404);
    check_branch((int)$o['branch_id']);
    if($method==='GET')return ['transaction'=>transaction_data($o,true)];
    need($method==='POST','Unsupported method.',405);
    need((int)($b['version']??0)===(int)$o['version'],'Record changed. Refresh it first.',409);
    $action=$parts[2]??'';
    $message='';
    if($action==='delete') {
        manager();
        need((bool)$o['archived'],'Only archived records can be deleted.',409);
        $reason=text($b['reason']??'',2000);
        need($reason!=='','A deletion reason is required.');
        need(($b['confirmOrder']??'')===$no,'Confirm the order number before deleting.');
        // Keep an audit trail and inventory ledger, but remove the archived order.
        query('UPDATE idempotency_keys SET deleted_order_no=?,order_id=NULL WHERE order_id=?',[$no,$o['id']]);
        query('UPDATE stock_adjustments SET order_id=NULL WHERE order_id=?',[$o['id']]);
        query('DELETE FROM payments WHERE order_id=?',[$o['id']]);
        query('DELETE FROM order_items WHERE order_id=?',[$o['id']]);
        query('DELETE FROM orders WHERE id=?',[$o['id']]);
        audit('Deleted archived transaction','Transaction','transaction',$no,(int)$o['branch_id'],
            $reason.' · '.$o['customer_name'].' · '.ucfirst($o['status']).' · ₱'.number_format((float)$o['total'],2).'. Inventory unchanged.');
        return ['deleted'=>true,'order'=>$no];
    }
    if($action==='payment'){
        need(!$o['archived'],'Restore this archived order before accepting payment.',409);
        need($o['status']==='unpaid','This order is already settled.',409);
        $method=$b['method']??'';
        need(in_array($method,['Cash','GCash'],true),'Invalid payment method.');
        $received=num($b['received']??0);
        need($received>=(float)$o['total'],'Insufficient payment.');
        need($method!=='GCash'||text($b['reference']??'')!=='','Enter GCash reference.');
        query("UPDATE orders SET status='paid',paid_at=NOW(),payment_missing=0 WHERE id=?",[$o['id']]);
        query("INSERT INTO payments(order_id,method,status,amount_due,amount_paid,amount_received,change_amount,outstanding,reference_no,paid_at) VALUES(?,?,'paid',?,?,?,?,0,?,NOW()) ON DUPLICATE KEY UPDATE method=VALUES(method),status='paid',amount_paid=VALUES(amount_paid),amount_received=VALUES(amount_received),change_amount=VALUES(change_amount),outstanding=0,reference_no=VALUES(reference_no),paid_at=NOW()",[$o['id'],$method,$o['total'],$o['total'],$received,(string)pw_pesos($received)->minus(pw_pesos($o['total']))->getAmount(),$b['reference']??'']);
        $message='Payment recorded';
    }
    elseif($action==='refund'){
        manager();
        need($o['status']==='paid'&&!$o['archived'],'Only active paid orders can be refunded.',409);
        need(text($b['reason']??'',2000)!=='','Refund reason required.');
        query("UPDATE orders SET status='refunded',refunded_at=NOW(),refund_reason=? WHERE id=?",[$b['reason'],$o['id']]);
        $message='Transaction refunded. Inventory unchanged';
    }
    elseif($action==='archive'||$action==='restore'){
        manager();
        need(($action==='archive'&&!$o['archived']&&$o['status']!=='refunded')||($action==='restore'&&$o['archived']),'Invalid record state.',409);
        need(text($b['reason']??'',2000)!=='','Reason required.');
        query('UPDATE orders SET archived=?,archive_reason=? WHERE id=?',[(int)($action==='archive'),$b['reason'],$o['id']]);
        $message=$action==='archive'?'Record archived':'Record restored';
    }
    elseif($action==='receipt-attempt'){
        query('UPDATE orders SET receipt_issued=1,receipt_prints=receipt_prints+1 WHERE id=?',[$o['id']]);
        $message='Receipt print dialog opened';
    }
    else fail(404,'Unknown transaction action.');
    $activity=decode($o['activity_json']);
    array_unshift($activity,['message'=>$message,'actor'=>full_name(actor()),'actorCode'=>actor()['user_code'],'time'=>date('M j, Y g:i A')]);
    query('UPDATE orders SET activity_json=?,version=version+1 WHERE id=?',[json_encode_safe($activity),$o['id']]);
    audit($message,'Transaction','transaction',$no,(int)$o['branch_id'],text($b['reason']??'',2000));
    return ['transaction'=>transaction_data(one('SELECT * FROM orders WHERE id=?',[$o['id']]),true)];
}

function checkout_status(string $key): array {
    $u=actor();
    need(strlen($key)>=16&&strlen($key)<=100,'Invalid checkout key.');
    $saved=one('SELECT * FROM idempotency_keys WHERE request_key=?',[$key]);
    if(!$saved)return ['state'=>'not_saved'];
    need((int)$saved['user_id']===(int)$u['id'],'This checkout belongs to another account.',403);
    if(!empty($saved['deleted_order_no']))return ['state'=>'deleted','order'=>$saved['deleted_order_no']];
    if(!$saved['order_id'])return ['state'=>'unknown'];
    $order=one('SELECT * FROM orders WHERE id=?',[$saved['order_id']]);
    need((bool)$order,'Checkout receipt unavailable.',409);
    check_branch((int)$order['branch_id']);
    return ['state'=>'saved','transaction'=>transaction_data($order,true)];
}
