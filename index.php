<?php
require_once __DIR__.'/app/bootstrap.php';
$u=current_user();
header('Location: '.($u&&$u['status']==='activated'?'02%20-%20Dashboard/dashboard.php':'01%20-%20Login/index.php'));
exit;
