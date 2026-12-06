<?php
function invitation(array $u): void {
    need(!empty($u['email']),'An email is required for invitations.');
    $raw=issue_token((int)$u['id'],'invite',[],172800);
    send_message($u['email'],'PowerWash account invitation','Activate your account: '.absolute_url('01%20-%20Login/index.php?invite='.$raw));
}
function can_manage(array $u,array $target): bool {
    return $target['role']!=='Owner' && ($u['role']==='Owner'||($u['role']==='Admin'&&!in_array($target['role'],['Owner','Admin'],true)));
}
function employees_route(string $method,array $parts,array $b): array {
    $u=manager();
    $id=(int)($parts[1]??0);
    $action=$parts[2]??'';
    if($method==='GET')return ['accounts'=>array_map('account',all("SELECT * FROM users WHERE role<>'Owner' AND deleted_at IS NULL"))];
    $target=$id?one('SELECT * FROM users WHERE id=? AND deleted_at IS NULL FOR UPDATE',[$id]):null;
    if($id)need($target&&can_manage($u,$target),'You cannot manage this account.',403);
    if($action==='archive'||$action==='restore') {
        need($method==='POST','Unsupported method.',405);
        if($action==='archive') {
            need($target['status']!=='deactivated','Account already archived.',409);
            query("UPDATE users SET previous_status=status,status='deactivated',auth_version=auth_version+1 WHERE id=?",[$id]);
            query('UPDATE auth_tokens SET used_at=NOW() WHERE user_id=? AND used_at IS NULL',[$id]);
            query('DELETE FROM user_presence WHERE user_id=?',[$id]);
        }
        else {
            need($target['status']==='deactivated','Account is not archived.',409);
            $status=$target['previous_status']==='pending'?'pending':'activated';
            query('UPDATE users SET status=?,previous_status=NULL WHERE id=?',[$status,$id]);
            if($status==='pending')invitation($target);
        }
        audit($action==='archive'?'Archived employee account':'Restored employee account','Account','account','account-'.$id,$target['branch_id']? (int)$target['branch_id']:null,full_name($target));
        return ['account'=>account(one('SELECT * FROM users WHERE id=?',[$id]))];
    }
    if($method==='DELETE') {
        need($target['status']==='deactivated','Archive before deleting.',409);
        query("UPDATE users SET deleted_at=NOW(),email=NULL,phone=NULL,address='',photo_url=NULL,password_hash=?,username=CONCAT('retired-',id) WHERE id=?",[password_hash(bin2hex(random_bytes(32)),PASSWORD_DEFAULT),$id]);
        query('DELETE FROM auth_tokens WHERE user_id=?',[$id]);
        audit('Deleted archived account','Account','account','account-'.$id,$target['branch_id']?(int)$target['branch_id']:null,full_name($target));
        return [];
    }
    need(in_array($method,['POST','PATCH'],true),'Unsupported method.',405);
    $role=$b['role']??($target['role']??'Cashier');
    need(in_array($role,['Admin','Cashier','Stock Manager'],true),'Invalid role.');
    need($u['role']==='Owner'||$role!=='Admin','Only Owner can create Admin accounts.',403);
    $bid=$role==='Admin'?null:branch_id($b['branch']??null);
    need($role==='Admin'||$bid!==null,'Choose a branch.');
    $first=text($b['firstName']??'',100);
    $last=text($b['lastName']??'',100);
    need($first!==''&&$last!=='','First and last names are required.');
    $email=text($b['email']??($target['email']??''),190);
    need(($target && $email==='') || pw_email_valid($email),'Enter a valid email.');
    $phone=text($b['phone']??($target['phone']??''),40);
    if ($phone !== '' && $phone !== ($target['phone'] ?? '')) {
        $phone = pw_phone($phone) ?? '';
        need($phone !== '', 'Invalid phone number.');
    }
    if($target) {
        if($target['email_verified'])need(strcasecmp($email,$target['email']??'')===0,'Verified email cannot be changed here.');
        if($target['phone_verified']||$target['phone_confirmed'])need($phone===($target['phone']??''),'Verified phone cannot be changed here.');
        query('UPDATE users SET first_name=?,middle_name=?,last_name=?,email=?,phone=?,role=?,branch_id=? WHERE id=?',[$first,text($b['middleName']??'',100),$last,$email?:null,$phone?:null,$role,$bid,$id]);
    }
    else {
        $username=strtolower(preg_replace('/[^a-zA-Z0-9.]/','',$first.'.'.$last)).'.'.bin2hex(random_bytes(3));
        query("INSERT INTO users(username,first_name,middle_name,last_name,email,phone,password_hash,role,branch_id,status) VALUES(?,?,?,?,?,?,?,?,?,'pending')",[$username,$first,text($b['middleName']??'',100),$last,$email,$phone,password_hash(bin2hex(random_bytes(32)),PASSWORD_DEFAULT),$role,$bid]);
        $id=(int)db()->lastInsertId();
    }
    $fresh=one('SELECT * FROM users WHERE id=?',[$id]);
    $code = pw81_user_code(db(), $id, $fresh['role'], $fresh['branch_id'] ? (int)$fresh['branch_id'] : null);
    query('UPDATE users SET user_code=? WHERE id=?', [$code, $id]);
    $fresh['user_code'] = $code;
    if(!$target||($target['status']==='pending'&&$target['email']!==$email))invitation($fresh);
    audit(!$target?'Created employee account':'Updated employee account','Account','account','account-'.$id,$bid,full_name($fresh),changes_between($target,$fresh,['first_name'=>'First name','middle_name'=>'Middle name','last_name'=>'Last name','email'=>'Email','phone'=>'Phone','role'=>'Role','branch_id'=>'Branch ID','user_code'=>'User ID']));
    return ['account'=>account($fresh)];
}
function auth_route(string $method,array $parts,array $b): array {
    $action=$parts[1]??'session';
    if($action==='session') {
        $u=current_user();
        return ['user'=>$u&&$u['status']==='activated'?account($u):null,'csrfToken'=>$_SESSION['csrf'],'idleNotice'=>!empty($_SESSION['idle_notice'])];
    }
    if($action==='heartbeat'||$action==='interaction') { actor(); if($action==='interaction') $_SESSION['last_interaction']=time()-min(30,max(0,(int)($b['idleFor']??0))); return ['lastInteraction'=>(int)($_SESSION['last_interaction']??time())]; }
    if($action==='login') {
        $login=strtolower(trim($b['login']??$b['email']??''));
        pw_limit('login', $_SERVER['REMOTE_ADDR'] ?? 'local', 120);
        $bucket=hash('sha256',($_SERVER['REMOTE_ADDR']??'local').'|'.$login);
        $rate=one('SELECT * FROM login_attempts WHERE bucket=?',[$bucket]);
        need(!$rate||(int)$rate['attempts']<10||strtotime($rate['last_attempt'])<time()-900,'Too many attempts. Try again later.',429);
        $phone = pw_phone($login) ?? preg_replace('/[^0-9]/','',$login);
        if (str_starts_with($phone,'63') && strlen($phone)===12) $phone='0'.substr($phone,2);
        $candidates = str_contains($login,'@')
            ? all('SELECT * FROM users WHERE LOWER(email)=? AND deleted_at IS NULL',[$login])
            : (preg_match('/^[+0-9(). -]+$/D',$login) && strlen($phone)>=7 && strlen($phone)<=15 ? all("SELECT * FROM users WHERE REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone,'+',''),' ',''),'-',''),'(',''),')',''),'.','') IN (?,?) AND deleted_at IS NULL",[$phone,'63'.substr($phone,1)]) : []);
        $u=count($candidates)===1?$candidates[0]:null;
        $ok=$u&&password_verify($b['password']??'',$u['password_hash'])&&$u['status']==='activated';
        $portal=$b['portal']??'staff';
        if($u)$ok=$ok && (in_array($u['role'],['Owner','Admin'],true)===($portal==='super_admin'));
        if(!$ok){
            query('INSERT INTO login_attempts VALUES(?,1,NOW()) ON DUPLICATE KEY UPDATE attempts=IF(last_attempt<DATE_SUB(NOW(),INTERVAL 15 MINUTE),1,attempts+1),last_attempt=NOW()',[$bucket]);
            db()->commit();
            fail(401,'Check your portal, credentials and account activation.');
        }
        query('DELETE FROM login_attempts WHERE bucket=?',[$bucket]);
        query('DELETE FROM user_presence WHERE session_key=? OR seen_at<DATE_SUB(NOW(),INTERVAL 1 DAY)',[hash('sha256',session_id())]);
        session_regenerate_id(true);
        unset($_SESSION['idle_notice']);
        $_SESSION['user_id']=(int)$u['id'];
        $_SESSION['auth_version']=(int)$u['auth_version'];
        $_SESSION['started']=time();
        $_SESSION['last_interaction']=time();
        $cookie=session_get_cookie_params();
        setcookie(session_name(),session_id(),['expires'=>!empty($b['remember'])?time()+$GLOBALS['pwConfig']['session_lifetime']:0,'path'=>$cookie['path'],'secure'=>$cookie['secure'],'httponly'=>true,'samesite'=>'Lax']);
        touch_presence($u);
        audit('Logged in','Session','account','account-'.$u['id'],$u['branch_id']?(int)$u['branch_id']:null,'Signed in to PowerWash.',[],$u);
        return ['redirect'=>base_url().'/02%20-%20Dashboard/dashboard.php'];
    }
    if($action==='logout'){
        $u=actor();
        query('DELETE FROM user_presence WHERE session_key=?',[hash('sha256',session_id())]);
        query('UPDATE users SET last_seen=NOW() WHERE id=?',[$u['id']]);
        audit('Logged out','Session','account','account-'.$u['id'],$u['branch_id']?(int)$u['branch_id']:null,'Ended the PowerWash session.');
        $_SESSION=[];
        session_regenerate_id(true);
        return [];
    }
    if($action==='forgot-password') {
        pw_limit('reset', $_SERVER['REMOTE_ADDR'] ?? 'local', 8);
        $email=text($b['email']??'',190);
        $u=one("SELECT * FROM users WHERE email=? AND status='activated' AND deleted_at IS NULL",[$email]);
        if($u){
            $token=issue_token((int)$u['id'],'reset');
            send_message($email,'PowerWash password reset','Reset your password: '.absolute_url('01%20-%20Login/reset-password.php?token='.$token));
        }
        return ['message'=>'If this email belongs to an active account, reset instructions have been prepared.'];
    }
    if($action==='reset-password') {
        password_check($b['password']??'');
        $t=get_token($b['token']??'','reset',true);
        $u=one('SELECT * FROM users WHERE id=?',[$t['user_id']]);
        need($u&&$u['status']==='activated','Account unavailable.');
        query('UPDATE users SET password_hash=?,auth_version=auth_version+1 WHERE id=?',[password_hash($b['password'],PASSWORD_DEFAULT),$u['id']]);
        query('DELETE FROM user_presence WHERE user_id=?',[$u['id']]);
        query('UPDATE auth_tokens SET used_at=NOW() WHERE user_id=? AND used_at IS NULL',[$u['id']]);
        audit('Reset account password','Account','account','account-'.$u['id'],$u['branch_id']?(int)$u['branch_id']:null,'',[],$u);
        return ['message'=>'Password changed.'];
    }
    if($action==='activate') {
        password_check($b['password']??'');
        $t=get_token($b['token']??'','invite',true);
        $u=one('SELECT * FROM users WHERE id=?',[$t['user_id']]);
        need($u&&$u['status']==='pending','Invitation unavailable.');
        $verified=false;
        if(!empty($b['challengeId']))$verified=confirm_phone($b['challengeId'],$b['code']??'',(int)$u['id']);
        query("UPDATE users SET status='activated',email_verified=1,phone_verified=?,password_hash=? WHERE id=?",[(int)$verified,password_hash($b['password'],PASSWORD_DEFAULT),$u['id']]);
        audit('Activated employee account','Account','account','account-'.$u['id'],$u['branch_id']?(int)$u['branch_id']:null,'',[],$u);
        return ['message'=>'Account activated.'];
    }
    if($action==='invitations'&&($parts[2]??'')==='phone-code'){
        $t=get_token($b['token']??'','invite');
        return phone_challenge((int)$t['user_id']);
    }
    fail(404,'Unknown authentication route.');
}
function phone_challenge(int $id): array {
    $u=one('SELECT * FROM users WHERE id=?',[$id]);
    need(!empty($u['phone']),'No phone number is registered.');
    $last=one("SELECT id FROM auth_tokens WHERE user_id=? AND kind='phone-code' AND expires_at>DATE_ADD(NOW(),INTERVAL 9 MINUTE)",[$id]);
    need(!$last,'Please wait before requesting another code.',429);
    $code=(string)random_int(100000,999999);
    $token=issue_token($id,'phone-code',['codeHash'=>password_hash($code,PASSWORD_DEFAULT),'phone'=>$u['phone']],600);
    global $pwConfig;
    need($pwConfig['phone_transport']==='outbox','SMS transport is not configured.',503);
    write_outbox('Phone '.$u['phone'],'PowerWash phone verification','Verification code: '.$code);
    return ['challengeId'=>$token,'phone'=>$u['phone']];
}
function confirm_phone(string $challenge,string $code,int $id): bool {
    pw_limit('verify', (string)$id, 10);
    $t=get_token($challenge,'phone-code');
    need((int)$t['user_id']===$id,'Invalid verification.',403);
    $payload=decode($t['payload_json']);
    $u=one('SELECT phone FROM users WHERE id=?',[$id]);
    need($payload['phone']===$u['phone']&&password_verify($code,$payload['codeHash']),'Invalid verification code.');
    query('UPDATE auth_tokens SET used_at=NOW() WHERE id=?',[$t['id']]);
    return true;
}
function profile_route(string $method,array $parts,array $b): array {
    $u=actor();
    $id=(int)$u['id'];
    $a=$parts[1]??'';
    $sub=$parts[2]??'';
    if($a===''&&$method==='GET') {
        $p=account($u);
        $p+=['fullName'=>full_name($u),'roleLabel'=>$u['role'],'branchLabel'=>$p['branch'],'accessLabel'=>in_array($u['role'],['Owner','Admin'],true)?'Full operational access':'Assigned branch only','memberSince'=>$p['since'],'pendingChanges'=>[]];
        foreach(all("SELECT * FROM auth_tokens WHERE user_id=? AND kind IN ('change-email','change-phone') AND used_at IS NULL AND expires_at>NOW()",[$id])as $t){
            $v=decode($t['payload_json']);
            $p['pendingChanges'][$v['type']]=['newValue'=>$v['newValue'],'expiresAt'=>strtotime($t['expires_at'])*1000];
        }
        return ['profile'=>$p];
    }
    if($a===''&&$method==='PUT') {
        need(text($b['firstName']??'')!==''&&text($b['lastName']??'')!=='','Name is required.');
        query('UPDATE users SET first_name=?,middle_name=?,last_name=?,address=? WHERE id=?',[text($b['firstName'],100),text($b['middleName']??'',100),text($b['lastName'],100),text($b['address']??'',500),$id]);
        audit('Updated account profile','Profile','account','account-'.$id,$u['branch_id']?(int)$u['branch_id']:null,'',changes_between($u,one('SELECT * FROM users WHERE id=?',[$id]),['first_name'=>'First name','middle_name'=>'Middle name','last_name'=>'Last name','address'=>'Address']));
        return profile_route('GET',['profile'],[]);
    }
    if($a==='password'){
        need(password_verify($b['currentPassword']??'',$u['password_hash']),'Current password is incorrect.');
        password_check($b['newPassword']??'');
        need($b['newPassword']===($b['confirmPassword']??''),'Passwords do not match.');
        query('UPDATE users SET password_hash=?,auth_version=auth_version+1 WHERE id=?',[password_hash($b['newPassword'],PASSWORD_DEFAULT),$id]);
        query('DELETE FROM user_presence WHERE user_id=?',[$id]);
        query('UPDATE auth_tokens SET used_at=NOW() WHERE user_id=? AND used_at IS NULL',[$id]);
        $_SESSION['auth_version']=(int)one('SELECT auth_version FROM users WHERE id=?',[$id])['auth_version'];
        session_regenerate_id(true);
        touch_presence(one('SELECT * FROM users WHERE id=?',[$id]));
        audit('Changed account password','Profile','account','account-'.$id);
        return [];
    }
    if($a==='photo'){
        $url=upload_image();
        need((bool)$url,'Select a photo.');
        query('UPDATE users SET photo_url=? WHERE id=?',[$url,$id]);
        audit('Updated profile photo','Profile','account','account-'.$id);
        return ['photoUrl'=>$url];
    }
    if($a==='phone-verification'){
        if($sub==='request')return phone_challenge($id);
        confirm_phone($b['challengeId']??'',$b['code']??'',$id);
        query('UPDATE users SET phone_verified=1 WHERE id=?',[$id]);
        audit('Verified account phone','Profile','account','account-'.$id);
        return [];
    }
    need($a==='contact-change','Unknown profile route.',404);
    $type=$b['type']??'';
    need(in_array($type,['email','phone'],true),'Invalid contact type.');
    if($sub==='authorize'){
        need(($type==='phone'?preg_replace('/[^0-9+]/','',$b['currentValue']??'')===preg_replace('/[^0-9+]/','',$u[$type]??''):strcasecmp($b['currentValue']??'',$u[$type]??'')===0)&&password_verify($b['currentPassword']??'',$u['password_hash']),'Current contact or password is incorrect.');
        return ['authorizationToken'=>issue_token($id,'contact-auth-'.$type,['session'=>session_id()],600)];
    }
    if($sub==='cancel'){
        query('UPDATE auth_tokens SET used_at=NOW() WHERE user_id=? AND kind=? AND used_at IS NULL',[$id,'change-'.$type]);
        audit('Canceled contact change','Profile','account','account-'.$id);
        return [];
    }
    if($sub==='resend'){
        $old=one('SELECT payload_json FROM auth_tokens WHERE user_id=? AND kind=? AND used_at IS NULL ORDER BY id DESC LIMIT 1',[$id,'change-'.$type]);
        need((bool)$old,'No pending change.');
        $v=decode($old['payload_json']);
    }
    else {
        $t=get_token($b['authorizationToken']??'','contact-auth-'.$type,true);
        need((int)$t['user_id']===$id&&decode($t['payload_json'])['session']===session_id(),'Authorization expired.',403);
        $value=text($b['newValue']??'',190);
        need($value!==($u[$type]??''),'Enter a different contact.');
        if($type==='email')need(pw_email_valid($value),'Invalid email.');
        else {
            $value = pw_phone($value) ?? '';
            need($value !== '', 'Invalid phone.');
        }
        $v=['type'=>$type,'newValue'=>$value];
    }
    $token=issue_token($id,'change-'.$type,$v);
    $to=$type==='email'?$v['newValue']:$u['email'];
    need((bool)$to,'A registered email is required.');
    send_message($to,'PowerWash contact change','Confirm your change: '.absolute_url('01%20-%20Login/confirm-contact.php?type='.$type.'&token='.$token));
    audit('Requested contact change','Profile','account','account-'.$id);
    return ['pendingVerification'=>true,'pendingChange'=>['newValue'=>$v['newValue'],'expiresAt'=>(time()+1800)*1000]];
}
