<?php
if (!isset($pdf,$d,$e)) { http_response_code(404); exit; }
$logo=base64_encode(file_get_contents(__DIR__.'/../Assets/powerwash-logo.png'));
$notes=[
    ['What counts as sales','Paid orders counted on their payment date. Where that date is missing, the recorded order date is used. Unpaid, refunded and archived orders are excluded.'],
    ['Average per order','Total sales divided by the number of paid orders in the selected period.'],
    ['Comparison','The previous period runs from '.$d['previousFrom'].' to '.$d['previousTo'].' and covers the same number of calendar days.'],
    ['Other items','The remaining total includes extra detergent, fabric conditioner, refreshments, collection or delivery fees and order adjustments.'],
    ['Laundry types','The laundry category selected at the counter, with Full Service and Self Service shown side by side.'],
];
?>
<!doctype html><html><head><meta charset="utf-8"><style>
@page{margin:125pt 42pt 55pt} body{font:9pt "DejaVu Sans";color:#163149}header{position:fixed;top:-99pt;left:0;right:0;border-bottom:1pt solid #17334c;padding-bottom:10pt}
table{width:100%;border-collapse:collapse}header td{vertical-align:middle}header img{width:62pt;height:62pt}header b{font-size:17pt}header span{color:#008fb3}
.scope{text-align:right;font-size:10pt}.scope strong{font-size:19pt}.muted,footer{color:#526170;font-size:8pt}footer{position:fixed;bottom:-29pt}
h3{margin:14pt 0 5pt;font-size:11pt;page-break-after:avoid}.data td,.data th{border-bottom:.45pt solid #c4cbd1;padding:5pt;text-align:right}
.data th{background:#f2f3f4;font-size:8pt}.data td:first-child,.data th:first-child,.data .place{text-align:left}.total{font-weight:bold}
.metrics td{vertical-align:middle;padding:9pt 0 10pt}.metrics{margin-top:-22pt;border-bottom:.5pt solid #abb5bc}.metrics b{font-size:13pt}.metrics td:last-child{width:1%;white-space:nowrap}
.notes{page-break-inside:avoid}.notes td{vertical-align:top;width:50%;padding:3pt 15pt 5pt 0}
</style></head><body>
<header><table><tr><td style="width:70pt"><img src="data:image/png;base64,<?=$logo?>"></td><td><b>POWER<span>WASH</span></b></td><td class="scope"><strong>Sales Report</strong><br><b style="font-size:11pt"><?=$e($d['title'])?></b><br><?=$e($d['period'])?><?php if($d['locationLine']): ?><br><?=$e($d['locationLine'])?><?php endif ?></td></tr></table></header>
<footer><?=$e($d['reference'])?> · <?=$e($d['generated'])?></footer>
<table class="metrics"><tr><?php foreach (['Total sales'=>'total','Paid orders'=>'orders','Average per order'=>'average','Customers'=>'customers'] as $label=>$key): ?><td><span class="muted"><?=$label?></span><br><b><?=$e($d[$key])?></b></td><?php endforeach ?></tr></table>
<p><?=$e($d['summary'])?></p>
<?php foreach ($d['sections'] as $s):
need(is_array($s['columns']) && count($s['columns'])<=5 && is_array($s['rows']) && count($s['rows'])<=4000,'Invalid section.');
?><h3><?=$e($s['heading'])?></h3><table class="data"><thead><tr><?php foreach($s['columns'] as $label): ?><th class="<?=$label==='City / municipality'?'place':''?>"><?=$e($label)?></th><?php endforeach ?></tr></thead><tbody>
<?php if (!$s['rows']): ?><tr><td colspan="<?=count($s['columns'])?>">No sales recorded for this section.</td></tr><?php endif ?>
<?php foreach($s['rows'] as $row): need(is_array($row)&&count($row)===count($s['columns']),'Invalid row.'); ?><tr><?php foreach($row as $i=>$value): ?><td class="<?=$s['columns'][$i]==='City / municipality'?'place':''?>"><?=$e($value)?></td><?php endforeach ?></tr><?php endforeach ?>
<?php if($s['total']): ?><tr class="total"><?php foreach($s['total'] as $value): ?><td><?=$e($value)?></td><?php endforeach ?></tr><?php endif ?></tbody></table><?php endforeach ?>
<div class="notes"><h3>About this report</h3><table><?php foreach(array_chunk($notes,2) as $pair): ?><tr><?php foreach($pair as [$heading,$body]): ?><td><b><?=$e($heading)?></b><br><?=$e($body)?></td><?php endforeach ?></tr><?php endforeach ?></table></div>
</body></html>
