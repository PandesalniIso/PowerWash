<?php
// Keep source geometry and styling inside SVG's static image rendering context.
// The saved outer document contains only trusted markup and an encoded image.
function static_svg(string $bytes): string {
    need(preg_match('/^\s*(?:<\?xml\b[^?]*\?>\s*)?(?:<!--.*?-->\s*)*<svg[\s>]/s', ltrim($bytes, "\xEF\xBB\xBF")) === 1,
        'Choose a PNG, JPG, WebP or SVG image.');
    need(!str_contains($bytes, "\0") && stripos($bytes, '<!DOCTYPE') === false && stripos($bytes, '<!ENTITY') === false,
        'Use a standalone SVG without document or entity declarations.');
    need(class_exists(DOMDocument::class), 'Enable PHP DOM to upload SVG images.', 503);
    $previous = libxml_use_internal_errors(true);
    try {
        $doc = new DOMDocument();
        $loaded = $doc->loadXML($bytes, LIBXML_NONET | LIBXML_COMPACT);
        $svg = $doc->documentElement;
        need($loaded && $svg && !$doc->doctype && $svg->localName === 'svg' &&
            $svg->namespaceURI === 'http://www.w3.org/2000/svg', 'Invalid SVG image.');
        $unit = '/^([0-9]+(?:\.[0-9]+)?)(?:px)?$/D';
        $width = preg_match($unit, $svg->getAttribute('width'), $w) ? (float)$w[1] : 0;
        $height = preg_match($unit, $svg->getAttribute('height'), $h) ? (float)$h[1] : 0;
        $view = preg_split('/[\s,]+/', trim($svg->getAttribute('viewBox')));
        if (count($view) === 4 && is_numeric($view[2]) && is_numeric($view[3]) && $view[2] > 0 && $view[3] > 0) {
            $width = $width ?: (float)$view[2];
            $height = $height ?: (float)$view[3];
        }
        $width = $width ?: 300;
        $height = $height ?: 150;
        need(is_finite($width) && is_finite($height), 'Invalid SVG dimensions.');
    } finally {
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
    }
    $sanitizer = new \enshrined\svgSanitize\Sanitizer();
    $sanitizer->removeRemoteReferences(true);
    $clean = $sanitizer->sanitize($bytes);
    need(is_string($clean) && $clean !== '', 'Unsupported SVG content.');
    $image = base64_encode($clean);
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'.$width.
        '" height="'.$height.'" viewBox="0 0 '.$width.' '.$height.'"><image width="'.$width.'" height="'.$height.
        '" xlink:href="data:image/svg+xml;base64,'.$image.'"/></svg>';
}
