
<?php

header('Content-Type: application/json; charset=UTF-8');

require_once __DIR__ . '/database.php';

/*
 * Sales calculation:
 * - Only paid, non-refunded, non-archived orders.
 * - Use payments.amount_paid when a payment record exists.
 * - Use orders.total when the payment record is missing
 *   and payment_missing = 1.
 */

function salesTotal($conn, $start, $end, $branch)
{
    $sql = "
        SELECT COALESCE(
            SUM(
                CASE
                    WHEN p.order_id IS NOT NULL THEN p.amount_paid
                    WHEN o.payment_missing = 1 THEN o.total
                    ELSE 0
                END
            ), 0
        )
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

    $stmt = $conn->prepare($sql);
    $stmt->bindValue(':s', $start);
    $stmt->bindValue(':e', $end);

    if ($branch !== 'all') {
        $stmt->bindValue(':branch', $branch);
    }

    $stmt->execute();

    return (float) $stmt->fetchColumn();
}

try {
    $period = $_GET['period'] ?? 'daily';
    $date = $_GET['date'] ?? date('Y-m-d');
    $branch = $_GET['branch'] ?? 'all';

    if (!in_array($period, ['daily', 'monthly', 'annually'], true)) {
        throw new Exception('Invalid period selected.');
    }

    $selectedDate = DateTime::createFromFormat('!Y-m-d', $date);

    if (!$selectedDate || $selectedDate->format('Y-m-d') !== $date) {
        throw new Exception('Invalid date selected.');
    }

    if ($period === 'daily') {
        $startDate = $date;
        $endDate = $date;

        $chartStart = (clone $selectedDate)
            ->modify('-6 days')->format('Y-m-d');
        $chartEnd = $date;

        $previousStart = (clone $selectedDate)
            ->modify('-1 day')->format('Y-m-d');
        $previousEnd = $previousStart;

    } elseif ($period === 'monthly') {
        $startDate = $selectedDate->format('Y-m-01');
        $endDate = $date;

        $chartStart = $startDate;
        $chartEnd = $date;

        $previousMonth = (clone $selectedDate)
            ->modify('first day of last month');

        $sameDay = min(
            (int) $selectedDate->format('j'),
            (int) $previousMonth->format('t')
        );

        $previousStart = $previousMonth->format('Y-m-01');
        $previousEnd = $previousMonth->format('Y-m-')
            . str_pad((string) $sameDay, 2, '0', STR_PAD_LEFT);

    } else {
        $startDate = $selectedDate->format('Y-01-01');
        $endDate = $date;

        $chartStart = $startDate;
        $chartEnd = $date;

        $previousYear = (int) $selectedDate->format('Y') - 1;
        $monthDay = $selectedDate->format('m-d');

        if ($monthDay === '02-29') {
            $monthDay = '02-28';
        }

        $previousStart = $previousYear . '-01-01';
        $previousEnd = $previousYear . '-' . $monthDay;
    }

    // Current and previous period totals
    $total = salesTotal($conn, $startDate, $endDate, $branch);
    $previousTotal = salesTotal(
        $conn,
        $previousStart,
        $previousEnd,
        $branch
    );

    $delta = $previousTotal > 0
        ? (($total - $previousTotal) / $previousTotal) * 100
        : 0;

    // Seven-day total ending on the selected date
    $weekStart = (clone $selectedDate)
        ->modify('-6 days')->format('Y-m-d');

    $weekTotal = salesTotal($conn, $weekStart, $date, $branch);

    // Group chart values by day or month using the payment date
    $grouping = $period === 'annually'
        ? "DATE_FORMAT(o.paid_at, '%Y-%m')"
        : "DATE_FORMAT(o.paid_at, '%Y-%m-%d')";

    $chartSql = "
        SELECT
            $grouping AS label,
            SUM(
                CASE
                    WHEN p.order_id IS NOT NULL THEN p.amount_paid
                    WHEN o.payment_missing = 1 THEN o.total
                    ELSE 0
                END
            ) AS value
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
        $chartSql .= " AND b.name = :branch";
    }

    $chartSql .= " GROUP BY label ORDER BY label";

    $stmt = $conn->prepare($chartSql);
    $stmt->bindValue(':s', $chartStart);
    $stmt->bindValue(':e', $chartEnd);

    if ($branch !== 'all') {
        $stmt->bindValue(':branch', $branch);
    }

    $stmt->execute();
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $byLabel = [];

    foreach ($rows as $row) {
        $byLabel[$row['label']] = (float) $row['value'];
    }

    // Generate every date or month, including periods with zero sales
    $labels = [];

    if ($period === 'annually') {
        $cursor = new DateTime(
            $selectedDate->format('Y') . '-01-01'
        );

        $last = $selectedDate->format('Y-m');

        while ($cursor->format('Y-m') <= $last) {
            $labels[] = $cursor->format('Y-m');
            $cursor->modify('+1 month');
        }

    } else {
        $cursor = new DateTime($chartStart);
        $stop = new DateTime($chartEnd);

        while ($cursor <= $stop) {
            $labels[] = $cursor->format('Y-m-d');
            $cursor->modify('+1 day');
        }
    }

    $chart = [];

    foreach ($labels as $label) {
        $chart[] = [
            'label' => $label,
            'value' => $byLabel[$label] ?? 0.0
        ];
    }

    echo json_encode([
        'success' => true,
        'period' => $period,
        'branch' => $branch,
        'start_date' => $startDate,
        'end_date' => $endDate,
        'total' => $total,
        'previous_total' => $previousTotal,
        'previous_start' => $previousStart,
        'previous_end' => $previousEnd,
        'delta' => round($delta, 2),
        'vs' => $period === 'daily'
            ? 'previous day'
            : ($period === 'monthly'
                ? 'previous month'
                : 'previous year'),
        'today_total' => salesTotal($conn, $date, $date, $branch),
        'week_total' => $weekTotal,
        'week_start' => $weekStart,
        'week_end' => $date,
        'has_data' => count($rows) > 0,
        'chart' => $chart
    ]);

} catch (Throwable $e) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'message' => $e->getMessage()
    ]);
}

?>