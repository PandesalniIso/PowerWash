
<?php

header("Content-Type: application/json; charset=UTF-8");

require_once "database.php";

try {

    // ======================================
    // 1. GET AND VALIDATE PARAMETERS
    // ======================================

    $period = $_GET["period"] ?? "daily";
    $date = $_GET["date"] ?? date("Y-m-d");
    $branch = $_GET["branch"] ?? "all";

    if (!in_array($period, ["daily", "weekly", "monthly", "annually"], true)) {
        throw new Exception("Invalid forecast period.");
    }

    $selectedDate = DateTime::createFromFormat("!Y-m-d", $date);

    if (!$selectedDate || $selectedDate->format("Y-m-d") !== $date) {
        throw new Exception("Invalid date.");
    }

    $validBranches = [
        "Burol - Dasmarinas",
        "Pala-Pala - Dasmarinas",
        "Biga 1 - Silang",
        "San Gabriel - GMA"
    ];

    if ($branch !== "all" && !in_array($branch, $validBranches, true)) {
        throw new Exception("Invalid branch selected.");
    }

    // ======================================
    // 2. GET AVAILABLE FORECAST DATE RANGE
    // ======================================

    $rangeStmt = $conn->query("
        SELECT
            MIN(forecast_date) AS first_date,
            MAX(forecast_date) AS last_date
        FROM sales_forecasts
    ");

    $availableRange = $rangeStmt->fetch(PDO::FETCH_ASSOC);

    if (empty($availableRange["first_date"])) {
        throw new Exception("No forecast records are available.");
    }

    $firstAvailableDate = new DateTime($availableRange["first_date"]);
    $lastAvailableDate = new DateTime($availableRange["last_date"]);

    // Start from the selected date, but never before
    // the first available forecast date.
    $startDate = clone $selectedDate;

    if ($startDate < $firstAvailableDate) {
        $startDate = clone $firstAvailableDate;
    }

    // ======================================
    // 3. DETERMINE ROLLING FORECAST PERIOD
    // ======================================

    if ($period === "daily") {

        // Next 12 forecast days.
        $endDate = clone $startDate;
        $endDate->modify("+11 days");

        $grouping = "DATE_FORMAT(forecast_date, '%Y-%m-%d')";

    } elseif ($period === "weekly") {

        // Seven days beginning on the effective date.
        $endDate = clone $startDate;
        $endDate->modify("+6 days");

        $grouping = "DATE_FORMAT(forecast_date, '%Y-%m-%d')";

        } elseif ($period === "monthly") {

        // The next 30 days, one point per day.
        $endDate = clone $startDate;
        $endDate->modify("+29 days");

        $grouping = "DATE_FORMAT(forecast_date, '%Y-%m-%d')";

    } else {

        // Annually (12 monthly buckets):

        // Monthly and annually:
        // 12 monthly buckets beginning with the month
        // containing the effective start date.
        $endDate = clone $startDate;
        $endDate->modify("first day of this month");
        $endDate->modify("+11 months");
        $endDate->modify("last day of this month");

        $grouping = "DATE_FORMAT(forecast_date, '%Y-%m')";

    }

    // Do not request dates beyond available forecasts.
    if ($endDate > $lastAvailableDate) {
        $endDate = clone $lastAvailableDate;
    }

    $startDateSql = $startDate->format("Y-m-d");
    $endDateSql = $endDate->format("Y-m-d");

    // ======================================
    // 4. BUILD BRANCH FILTER
    // ======================================

    $branchCondition = "";

    if ($branch !== "all") {
        $branchCondition = " AND branch = :branch ";
    }

    // ======================================
    // 5. GET TOTAL FORECAST
    // ======================================

    $totalSql = "
        SELECT
            COALESCE(SUM(predicted_sales_php), 0) AS total
        FROM sales_forecasts
        WHERE forecast_date BETWEEN :start_date AND :end_date
        $branchCondition
    ";

    $totalStmt = $conn->prepare($totalSql);

    $totalStmt->bindValue(":start_date", $startDateSql);
    $totalStmt->bindValue(":end_date", $endDateSql);

    if ($branch !== "all") {
        $totalStmt->bindValue(":branch", $branch);
    }

    $totalStmt->execute();

    $total = (float) $totalStmt->fetchColumn();

    // ======================================
    // 6. GET FORECAST DATA PER BRANCH
    // ======================================

    $chartSql = "
        SELECT
            branch,
            $grouping AS period_label,
            SUM(predicted_sales_php) AS predicted_sales
        FROM sales_forecasts
        WHERE forecast_date BETWEEN :start_date AND :end_date
        $branchCondition
        GROUP BY branch, period_label
        ORDER BY period_label, branch
    ";

    $chartStmt = $conn->prepare($chartSql);

    $chartStmt->bindValue(":start_date", $startDateSql);
    $chartStmt->bindValue(":end_date", $endDateSql);

    if ($branch !== "all") {
        $chartStmt->bindValue(":branch", $branch);
    }

    $chartStmt->execute();

    // ======================================
    // 7. ORGANIZE SERIES FOR JAVASCRIPT
    // ======================================

    $series = [];
    $combinedChart = [];

    while ($row = $chartStmt->fetch(PDO::FETCH_ASSOC)) {

        $branchName = $row["branch"];
        $label = $row["period_label"];
        $value = (float) $row["predicted_sales"];

        if (!isset($series[$branchName])) {
            $series[$branchName] = [
                "branch" => $branchName,
                "data" => []
            ];
        }

        $series[$branchName]["data"][] = [
            "label" => $label,
            "value" => $value
        ];

        if (!isset($combinedChart[$label])) {
            $combinedChart[$label] = 0;
        }

        $combinedChart[$label] += $value;
    }

    // Convert series into a regular indexed array.
    $series = array_values($series);

    // Convert combined chart into a regular indexed array.
    $chartData = [];

    foreach ($combinedChart as $label => $value) {
        $chartData[] = [
            "label" => $label,
            "value" => round($value, 2)
        ];
    }

    // ======================================
    // 8. GET TOTAL PER BRANCH
    // ======================================

    $branchTotalsSql = "
        SELECT
            branch,
            SUM(predicted_sales_php) AS total
        FROM sales_forecasts
        WHERE forecast_date BETWEEN :start_date AND :end_date
        $branchCondition
        GROUP BY branch
        ORDER BY branch
    ";

    $branchTotalsStmt = $conn->prepare($branchTotalsSql);

    $branchTotalsStmt->bindValue(":start_date", $startDateSql);
    $branchTotalsStmt->bindValue(":end_date", $endDateSql);

    if ($branch !== "all") {
        $branchTotalsStmt->bindValue(":branch", $branch);
    }

    $branchTotalsStmt->execute();

    $branchTotals = [];

    while ($row = $branchTotalsStmt->fetch(PDO::FETCH_ASSOC)) {
        $branchTotals[] = [
            "branch" => $row["branch"],
            "total" => (float) $row["total"]
        ];
    }

    // ======================================
    // 9. SEND JSON RESPONSE
    // ======================================

    echo json_encode([
        "success" => true,
        "period" => $period,
        "branch" => $branch,

        "start_date" => $startDateSql,
        "end_date" => $endDateSql,

        "total" => round($total, 2),

        // Combined values for compatibility
        // with the previous chart implementation.
        "chart" => $chartData,

        // Separate branch series for comparison lines.
        "series" => $series,

        // Total forecast for each branch.
        "branch_totals" => $branchTotals

    ], JSON_NUMERIC_CHECK);

} catch (Throwable $e) {

    http_response_code(400);

    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);

}

?>
