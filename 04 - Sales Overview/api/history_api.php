<?php

header('Content-Type: application/json; charset=UTF-8');

require_once 'database.php';

function labelSql($period, $col)
{
    if ($period === 'annually') {
        return "DATE_FORMAT($col, '%Y')";
    }

    if ($period === 'monthly') {
        return "DATE_FORMAT($col, '%Y-%m')";
    }

    return "DATE_FORMAT($col, '%Y-%m-%d')";
}

// Adds up a table per day, month or year. Returns label => [value, days]

function groupedPerformance($conn, $period, $start, $end, $branch)
{
    if ($period === 'annually') {
        $label = "DATE_FORMAT(o.paid_at, '%Y')";
    } elseif ($period === 'monthly') {
        $label = "DATE_FORMAT(o.paid_at, '%Y-%m')";
    } else {
        $label = "DATE_FORMAT(o.paid_at, '%Y-%m-%d')";
    }

    $sql = "
        SELECT
            $label AS label,
            SUM(
                CASE
                    WHEN p.order_id IS NOT NULL THEN p.amount_paid
                    WHEN o.payment_missing = 1 THEN o.total
                    ELSE 0
                END
            ) AS value,
            COUNT(DISTINCT DATE(o.paid_at)) AS days
        FROM orders o
        INNER JOIN branches b ON b.id = o.branch_id
        LEFT JOIN payments p ON p.order_id = o.id
        WHERE o.status = 'paid'
          AND o.refunded_at IS NULL
          AND o.archived = 0
          AND o.paid_at >= :s
          AND o.paid_at < DATE_ADD(:e, INTERVAL 1 DAY)
    ";

    if ($branch !== 'all') {
        $sql .= " AND b.name = :branch";
    }

    $sql .= " GROUP BY label";

    $stmt = $conn->prepare($sql);
    $stmt->bindValue(':s', $start);
    $stmt->bindValue(':e', $end);

    if ($branch !== 'all') {
        $stmt->bindValue(':branch', $branch);
    }

    $stmt->execute();

    $out = [];

    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $out[(string)$row['label']] = [
            'value' => (float)$row['value'],
            'days' => (int)$row['days']
        ];
    }

    return $out;
}


// Groups records from tables that contain date, value, and branch columns.
function grouped($conn, $table, $dateCol, $valueCol, $period, $start, $end, $branch)
{
    $label = labelSql($period, $dateCol);

    $sql = "
        SELECT
            $label AS label,
            SUM($valueCol) AS value,
            COUNT(DISTINCT $dateCol) AS days
        FROM $table
        WHERE $dateCol BETWEEN :s AND :e
    ";

    if ($branch !== 'all') {
        $sql .= " AND branch = :branch";
    }

    $sql .= " GROUP BY label";

    $stmt = $conn->prepare($sql);
    $stmt->bindValue(':s', $start);
    $stmt->bindValue(':e', $end);

    if ($branch !== 'all') {
        $stmt->bindValue(':branch', $branch);
    }

    $stmt->execute();

    $out = [];

    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $out[(string)$row['label']] = [
            'value' => (float)$row['value'],
            'days' => (int)$row['days']
        ];
    }

    return $out;
}

try {
    $kind = $_GET['kind'] ?? 'performance';
    $period = $_GET['period'] ?? 'daily';
    $date = $_GET['date'] ?? date('Y-m-d');
    $branch = $_GET['branch'] ?? 'all';

    if (!in_array($kind, ['performance', 'forecast'], true)) {
        throw new Exception('Invalid kind.');
    }

    if (!in_array($period, ['daily', 'monthly', 'annually'], true)) {
        throw new Exception('Invalid period.');
    }

    $sel = DateTime::createFromFormat('!Y-m-d', $date);

    if (!$sel || $sel->format('Y-m-d') !== $date) {
        throw new Exception('Invalid date.');
    }

        // Optional custom range. When given, it replaces the fixed "last 30 days" style window.
    $from = $_GET['from'] ?? '';
    $to = $_GET['to'] ?? '';
    $custom = ($from !== '' && $to !== '');

    if ($custom) {
        $f = DateTime::createFromFormat('!Y-m-d', $from);
        $t = DateTime::createFromFormat('!Y-m-d', $to);

        if (!$f || $f->format('Y-m-d') !== $from || !$t || $t->format('Y-m-d') !== $to) {
            throw new Exception('Invalid date range.');
        }

        if ($f > $t) {
            throw new Exception('The "From" date must be on or before the "To" date.');
        }

        $maxDays = ['daily' => 731, 'monthly' => 3660, 'annually' => 7320][$period];

        if ($f->diff($t)->days > $maxDays) {
            throw new Exception('That range is too long for this view. Please choose a shorter one.');
        }

        $sel = clone $t;
        $date = $to;
    }

    $validBranches = [
        'Burol - Dasmarinas',
        'Pala-Pala - Dasmarinas',
        'Biga 1 - Silang',
        'San Gabriel - GMA'
    ];

    if ($branch !== 'all' && !in_array($branch, $validBranches, true)) {
        throw new Exception('Invalid branch selected.');
    }

    $rows = [];

    if ($kind === 'performance') {

        // One extra earlier period is loaded only to work out the change
                if ($period === 'daily') {
            $labels = [];
            $cursor = $custom ? (clone $f)->modify('-1 day') : (clone $sel)->modify('-30 days');

            while ($cursor <= $sel) {
                $labels[] = $cursor->format('Y-m-d');
                $cursor->modify('+1 day');
            }

            $start = $labels[0];
            $partialLast = false;

        } elseif ($period === 'monthly') {
            $labels = [];
            $cursor = $custom
                ? (clone $f)->modify('first day of this month')->modify('-1 month')
                : (clone $sel)->modify('first day of this month')->modify('-12 months');

            while ($cursor->format('Y-m') <= $sel->format('Y-m')) {
                $labels[] = $cursor->format('Y-m');
                $cursor->modify('+1 month');
            }

            $start = $labels[0] . '-01';
            $partialLast = $date < $sel->format('Y-m-t');

        } else {
            $year = (int)$sel->format('Y');
            $startYear = $custom ? (int)$f->format('Y') - 1 : $year - 5;
            $labels = [];

            for ($y = $startYear; $y <= $year; $y++) {
                $labels[] = (string)$y;
            }

            $start = $startYear . '-01-01';
            $partialLast = $date < $year . '-12-31';
        }

        $sums = groupedPerformance($conn, $period, $start, $date, $branch);

        // Skip the empty stretch before the first sale was recorded
        $firstData = null;

        foreach ($labels as $i => $label) {
            if (isset($sums[$label])) {
                $firstData = $i;
                break;
            }
        }

        if ($firstData !== null) {
            $lastIndex = count($labels) - 1;

            for ($i = max(1, $firstData); $i <= $lastIndex; $i++) {
                $label = $labels[$i];
                $value = $sums[$label]['value'] ?? 0.0;
                $previous = $sums[$labels[$i - 1]]['value'] ?? 0.0;
                $partial = $partialLast && $i === $lastIndex;

                // A period that is still in progress is not compared
                $delta = (!$partial && $previous > 0)
                    ? round((($value - $previous) / $previous) * 100, 2)
                    : null;

                $rows[] = [
                    'label' => $label,
                    'value' => $value,
                    'previous' => $previous,
                    'delta' => $delta,
                    'partial' => $partial
                ];
            }

            $rows = array_reverse($rows); // newest first
        }

    } else {

        // Only forecasts for days BEFORE the selected date are past records
                $end = $custom ? $to : (clone $sel)->modify('-1 day')->format('Y-m-d');

        if ($period === 'daily') {
            $start = $custom ? $from : (clone $sel)->modify('-30 days')->format('Y-m-d');
            $limit = $custom ? 100000 : 30;
        } elseif ($period === 'monthly') {
            $start = $custom
                ? (clone $f)->modify('first day of this month')->format('Y-m-d')
                : (clone $sel)->modify('first day of this month')->modify('-11 months')->format('Y-m-d');
            $limit = $custom ? 100000 : 12;
        } else {
            $start = ($custom ? (int)$f->format('Y') : (int)$sel->format('Y') - 4) . '-01-01';
            $limit = $custom ? 100000 : 5;
        }

        $predicted = grouped($conn, 'sales_forecasts', 'forecast_date', 'predicted_sales_php', $period, $start, $end, $branch);
        $actual = groupedPerformance($conn, $period, $start, $end, $branch);

        foreach ($predicted as $label => $p) {
            $label = (string)$label;

            if ($period === 'monthly') {
                $expected = (int)(new DateTime($label . '-01'))->format('t');
            } elseif ($period === 'annually') {
                $expected = ((int)(new DateTime($label . '-01-01'))->format('L') === 1) ? 366 : 365;
            } else {
                $expected = 1;
            }

            // Only periods that are completely over and fully forecast
            if ($p['days'] < $expected) {
                continue;
            }

            $act = $actual[$label]['value'] ?? null;
            $diff = $act !== null ? $act - $p['value'] : null;

                        $rows[] = [
                'label' => $label,
                'predicted' => $p['value'],
                'actual' => $act,
                'diff' => $diff,
                'diff_pct' => ($diff !== null && $p['value'] > 0)
                    ? round(($diff / $p['value']) * 100, 2)
                    : null,
                'estimated' => false
            ];
        }

        usort($rows, function ($a, $b) {
            return strcmp($b['label'], $a['label']);
        });

        $rows = array_slice($rows, 0, $limit);
    }

    echo json_encode([
        'success' => true,
        'kind' => $kind,
        'period' => $period,
        'branch' => $branch,
        'date' => $date,
        'rows' => $rows
    ]);

} catch (Throwable $e) {

    http_response_code(400);

    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ]);
}

?>