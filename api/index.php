<?php
ini_set('memory_limit','512M');
require_once __DIR__.'/../app/bootstrap.php';
require_once PW_ROOT.'/app/handlers/catalog.php';
require_once PW_ROOT.'/app/handlers/customers.php';
require_once PW_ROOT.'/app/handlers/stock.php';
require_once PW_ROOT.'/app/handlers/accounts.php';
require_once PW_ROOT.'/app/handlers/orders.php';
require_once PW_ROOT.'/app/handlers/records.php';
require_once PW_ROOT.'/app/handlers/analytics.php';
require_once PW_ROOT.'/app/handlers/activity.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
try {
    $path=rawurldecode(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH));
    $prefix=base_url().'/api/';
    $path=substr($path,strlen($prefix));
    $parts=explode('/',trim($path,'/'));
    $method=$_SERVER['REQUEST_METHOD'];
    if (!str_starts_with($path,'auth/') || in_array($path,['auth/heartbeat','auth/interaction','auth/logout'],true)) actor();
    $body=$_POST;
    need(in_array($method,['GET','POST','PUT','PATCH','DELETE'],true),'Unsupported request method.',405);
    if($method==='GET') {
        $read=in_array($path,['auth/session','profile','employees','catalog','stock/lookups','stock/items','stock/adjustments','transactions','dashboard','sales-activity','reports/lookups','reports/sales','branches/summary','activity-log','pos/catalog','pos/stock','pos/customers','customers'],true) || preg_match('~^(transactions|customers)/[^/]+$~',$path) || preg_match('~^pos/checkouts/[a-zA-Z0-9-]+$~D',$path);
        need((bool)$read,'Use the supported request method.',405);
    }
    if(str_contains($_SERVER['CONTENT_TYPE']??'','application/json')) {
        // Stock edits and catalog saves may carry one base64-encoded photo.
        $imageRequest = $method === 'PUT' && ($path === 'catalog' || preg_match('~^stock/items/[0-9]+$~D', $path));
        $limit = ($imageRequest ? 32 : 8) * 1024 * 1024;
        $raw = file_get_contents('php://input', false, null, 0, $limit + 1);
        need(strlen($raw) <= $limit, 'Request too large.', 413);
        $body=json_decode($raw,true,512,JSON_THROW_ON_ERROR);
        unset($raw);
        need(is_array($body),'Invalid request.');
    }
    if($method==='PUT'&&str_contains($_SERVER['CONTENT_TYPE']??'','multipart/form-data'))fail(415,'Use JSON for stock updates.');
    if(isset($body['adjustment'])&&is_string($body['adjustment']))$body['adjustment']=decode($body['adjustment'],null);
    if(!in_array($method,['GET','HEAD'],true)){
        need(hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']??''),'Invalid form request. Refresh the page.',403);
        db()->beginTransaction();
    }
    if($parts[0]==='auth')need(($parts[1]??'session')==='session'?$method==='GET':$method==='POST','Unsupported authentication method.',405);
    if($parts[0]!=='auth')actor();
    $u=current_user();
    if ($u && $u['status']==='activated' && $path!=='auth/logout') touch_presence($u);
    if ($method==='GET' && session_status()===PHP_SESSION_ACTIVE) session_write_close();
    switch($parts[0]){
        case 'auth':$result=auth_route($method,$parts,$body);
        break;
        case 'employees':$result=employees_route($method,$parts,$body);
        break;
        case 'profile':$result=profile_route($method,$parts,$body);
        break;
        case 'catalog':manager();
        $result=catalog_route($method,$body);
        break;
        case 'stock':$result=stock_route($method,$parts,$body);
        break;
        case 'pos': need(in_array(actor()['role'],['Owner','Admin','Cashier'],true),'POS access required.',403);
        if (($parts[1]??'')==='drafts') {
            need($method==='POST', 'Unsupported reservation method.',405);
            $result=pw81_retry_pos(fn()=>pw81_reserve_order($body));
            break;
        }
        if (($parts[1]??'')==='stock' && $method==='GET') { $result=['stockItems'=>stock_refs()]; break; }
        if(($parts[1]??'')==='checkouts' && $method==='GET') { $result=checkout_status($parts[2]??'');break; }
        if(($parts[1]??'')==='orders'){
            need($method==='POST','Unsupported order method.',405);
            need(in_array($parts[2]??'',['','review'],true),'Unknown checkout action.',404);
            $result=pw81_retry_pos(fn()=>order_route($body,($parts[2]??'')==='review'));
            break;
        }
        if (($parts[1]??'')==='customers' && $method==='GET') {
            $result=pos_customer_search();
            break;
        }
        if(($parts[1]??'')==='customers'&&$method==='POST'){
            $result=customer_create($body);
            break;
        }
        $result=['catalog'=>catalog_read(),'stockItems'=>stock_refs(),'customers'=>[],'supplyCategories'=>['detergent'=>[1],'conditioner'=>[6]],'supplyPerLoad'=>['kg'=>.05,'L'=>.03,'pcs'=>1]];
        break;
        case 'customers':$result=customers_route($method,$parts,$body);
        break;
        case 'transactions':need(in_array(actor()['role'],['Owner','Admin','Cashier'],true),'Transaction access required.',403);
        $result=transactions_route($method,$parts,$body);
        break;
        case 'dashboard':$result=dashboard_data();
        break;
        case 'sales-activity':need(in_array(actor()['role'],['Owner','Admin','Cashier'],true),'Sales access required.',403);
        $result=sales_data();
        break;
        case 'reports':manager();
        $result=($parts[1]??'')==='lookups'?['branches'=>all('SELECT * FROM branches'),'current_user'=>['name'=>full_name(actor()),'role'=>actor()['role']]]:report_data(branch_id($_GET['branch_id']??'all'),$_GET['from']??date('Y-m-d'),$_GET['to']??date('Y-m-d'));
        break;
        case 'branches':$result=branch_data($_GET['date']??date('Y-m-d'));
        break;
        case 'activity-log':$result=activity_data();
        break;
        default:fail(404,'Unknown API route.');
    }
    if(db()->inTransaction())db()->commit();
    $json=json_encode_safe($result);
    if(str_contains($_SERVER['HTTP_ACCEPT_ENCODING']??'','gzip')&&function_exists('gzencode')&&strlen($json)>10000){
        header('Content-Encoding: gzip');
        header('Vary: Accept-Encoding');
        echo gzencode($json,5);
    }
    else echo $json;
}
catch(Throwable $e){
    try {
        if(db()->inTransaction())db()->rollBack();
    }
    catch(Throwable $ignored) {
    }
    $status=$e instanceof HttpError?$e->status:($e instanceof PDOException&&$e->getCode()==='23000'?409:500);
    http_response_code($status);
    error_log($e->__toString());
    echo json_encode(['message'=>$status===500?'Server error. Check database configuration and the PHP error log.':($status===409&&!($e instanceof HttpError)?'This record conflicts with an existing record.':$e->getMessage())]);
}
