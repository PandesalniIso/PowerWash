<?php
require_once __DIR__.'/../app/bootstrap.php';
$message='';
$ok=false;
if($_SERVER['REQUEST_METHOD']==='POST')try{
    need(hash_equals($_SESSION['csrf'],$_POST['csrf']??''),'Refresh the page and try again.',403);
    password_check($_POST['password']??'');
    need($_POST['password']===($_POST['confirm']??''),'Passwords do not match.');
    db()->beginTransaction();
    $t=get_token($_GET['token']??'','reset',true);
    $u=one("SELECT * FROM users WHERE id=? AND status='activated' AND deleted_at IS NULL",[$t['user_id']]);
    need((bool)$u,'Account unavailable.');
    query('UPDATE users SET password_hash=? WHERE id=?',[password_hash($_POST['password'],PASSWORD_DEFAULT),$u['id']]);
    audit('Reset account password','Account','account','account-'.$u['id'],null,'',[],$u);
    db()->commit();
    $message='Password updated. You can sign in.';
    $ok=true;
}
catch(Throwable $e){
    if(db()->inTransaction())db()->rollBack();
    $message=$e instanceof HttpError?$e->getMessage():'The password could not be updated.';
}
?>
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" type="image/png" href="../Assets/powerwash-logo.png">
    <title>Reset password | PowerWash</title><body style="font:16px system-ui;color:#102957;max-width:36rem;margin:12vh auto;padding:24px"><h1>Reset password</h1><p><?=htmlspecialchars($message,ENT_QUOTES,'UTF-8')?></p>
<?php
if(!$ok):?><form method="post"><input type="hidden" name="csrf" value="<?=htmlspecialchars($_SESSION['csrf'])?>"><p><label>New password <input name="password" type="password" minlength="8" required></label></p><p><label>Confirm password <input name="confirm" type="password" required></label></p><button>Save password</button></form><?php
endif;
?>
<p><a href="index.php">Back to sign in</a></p></body></html>
