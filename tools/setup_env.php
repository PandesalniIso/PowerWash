<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$path=__DIR__.'/../.env';
if (file_exists($path)) { echo ".env already exists. Kept existing settings.\n"; exit; }
$db=require __DIR__.'/../config/database.php';
$app=require __DIR__.'/../config/app.php';
$values=['PW_DB_HOST'=>$db['host'],'PW_DB_PORT'=>$db['port'],'PW_DB_NAME'=>$db['name'],'PW_DB_USER'=>$db['user'],'PW_DB_PASSWORD'=>$db['password'],'PW_MAIL_TRANSPORT'=>$app['mail_transport'],'PW_FROM_EMAIL'=>$app['from_email']];
$content="# Local settings. Keep this file private.\n";
foreach($values as $key=>$value) {
    if (strpbrk((string)$value, "\r\n\0") !== false) throw new RuntimeException('Invalid setting.');
    $quote=str_contains((string)$value,'"')?"'":'"';
    $content.=$key.'='.$quote.$value.$quote."\n";
}
$stream=fopen($path,'x');
if(!$stream) throw new RuntimeException('Could not create .env');
fwrite($stream,$content);fclose($stream);chmod($path,0600);
echo "Created .env from your current configuration. No database changes.\n";
