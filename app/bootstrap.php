<?php
// Shared entry point for pages and API requests. Requires PHP 8.2+ and PDO MySQL.
declare(strict_types=1);
const PW_ROOT = __DIR__ . '/..';
require_once PW_ROOT.'/vendor/autoload.php';
require_once __DIR__.'/v8.php';
require_once __DIR__.'/identity.php';
require_once __DIR__.'/env.php';
$pwConfig = require PW_ROOT . '/config/app.php';
if(getenv('PW_MAIL_TRANSPORT')!==false)$pwConfig['mail_transport']=getenv('PW_MAIL_TRANSPORT');
if(getenv('PW_FROM_EMAIL')!==false)$pwConfig['from_email']=getenv('PW_FROM_EMAIL');
date_default_timezone_set($pwConfig['timezone']);
if (PHP_SAPI !== 'cli') {
    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.gc_maxlifetime', (string)$pwConfig['session_lifetime']);
    session_name('powerwash_session');
    session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off','httponly'=>true,'samesite'=>'Lax']);
    session_start();
}
else {
    $_SESSION=[];
}
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/error-pages.php';
const PW_IDLE_SECONDS = 1800;
if (PHP_SAPI !== 'cli' && !empty($_SESSION['user_id'])) {
    $lastInteraction = (int)($_SESSION['last_interaction']??$_SESSION['started']??time());
    if (time() - $lastInteraction >= PW_IDLE_SECONDS) {
        $expiredUser = current_user();
        if ($expiredUser) {
            query('DELETE FROM user_presence WHERE session_key=?',[hash('sha256',session_id())]);
            audit('Logged out after inactivity','Session','account','account-'.$expiredUser['id'],
                $expiredUser['branch_id']?(int)$expiredUser['branch_id']:null,'Session ended after 30 minutes without interaction.',[],$expiredUser);
        }
        $_SESSION = ['csrf'=>bin2hex(random_bytes(32)), 'idle_notice'=>true];
        session_regenerate_id(true);
    }
}

function require_page(string $page): array {
    $u = current_user();
    if (!$u) {
        header('Location: ../01%20-%20Login/index.php');
        exit;
    }
    if ($u['status'] !== 'activated') {
        unset($_SESSION['user_id']);
        header('Location: ../01%20-%20Login/index.php');
        exit;
    }
    $allowed = [
        'Cashier' => ['dashboard', 'pos', 'sales-activity', 'transactions', 'profile'],
        'Stock Manager' => ['dashboard', 'stock', 'history', 'profile']
    ];
    if (isset($allowed[$u['role']]) && !in_array($page, $allowed[$u['role']], true)) {
        pw_render_error(403, base_url());
    }
    $_SESSION['last_interaction'] = time();
    $user = account($u);
    $manager = in_array($u['role'], ['Owner', 'Admin'], true);
    $branches = $manager ? array_column(all('SELECT name FROM branches ORDER BY id'), 'name') : [$user['branch']];
    return ['user'=>$user, 'branches'=>$branches, 'csrfToken'=>$_SESSION['csrf'], 'idleSeconds'=>PW_IDLE_SECONDS, 'lastInteraction'=>$_SESSION['last_interaction']];
}

function page_text(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
