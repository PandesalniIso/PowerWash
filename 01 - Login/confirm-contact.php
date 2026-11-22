<?php
require_once __DIR__.'/../app/bootstrap.php';
$message='';
try {
    $u=actor();
    $type=$_GET['type']??'';
    need(in_array($type,['email','phone'],true),'Invalid contact type.');
    if($_SERVER['REQUEST_METHOD']==='POST'){
        need(hash_equals($_SESSION['csrf'],$_POST['csrf']??''),'Refresh the page and try again.',403);
        db()->beginTransaction();
        $t=get_token($_GET['token']??'','change-'.$type,true);
        need((int)$t['user_id']===(int)$u['id'],'Sign in with the account requesting this change.',403);
        $v=decode($t['payload_json']);
        if($type==='email')query('UPDATE users SET email=?,email_verified=1 WHERE id=?',[$v['newValue'],$u['id']]);
        else query('UPDATE users SET phone=?,phone_confirmed=1,phone_verified=0 WHERE id=?',[$v['newValue'],$u['id']]);
        audit('Confirmed contact change','Profile','account','account-'.$u['id']);
        db()->commit();
        $message='Contact updated. You can return to your Profile.';
    }
    else get_token($_GET['token']??'','change-'.$type);
}
catch(Throwable $e){
    if(db()->inTransaction())db()->rollBack();
    $message=$e instanceof HttpError?$e->getMessage():'The change could not be saved.';
}
?>
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Confirm contact | PowerWash</title><body style="font:16px system-ui;color:#102957;max-width:36rem;margin:12vh auto;padding:24px"><h1>Confirm contact change</h1>
<p><?=htmlspecialchars($message ?: 'Confirm the contact change you requested.',ENT_QUOTES,'UTF-8')?></p>
<?php
if(!$message):?><form method="post"><input type="hidden" name="csrf" value="<?=htmlspecialchars($_SESSION['csrf'])?>"><button>Confirm change</button></form><?php
endif;
?>
<p><a href="../14%20-%20My%20Profile/profile.php">Return to Profile</a></p></body></html>
