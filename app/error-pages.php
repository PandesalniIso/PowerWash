<?php
declare(strict_types=1);

// This renderer is also usable without the database, session or Composer loader.
function pw_render_error(int $status, string $base = ''): never {
    if (!in_array($status, [403, 404], true)) $status = 404;
    $title = $status === 403 ? 'Access denied' : 'Page not found';
    $message = $status === 403
        ? "Your account doesn't have permission to open this page. Return to Dashboard to continue."
        : "The page you're looking for doesn't exist or may have moved.";
    $escape = static fn(string $value): string => htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $base = rtrim($base, '/');
    $dashboard = $escape($base.'/02%20-%20Dashboard/dashboard.php');
    $logo = $escape($base.'/Assets/powerwash-logo.png');
    $css = $escape($base.'/shared/error-pages.css?v=9.2');
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    ?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $status ?> — <?= $escape($title) ?> | PowerWash</title>
  <link rel="icon" type="image/png" href="<?= $logo ?>">
  <link rel="stylesheet" href="<?= $css ?>">
</head>
<body>
  <header class="error-header">
    <a class="error-brand" href="<?= $dashboard ?>" aria-label="PowerWash Dashboard">
      <img src="<?= $logo ?>" alt="" width="32" height="32">
      <span>POWER<span>WASH</span></span>
    </a>
  </header>
  <main class="error-main">
    <section class="error-card" aria-labelledby="error-title">
      <p class="error-code"><?= $status ?></p>
      <h1 id="error-title"><?= $escape($title) ?></h1>
      <p class="error-message"><?= $escape($message) ?></p>
      <a class="error-action" href="<?= $dashboard ?>">Back to Dashboard</a>
    </section>
  </main>
</body>
</html>
    <?php
    exit;
}
