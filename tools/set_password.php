<?php
// Run from XAMPP Shell: php tools/set_password.php owner
if(PHP_SAPI!=='cli'){
    http_response_code(404);
    exit;
}
require_once __DIR__.'/../app/bootstrap.php';
$username=$argv[1]??'';
if(!$username){
    fwrite(STDERR,"Usage: php tools/set_password.php username\n");
    exit(1);
}
fwrite(STDOUT,"New password (input may be visible in this terminal): ");
$password=trim(fgets(STDIN));
password_check($password);
$u=one('SELECT * FROM users WHERE username=? AND deleted_at IS NULL',[$username]);
need((bool)$u,'Account not found.');
query('UPDATE users SET password_hash=? WHERE id=?',[password_hash($password,PASSWORD_DEFAULT),$u['id']]);
echo "Password changed.\n";
