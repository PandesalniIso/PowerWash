<?php
require_once __DIR__.'/../app/bootstrap.php';
$u=current_user();
if (!$u || $u['status']!=='activated' || $u['role']!=='Owner') {
    http_response_code(403);
    exit('Owner access required.');
}
header('Cache-Control: no-store');
$files=glob(PW_ROOT.'/storage/mail/*.eml');
rsort($files);
?>
<!doctype html><html lang="en"><meta charset="utf-8"><title>Local outbox | PowerWash</title><body style="font:16px system-ui;max-width:64rem;margin:40px auto;padding:24px;color:#102957"><h1>Local message outbox</h1><p>Backend deliveries stored locally. SMTP delivery is configured separately. Copy confirmation links into the browser while signed in as the intended account. Phone codes are shown in their corresponding message.</p><a href="../02%20-%20Dashboard/dashboard.php">Dashboard</a>
<?php
foreach(array_slice($files,0,100)as $f):?><section style="padding:16px;margin:16px 0;border:1px solid #cbd6e4;border-radius:8px"><pre style="white-space:pre-wrap;overflow-wrap:anywhere"><?=htmlspecialchars(file_get_contents($f),ENT_QUOTES,'UTF-8')?></pre></section><?php
endforeach;
?></body></html>
