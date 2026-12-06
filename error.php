<?php
declare(strict_types=1);
require_once __DIR__.'/app/error-pages.php';
$code = (int)($_SERVER['REDIRECT_STATUS'] ?? $_GET['code'] ?? 404);
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/error.php')), '/');
pw_render_error($code, $base);
