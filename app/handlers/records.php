<?php
// Bound queries used by the dashboard and the two transaction lists.
function selected_day($value=null): string {
    $date=$value ?? date('Y-m-d');
    need(is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/D',$date) && date('Y-m-d',strtotime($date))===$date,'Select a valid date.');
    return $date;
}
function day_range(string $column): string {
    return "($column >= ? AND $column < DATE_ADD(?, INTERVAL 1 DAY))";
}
function filtered_branch(string $column): array {
    [$s,$p]=branch_scope($column);
    $branch=branch_id($_GET['branch']??'all');
    if ($branch!==null) {
        check_branch($branch);
        $s.=" AND $column=?";
        $p[]=$branch;
    }
    return [$s,$p];
}
function order_summaries(array $rows): array {
    if (!$rows) return [];
    $marks=implode(',',array_fill(0,count($rows),'?'));
    $lines=all("SELECT order_id,name,quantity,kind,product_sku,details_json FROM order_items WHERE order_id IN ($marks) ORDER BY id",array_column($rows,'id'));
    $groups=[];
    foreach ($lines as $line) $groups[$line['order_id']][]=$line;
    foreach ($rows as &$row) {
        $items=$groups[$row['id']]??[];
        $main=$items[0]??null;
        foreach ($items as $line) {
            if (in_array($line['kind'],['Service','Bundle','Dry Cleaning','Ironing','Full Service','Self-Service'],true) || str_starts_with($line['product_sku']??'','SRV-')) {
                $main=$line;
                break;
            }
        }
        $row['services']=$main?(float)$main['quantity'].' × '.display_laundry_name($main['name']):'';
        if($main){
            $serviceBase=preg_replace('/\s*[–—]\s*.*$/u','',display_laundry_name($main['name']));
            $matching=array_values(array_filter($items,fn($line)=>preg_replace('/\s*[–—]\s*.*$/u','',display_laundry_name($line['name']))===$serviceBase));
            $types=[];$qty=0;
            foreach($matching as $line){$detail=decode($line['details_json']);if(empty($detail['laundry']))continue;$qty+=(float)$line['quantity'];$types[]=$detail['laundry'].((float)$line['quantity']>1?' × '.(float)$line['quantity']:'');}
            if($types)$row['services']=$qty.' × '.$serviceBase.' ('.implode(' • ',$types).')';
        }
        $row['more']=max(0,count($items)-1);
    }
    unset($row);
    return array_map(function($o){
        $r=transaction_data($o);
        $r['more']=$o['more'];
        return $r;
    },$rows);
}
function order_select(): string {
    return 'SELECT o.*, b.name branch_name, p.method payment_method, p.amount_received, p.reference_no FROM orders o JOIN branches b ON b.id=o.branch_id LEFT JOIN payments p ON p.order_id=o.id ';
}
function records_page(): array {
    [$scope,$params]=filtered_branch('o.branch_id');
    $other=$_GET['other']??'';
    $countKey=$other;
    if ($other!=='') {
        manager();
        need(in_array($other,['refunded','archived'],true),'Unknown record category.');
        $counts = [
            'refunded' => (int)query("SELECT COUNT(*) FROM orders o WHERE $scope AND o.archived=0 AND o.status='refunded'", $params)->fetchColumn(),
            'archived' => (int)query("SELECT COUNT(*) FROM orders o WHERE $scope AND o.archived=1", $params)->fetchColumn()
        ];
        $scope.=$other==='refunded'?" AND o.status='refunded' AND o.archived=0":" AND o.archived=1";
    } else {
        $date=$_GET['date']??date('Y-m-d');
        if ($date!=='') {
            $date=selected_day($date);
            $scope.=' AND '.day_range('o.created_at');
            array_push($params,$date,$date);
        }
        $scope.=" AND o.archived=0 AND o.status IN ('paid','unpaid')";
        $counts=one("SELECT COUNT(*) `all`, COUNT(IF(o.status='paid',1,NULL)) paid, COUNT(IF(o.status='unpaid',1,NULL)) unpaid FROM orders o WHERE $scope",$params);
        $countKey=$status=$_GET['status']??'all';
        if ($status!=='all') {
            need(in_array($status,['paid','unpaid'],true),'Unknown payment status.');
            $scope.=' AND o.status=?';
            $params[]=$status;
        }
    }
    $search=trim($_GET['q']??'');
    if ($search !== '') {
        $alias=one('SELECT o.order_no FROM order_number_aliases a JOIN orders o ON o.id=a.order_id WHERE a.alias=?',[$search]);
        $search=$alias['order_no']??$search;
    }
    foreach (preg_split('/\s+/u',text($search,200),-1,PREG_SPLIT_NO_EMPTY) as $word) {
        $scope.=" AND (CONCAT_WS(' ',o.customer_name,o.order_no,o.cashier_name,o.cashier_code,o.total,CONCAT('₱',FORMAT(o.total,2)),o.status,b.name,p.method,o.refund_reason,o.archive_reason) LIKE ? ESCAPE '!' OR EXISTS(SELECT 1 FROM order_items l WHERE l.order_id=o.id AND CONCAT_WS(' ',l.name,l.quantity,CONCAT(l.quantity,' ×'),l.details_json,IF(JSON_EXTRACT(l.details_json,'$.weight') IS NOT NULL,CONCAT(JSON_UNQUOTE(JSON_EXTRACT(l.details_json,'$.weight')),' kg'),'')) LIKE ? ESCAPE '!'))";
        array_push($params,'%'.search_literal($word).'%','%'.search_literal($word).'%');
    }
    $from=' FROM orders o JOIN branches b ON b.id=o.branch_id LEFT JOIN payments p ON p.order_id=o.id ';
    $total = $search === '' ? (int)$counts[$countKey]
        : (int)query('SELECT COUNT(*)'.$from.'WHERE '.$scope,$params)->fetchColumn();
    $perPage=$other?20:5;
    $page=max(1,min((int)($_GET['page']??1),max(1,(int)ceil($total/$perPage))));
    $offset=($page-1)*$perPage;
    $order=$other==='refunded'?'o.refunded_at':'o.created_at';
    [$rank,$rankParams]=search_order($search,['o.order_no','o.customer_name','o.cashier_name',"(SELECT GROUP_CONCAT(CONCAT_WS(' ',n.name,n.details_json) SEPARATOR ' ') FROM order_items n WHERE n.order_id=o.id)"]);
    $rankedOrder=$search===''?"$order DESC,o.id DESC":"$rank,$order DESC,o.id DESC";
    $orderedParams=array_merge($params,$rankParams);
    if ($other) {
        // The modal fetches full details only when an order is opened.
        // Page through an index first, then join the handful of visible records.
        $filteredFrom = $search === '' ? ' FROM orders o ' : $from;
        $pageIds = "SELECT o.id".($search!==''?", $rank AS search_rank":"").$filteredFrom."WHERE $scope ORDER BY ".($search!==''?"search_rank,":"")."$order DESC,o.id DESC LIMIT $perPage OFFSET $offset";
        $rows = all("SELECT o.order_no AS `order`, o.customer_name AS customer, b.name AS branch,
            DATE(o.created_at) AS date, o.total AS amount, o.status, o.archived
            FROM ($pageIds) selected JOIN orders o ON o.id=selected.id JOIN branches b ON b.id=o.branch_id
            ORDER BY ".($search!==''?"selected.search_rank,":"")."$order DESC,o.id DESC", array_merge($rankParams,$params));
        foreach ($rows as &$row) {
            $row['archived'] = (bool)$row['archived'];
            $row['amount'] = (float)$row['amount'];
        }
        unset($row);
        return ['transactions'=>$rows,'counts'=>$counts,'total'=>$total,'page'=>$page,'perPage'=>$perPage];
    }
    $rows=all(order_select()."WHERE $scope ORDER BY $rankedOrder LIMIT $perPage OFFSET $offset",$orderedParams);
    return ['transactions'=>order_summaries($rows),'counts'=>$counts,'total'=>$total,'page'=>$page,'perPage'=>$perPage];
}
function dashboard_orders(string $day): array {
    [$s,$p]=filtered_branch('o.branch_id');
    $s.=" AND o.archived=0 AND ((o.status='paid' AND ".day_range('COALESCE(o.paid_at,o.created_at)').") OR (o.status='unpaid' AND ".day_range('o.created_at').'))';
    return order_summaries(all(order_select()."WHERE $s ORDER BY o.created_at DESC,o.id DESC",array_merge($p,[$day,$day,$day,$day])));
}
