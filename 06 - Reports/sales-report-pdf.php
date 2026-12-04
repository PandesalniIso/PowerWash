<?php
declare(strict_types=1);
require_once __DIR__.'/../app/bootstrap.php';

try {
    manager();
    need($_SERVER['REQUEST_METHOD'] === 'POST','POST required.',405);
    need(hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''),'Refresh your session.',403);
    session_write_close();
    $raw=file_get_contents('php://input',false,null,0,1048577);
    need(strlen($raw)<=1048576,'Report is too large.',413);
    $d=json_decode($raw,true);
    need(is_array($d) && isset($d['sections']) && is_array($d['sections']) && count($d['sections'])<=10,'Invalid report.');
    $e=static function ($v): string {
        need(is_string($v) && strlen($v)<=2048, 'Invalid report text.');
        return htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE,'UTF-8');
    };
    $options=new Dompdf\Options();
    $options->setIsRemoteEnabled(false);
    $options->setIsPhpEnabled(false);
    $options->setIsJavascriptEnabled(false);
    $pdf=new Dompdf\Dompdf($options);
    ob_start();
    try {
        require __DIR__.'/sales-report-template.php';
        $html=ob_get_contents();
    } finally {
        ob_end_clean();
    }
    $pdf->loadHtml($html,'UTF-8');
    $pdf->setPaper('A4');
    $pdf->render();
    $canvas=$pdf->getCanvas();
    $canvas->page_text(484,805,'Page {PAGE_NUM} of {PAGE_COUNT}', $pdf->getFontMetrics()->getFont('DejaVu Sans'),8,[.25,.29,.33]);
    header('Cache-Control: no-store');
    $pdf->stream('PowerWash Sales Report.pdf',['Attachment'=>true]);
} catch (Throwable $error) {
    http_response_code($error instanceof HttpError ? $error->status : 500);
    error_log($error->getMessage());
    echo 'Unable to export the report.';
}
