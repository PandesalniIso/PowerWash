<?php
function report_data(?int $bid,string $from,string $to): array {
    check_branch($bid);
    need(preg_match('/^\d{4}-\d{2}-\d{2}$/',$from)&&preg_match('/^\d{4}-\d{2}-\d{2}$/',$to)&&checkdate((int)substr($from,5,2),(int)substr($from,8,2),(int)substr($from,0,4))&&checkdate((int)substr($to,5,2),(int)substr($to,8,2),(int)substr($to,0,4))&&$from<=$to,'Invalid date range.');
    [$s,$p]=branch_scope('o.branch_id');
    $s.=" AND o.status='paid' AND o.archived=0 AND ((o.paid_at>=? AND o.paid_at<DATE_ADD(?, INTERVAL 1 DAY))
        OR (o.paid_at IS NULL AND o.created_at>=? AND o.created_at<DATE_ADD(?, INTERVAL 1 DAY)))";
    $dateOffset=count($p);
    array_push($p,$from,$to,$from,$to);
    if($bid){
        $s.=' AND o.branch_id=?';
        $p[]=$bid;
    }
    $v=one('SELECT COALESCE(SUM(o.total),0) total,COUNT(*) orders FROM orders o WHERE '.$s,$p);
    $total=(float)$v['total'];
    $count=(int)$v['orders'];
    $days=all('SELECT DATE(COALESCE(o.paid_at,o.created_at)) date,SUM(o.total) amount,COUNT(*) orders FROM orders o WHERE '.$s.' GROUP BY date',$p);
    // Group existing spreadsheet SKUs and newly configured loads under the same bundle.
    $grouped=all("SELECT l.kind,l.name,l.catalog_id,pr.kind source_kind,
        CASE WHEN l.kind='Bundle' THEN JSON_UNQUOTE(JSON_EXTRACT(l.details_json,'$.laundry')) END laundry,
        CASE WHEN l.kind='Bundle' THEN JSON_UNQUOTE(JSON_EXTRACT(l.details_json,'$.comfort')) END comfort,
        SUM(l.line_total) amount
        FROM order_items l JOIN orders o ON o.id=l.order_id LEFT JOIN products pr ON pr.sku=l.product_sku
        WHERE $s AND (l.kind IN ('Service','Bundle','Additional Service') OR pr.sku LIKE 'SRV-%' OR pr.kind='Additional Service')
        GROUP BY l.kind,l.name,l.catalog_id,pr.kind,laundry,comfort",$p);
    $groups=[];
    $laundrySales=['Full Service'=>[], 'Self Service'=>[]];
    foreach ($grouped as $line) {
        $name=$line['name'];
        $type=null;
        $bundle=match($line['catalog_id']??'') {
            'bundle-full'=>'Full Service', 'bundle-self'=>'Self Service',
            default=>in_array($line['source_kind'],['Full Service','Self-Service'],true)
                ? str_replace('Self-Service','Self Service',$line['source_kind']) : null
        };
        if ($line['kind']==='Bundle') {
            $bundle??=$name;
            $type=$line['laundry']?:'Unspecified';
            if ($type==='Comforter' && $line['comfort']) $type.=' '.$line['comfort'];
        } elseif ($bundle) {
            $type=str_starts_with($name,'Wash & Dry')?'Mixed Clothes (max 7 kg)':preg_replace('/^.*?\\s[–-]\\s/u','',$name,1);
        }
        $key=$bundle?'bundle:'.($line['catalog_id'] && !in_array($line['catalog_id'],['bundle-full','bundle-self'],true)?$line['catalog_id']:$bundle):'service:'.$name;
        $service=$bundle;
        if ($line['kind']==='Bundle' && !isset($laundrySales[$service ?? ''])) {
            if (preg_match('/^(full|self)[ -]+service\b/i',$name,$match)) {
                $service=strtolower($match[1])==='full'?'Full Service':'Self Service';
            }
        }
        if ($type!==null && isset($laundrySales[$service])) {
            $type=trim(preg_replace('/\s*\(max\s+[^)]+\)/i','',$type));
            $type=preg_replace('/^Comforter\s*[-–—]?\s*(Single|Queen\s*\/\s*Double|King)$/i','Comforter $1',$type);
            $type=preg_replace('/\s*\/\s*/','/',$type);
            $laundrySales[$service][$type]=($laundrySales[$service][$type]??0)+(float)$line['amount'];
        }
        $groups[$key]??=['name'=>$bundle?:$name,'amount'=>0,'types'=>[]];
        $groups[$key]['amount']+=(float)$line['amount'];
        if ($type!==null) $groups[$key]['types'][$type]=($groups[$key]['types'][$type]??0)+(float)$line['amount'];
    }
    $services=array_values($groups);
    usort($services,fn($a,$b)=>($b['amount']<=>$a['amount'])?:strcmp($a['name'],$b['name']));
    foreach ($services as &$service) arsort($service['types']);
    unset($service);
    $customers=all("SELECT o.customer_id customerId,COALESCE(MAX(c.name),MIN(o.customer_name)) name,MAX(c.locality) locality,COUNT(*) orders,SUM(o.total) spent FROM orders o LEFT JOIN customers c ON c.id=o.customer_id WHERE $s GROUP BY o.customer_id,IF(o.customer_id IS NULL,o.customer_name,'') ORDER BY spent DESC LIMIT 100",$p);
    $branches=all("SELECT b.id,b.name,b.municipality,COALESCE(t.total,0) total,COALESCE(t.orders,0) orders
        FROM branches b LEFT JOIN (SELECT o.branch_id,SUM(o.total) total,COUNT(*) orders FROM orders o
        WHERE $s GROUP BY o.branch_id) t ON t.branch_id=b.id".($bid?' WHERE b.id=?':'').' ORDER BY b.name',
        $bid?array_merge($p,[$bid]):$p);
    $first=\Carbon\CarbonImmutable::parse($from, 'Asia/Manila');
    $length=(int)$first->diffInDays(\Carbon\CarbonImmutable::parse($to, 'Asia/Manila'))+1;
    $previousFrom=$first->subDays($length)->format('Y-m-d');
    $previousTo=$first->subDay()->format('Y-m-d');
    $previousParams=$p;
    array_splice($previousParams,$dateOffset,4,[$previousFrom,$previousTo,$previousFrom,$previousTo]);
    $previous=one('SELECT COALESCE(SUM(o.total),0) total,COUNT(*) orders FROM orders o WHERE '.$s,$previousParams);
    $customerCount=one("SELECT COUNT(*) total FROM (SELECT o.customer_id FROM orders o WHERE $s
        GROUP BY o.customer_id,IF(o.customer_id IS NULL,o.customer_name,'')) customers",$p);
    return ['total'=>$total,'orders'=>$count,'average'=>$count?$total/$count:0,'days'=>$days,'services'=>$services,
        'customers'=>$customers,'customerCount'=>(int)$customerCount['total'],'branches'=>$branches,
        'laundrySales'=>$laundrySales,'previous'=>$previous+['from'=>$previousFrom,'to'=>$previousTo]];
}
function sales_data(): array {
    $day=selected_day($_GET['asOf']??null);
    $compare=selected_day($_GET['compare']??date('Y-m-d',strtotime($day.' -1 day')));
    [$scope,$p]=filtered_branch('o.branch_id');
    $paid='COALESCE(o.paid_at,o.created_at)';
    $period=day_range($paid).' OR '.day_range($paid);
    $groups=all("SELECT DATE($paid) day,HOUR($paid) hour,b.name branch,COALESCE(p.method,'Unspecified') method,
        SUM(o.total) amount,SUM(CASE WHEN TIME($paid) BETWEEN '08:00:00' AND '18:00:00' THEN o.total ELSE 0 END) chartAmount,
        COUNT(*) orders FROM orders o JOIN branches b ON b.id=o.branch_id
        LEFT JOIN payments p ON p.order_id=o.id WHERE $scope AND o.status='paid' AND o.archived=0 AND ($period)
        GROUP BY day,hour,b.name,p.method",array_merge($p,[$day,$day,$compare,$compare]));
    $unpaid=one("SELECT COUNT(*) count,COALESCE(SUM(o.total),0) amount FROM orders o
        WHERE $scope AND o.status='unpaid' AND o.archived=0 AND ".day_range('o.created_at'),array_merge($p,[$day,$day]));
    return ['payments'=>$groups, 'unpaid'=>['amount'=>(float)$unpaid['amount'], 'count'=>(int)$unpaid['count']]];
}
function branch_data(string $date): array {
    manager();
    $result=[];
    $previous = date('Y-m-d', strtotime($date.' -1 day'));
    $previousSales = array_column(all("SELECT branch_id,SUM(total) amount FROM orders
        WHERE status='paid' AND archived=0 AND ((paid_at>=? AND paid_at<?) OR (paid_at IS NULL AND created_at>=? AND created_at<?))
        GROUP BY branch_id",[$previous,$date,$previous,$date]), 'amount','branch_id');
    $previousOrders = array_column(all("SELECT branch_id,COUNT(*) amount FROM orders
        WHERE archived=0 AND status<>'refunded' AND created_at>=? AND created_at<? GROUP BY branch_id",[$previous,$date]), 'amount','branch_id');
    foreach(all('SELECT * FROM branches')as $b){
        $r=report_data((int)$b['id'],$date,$date);
        $stocks=all('SELECT s.category_id,c.name,COUNT(*) qty FROM stock_items s JOIN categories c ON c.id=s.category_id WHERE s.branch_id=? AND s.deleted_at IS NULL GROUP BY s.category_id,c.name',[$b['id']]);
        $result[]=['id'=>(string)$b['id'],'name'=>$b['name'],'color'=>['#9fd5f7','#5b7fb5','#bfe3fa','#0a2a5e'][((int)$b['id']-1)%4],'sales'=>$r['total'],'tx'=>(int)query("SELECT COUNT(*) FROM orders WHERE branch_id=? AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY) AND archived=0 AND status<>'refunded'",[$b['id'],$date,$date])->fetchColumn(),'stock'=>(int)query('SELECT COUNT(*) FROM stock_items WHERE branch_id=? AND deleted_at IS NULL',[$b['id']])->fetchColumn(),'low'=>(int)query('SELECT COUNT(*) FROM stock_items WHERE branch_id=? AND deleted_at IS NULL AND quantity<=reorder_level',[$b['id']])->fetchColumn(),'previousSales'=>(float)($previousSales[$b['id']]??0),'previousTx'=>(int)($previousOrders[$b['id']]??0),'services'=>array_map(fn($s)=>['name'=>$s['name'],'sales'=>(float)$s['amount']],$r['services']),'categories'=>$stocks,'lowItems'=>all('SELECT name,quantity,reorder_level FROM stock_items WHERE branch_id=? AND deleted_at IS NULL AND quantity<=reorder_level ORDER BY name',[$b['id']]),'cashiers'=>all('SELECT user_id id,cashier_name name,COUNT(*) orders,SUM(IF(status="paid",total,0)) sales FROM orders WHERE branch_id=? AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY) AND archived=0 AND status<>"refunded" GROUP BY user_id,cashier_name',[$b['id'],$date,$date])];
    }
    return ['date'=>$date,'branches'=>$result];
}
function dashboard_data(): array {
    $role = actor()['role'];
    $orders = $role === 'Stock Manager' ? [] : dashboard_orders(selected_day($_GET['date']??null));
    if (isset($_GET['ordersOnly'])) return ['transactions'=>$orders];
    [$s,$p]=branch_scope('s.branch_id');
    $stocks=all('SELECT s.name n,s.quantity qty,s.reorder_level reorder,u.name unit,b.name b FROM stock_items s JOIN units u ON u.id=s.unit_id JOIN branches b ON b.id=s.branch_id WHERE s.deleted_at IS NULL AND '.$s,$p);
    $adjustments = [];
    if ($role === 'Stock Manager') {
        [$s,$p]=branch_scope('a.branch_id');
        $adjustments=all('SELECT b.name branch,a.product_name product,a.reason action,CONCAT(a.quantity_change," ",a.unit_name) qty,a.created_at `when` FROM stock_adjustments a JOIN branches b ON b.id=a.branch_id WHERE '.$s.' ORDER BY a.id DESC LIMIT 3',$p);
    }
    return ['transactions'=>$orders,'stockItems'=>$stocks,'adjustments'=>$adjustments];
}
