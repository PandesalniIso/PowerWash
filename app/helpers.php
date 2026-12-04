<?php
class HttpError extends RuntimeException {
    public int $status;
    function __construct(int $status,string $message) {
        parent::__construct($message);
        $this->status=$status;
    }
}
function fail(int $status,string $message): never {
    throw new HttpError($status,$message);
}
function need(bool $ok,string $message,int $status=422): void {
    if (!$ok) fail($status,$message);
}
function json_encode_safe($value): string {
    return json_encode($value,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
}
function decode(?string $value,$default=[]) {
    return $value ? json_decode($value,true,512,JSON_THROW_ON_ERROR) : $default;
}
function current_user(): ?array {
    $u=empty($_SESSION['user_id']) ? null : one('SELECT * FROM users WHERE id=? AND deleted_at IS NULL',[$_SESSION['user_id']]);
    return $u && (int)($_SESSION['auth_version']??0)===(int)($u['auth_version']??1) ? $u : null;
}
function actor(): array {
    $u=current_user();
    need($u && $u['status']==='activated','Please sign in again.',401);
    return $u;
}
function manager(): array {
    $u=actor();
    need(in_array($u['role'],['Owner','Admin'],true),'Management access required.',403);
    return $u;
}
function branch_id($name): ?int {
    if (!$name || in_array(strtolower((string)$name),['all','all branches'],true)) return null;
    $b=is_numeric($name)?one('SELECT id FROM branches WHERE id=?',[$name]):one('SELECT id FROM branches WHERE name=?',[$name]);
    need((bool)$b,'Unknown branch.');
    return (int)$b['id'];
}
function check_branch(?int $id): void {
    $u=actor();
    need(in_array($u['role'],['Owner','Admin'],true) || ($id!==null && (int)$u['branch_id']===$id),'This branch is outside your access.',403);
}
function branch_scope(string $column='branch_id'): array {
    $u=actor();
    return in_array($u['role'],['Owner','Admin'],true)?['1=1',[]]:["$column=?",[(int)$u['branch_id']]];
}
function stamp(): string {
    return date('Y-m-d H:i:s');
}
function iso(?string $value): ?string {
    return $value ? str_replace(' ','T',$value).'+08:00' : null;
}
function full_name(array $u): string {
    return implode(' ',array_filter([$u['first_name'],$u['middle_name'],$u['last_name']],fn($v)=>$v!==''));
}
function account(array $u): array {
    $branch=$u['branch_id'] ? one('SELECT name FROM branches WHERE id=?',[$u['branch_id']])['name'] : 'All Branches';
    $recent=one("SELECT title,occurred_at FROM activity_log WHERE actor_id=? AND is_import=0 ORDER BY occurred_at DESC,id DESC LIMIT 1",[$u['id']]);
    $present=(bool)one("SELECT user_id FROM user_presence WHERE user_id=? AND seen_at>=DATE_SUB(NOW(),INTERVAL 60 SECOND) LIMIT 1",[$u['id']]);
    return ['id'=>(int)$u['id'],'userCode'=>$u['user_code']??'','username'=>$u['username'],'firstName'=>$u['first_name'],'middleName'=>$u['middle_name'],'lastName'=>$u['last_name'],'name'=>full_name($u),'email'=>$u['email']??'','phone'=>$u['phone']??'','role'=>$u['role'],'branch'=>$branch,'status'=>$u['status'],'previousStatus'=>$u['previous_status'],'emailVerified'=>(bool)$u['email_verified'],'phoneVerified'=>(bool)$u['phone_verified'],'phoneConfirmedByUser'=>(bool)$u['phone_confirmed'],'since'=>substr($u['created_at'],0,10),'online'=>$u['status']==='activated' && $present,'last'=>$u['last_seen'] ?: 'Never','activity'=>$recent?[['t'=>$recent['title'],'w'=>date('M j, Y',strtotime($recent['occurred_at']))]]:[],'address'=>$u['address'],'photoUrl'=>$u['photo_url']];
}
function audit(string $title,string $action,string $type,?string $ref,?int $branch=null,string $description='',array $changes=[],?array $user=null): void {
    $u=$user ?: actor();
    query('INSERT INTO activity_log(actor_id,actor_name,branch_id,title,action,source_type,source_ref,description,changes_json,occurred_at,actor_code) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[$u['id'],full_name($u),$branch,$title,$action,$type,$ref,$description,json_encode_safe($changes),stamp(),$u['user_code']??null]);
}
function field_changes(string $label,$old,$new,array $names=[]): array {
    if ($old===$new || (is_numeric($old)&&is_numeric($new)&&(float)$old===(float)$new)) return [];
    if (is_array($old)||is_array($new)) {
        $a=is_array($old)?$old:[];
        $b=is_array($new)?$new:[];
        if (array_is_list($a)&&array_is_list($b)) {
            sort($a);
            sort($b);
            return field_changes($label,implode(', ',$a),implode(', ',$b));
        }
        $rows=[];
        $labels=['byBranch'=>'Branch price','disabledBranches'=>'Disabled branches','stockLink'=>'Stock item','stockQuantity'=>'Stock per sale'];
        foreach (array_unique(array_merge(array_keys($a),array_keys($b))) as $key) {
            $caption=$names[$key]??$labels[$key]??ucfirst((string)$key);
            array_push($rows,...field_changes($label.' · '.$caption,$a[$key]??null,$b[$key]??null,$names));
        }
        return $rows;
    }
    $format=fn($v)=>is_bool($v)?($v?'Yes':'No'):($v===null||$v===''?'None':(string)$v);
    return [['label'=>$label,'before'=>$format($old),'after'=>$format($new)]];
}
function changes_between(?array $before,array $after,array $fields,array $names=[]): array {
    $changes=[];
    foreach($fields as $field=>$label) array_push($changes,...field_changes($label,$before[$field]??null,$after[$field]??null,$names));
    return $changes;
}
function touch_presence(array $u): void {
    query('INSERT INTO user_presence(session_key,user_id,seen_at) VALUES(?,?,NOW()) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id),seen_at=NOW()',[hash('sha256',session_id()),$u['id']]);
    if (!$u['last_seen']||strtotime($u['last_seen'])<time()-8) query('UPDATE users SET last_seen=NOW() WHERE id=?',[$u['id']]);
}
function num($n,string $field='quantity',float $min=0): float {
    need(is_numeric($n) && is_finite((float)$n) && (float)$n>=$min,"Invalid $field.");
    return (float)$n;
}
function text($v,int $max=255): string {
    $v=trim((string)$v);
    need(mb_length_fallback($v)<=$max,'Text is too long.');
    return $v;
}
function mb_length_fallback(string $s): int {
    return function_exists('mb_strlen')?mb_strlen($s):strlen($s);
}
function base_url(): string {
    $p=str_replace('\\','/',dirname($_SERVER['SCRIPT_NAME']));
    if (str_ends_with($p,'/api')||str_ends_with($p,'/tools')||preg_match('~/\d{2} - [^/]+$~',$p)) $p=dirname($p);
    return rtrim($p,'/');
}
function absolute_url(string $path): string {
    return (!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off'?'https':'http').'://'.($_SERVER['HTTP_HOST']??'localhost').base_url().'/'.ltrim($path,'/');
}
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
function upload_image(string $field='photo'): ?string {
    if (empty($_FILES[$field]) || $_FILES[$field]['error']===UPLOAD_ERR_NO_FILE) return null;
    $f=$_FILES[$field];
    need($f['error']===UPLOAD_ERR_OK && $f['size']<=MAX_IMAGE_BYTES,'Photo must be at most 5 MB.');
    return save_image(file_get_contents($f['tmp_name']));
}
function save_image(string $bytes): string {
    need(strlen($bytes)<=MAX_IMAGE_BYTES,'Photo must be at most 5 MB.');
    $info=@getimagesizefromstring($bytes);
    $ext=['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp'][$info['mime']??'']??null;
    if (!$ext) {
        require_once __DIR__.'/svg.php';
        $bytes = static_svg($bytes);
        $ext = 'svg';
    }
    $name=bin2hex(random_bytes(16)).'.'.$ext;
    need(file_put_contents(PW_ROOT.'/uploads/'.$name,$bytes)!==false,'Photo could not be saved.');
    return base_url().'/uploads/'.$name;
}
function image_value($v): string {
    if (!$v) return '';
    if (str_starts_with($v,'data:image/')) {
        $bytes=base64_decode(explode(',',$v,2)[1]??'',true);
        need($bytes!==false,'Invalid photo.');
        return save_image($bytes);
    }
    need(str_starts_with($v,base_url().'/uploads/'),'Invalid photo path.');
    return $v;
}
function send_message(string $to,string $subject,string $body): void {
    global $pwConfig;
    if ($pwConfig['mail_transport']==='mail') {
        need(mail($to,$subject,$body,'From: '.$pwConfig['from_email']),'Email delivery failed.',503);
        return;
    }
    write_outbox($to,$subject,$body);
}
function write_outbox(string $to,string $subject,string $body): void {
    $name=PW_ROOT.'/storage/mail/'.date('Ymd-His').'-'.bin2hex(random_bytes(5)).'.eml';
    need(file_put_contents($name,"To: $to\nSubject: $subject\n\n$body")!==false,'Local message could not be saved.',503);
}
function issue_token(int $id,string $kind,array $payload=[],int $ttl=1800): string {
    query('UPDATE auth_tokens SET used_at=NOW() WHERE user_id=? AND kind=? AND used_at IS NULL',[$id,$kind]);
    $token=bin2hex(random_bytes(32));
    query('INSERT INTO auth_tokens(user_id,kind,token_hash,payload_json,expires_at) VALUES(?,?,?,?,?)',[$id,$kind,hash('sha256',$token),json_encode_safe($payload),date('Y-m-d H:i:s',time()+$ttl)]);
    return $token;
}
function get_token(string $raw,string $kind,bool $consume=false): array {
    $t=one('SELECT * FROM auth_tokens WHERE token_hash=? AND kind=? AND used_at IS NULL AND expires_at>NOW() FOR UPDATE',[hash('sha256',$raw),$kind]);
    need((bool)$t,'This link is invalid or expired.',422);
    if ($consume) query('UPDATE auth_tokens SET used_at=NOW() WHERE id=?',[$t['id']]);
    return $t;
}
function password_check(string $password): void {
    need(strlen($password)>=8,'Use at least eight characters for the password.');
}

// User-entered percent and underscore characters are literal search text.
function search_literal(string $text): string {
    return strtr($text,['!'=>'!!','%'=>'!%','_'=>'!_']);
}
function search_order(string $query,array $fields): array {
    $query=trim(preg_replace('/\s+/u',' ',text($query,200)));
    if ($query==='') return ['0+0',[]];
    $words=preg_split('/\s+/u',$query,-1,PREG_SPLIT_NO_EMPTY);
    $cases=[];
    $params=[];
    foreach ($fields as $field) {
        // Fields are fixed SQL expressions supplied by the application.
        $field="COALESCE($field,'')";
        $prefix=[];
        $contains=[];
        array_push($params,$query,search_literal($query).'%');
        foreach ($words as $word) {
            $prefix[]="$field REGEXP ?";
            $params[]='(^|[^[:alnum:]_])'.preg_quote($word,'~');
        }
        foreach ($words as $word) {
            $contains[]="$field LIKE ? ESCAPE '!'";
            $params[]='%'.search_literal($word).'%';
        }
        $cases[]="(CASE WHEN $field=? THEN 0 WHEN $field LIKE ? ESCAPE '!' THEN 1 WHEN (".
            implode(' AND ',$prefix).") THEN 2 WHEN (".implode(' AND ',$contains).") THEN 3 ELSE 4 END)*1000+(CHAR_LENGTH(LEFT($field,GREATEST(0,REGEXP_INSTR($field,?)-1)))-CHAR_LENGTH(REPLACE(LEFT($field,GREATEST(0,REGEXP_INSTR($field,?)-1)),' ','')))";
        $firstWord='(^|[^[:alnum:]_])'.preg_quote($words[0],'~');
        array_push($params,$firstWord,$firstWord);
    }
    return [count($cases)===1?$cases[0]:'LEAST('.implode(',',$cases).')',$params];
}

function display_laundry_name(string $name): string { return trim(preg_replace('/\s*\(max\s*[\d.]+\s*kg\)/i','',$name)); }
