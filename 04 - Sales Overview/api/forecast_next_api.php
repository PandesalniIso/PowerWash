<?php

header("Content-Type: application/json; charset=UTF-8");

require_once "database.php";

try {

    $period = $_GET["period"] ?? "daily";
    $date = $_GET["date"] ?? date("Y-m-d");
    $branch = $_GET["branch"] ?? "all";

    if (!in_array($period, ["daily", "monthly", "annually"], true)) {
        throw new Exception("Invalid period.");
    }

    $selected = DateTime::createFromFormat("!Y-m-d", $date);

    if (!$selected || $selected->format("Y-m-d") !== $date) {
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

    // The NEXT day, month or year after the selected date
    if ($period === "daily") {
        $start = (clone $selected)->modify("+1 day");
        $end = clone $start;
        $label = $start->format("M j, Y");
    } elseif ($period === "monthly") {
        $start = (clone $selected)->modify("first day of next month");
        $end = (clone $start)->modify("last day of this month");
        $label = $start->format("F Y");
    } else {
        $year = (int)$selected->format("Y") + 1;
        $start = new DateTime($year . "-01-01");
        $end = new DateTime($year . "-12-31");
        $label = (string)$year;
    }

    $sql = "
        SELECT
            COALESCE(SUM(predicted_sales_php), 0) AS total,
            COUNT(DISTINCT forecast_date) AS days_found
        FROM sales_forecasts
        WHERE forecast_date BETWEEN :start_date AND :end_date
    ";

    if ($branch !== "all") {
        $sql .= " AND branch = :branch";
    }

    $stmt = $conn->prepare($sql);
    $stmt->bindValue(":start_date", $start->format("Y-m-d"));
    $stmt->bindValue(":end_date", $end->format("Y-m-d"));

    if ($branch !== "all") {
        $stmt->bindValue(":branch", $branch);
    }

    $stmt->execute();
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    $expectedDays = (int)$start->diff($end)->days + 1;
    $daysFound = (int)$row["days_found"];

    echo json_encode([
        "success" => true,
        "period" => $period,
        "branch" => $branch,
        "label" => $label,
        "start_date" => $start->format("Y-m-d"),
        "end_date" => $end->format("Y-m-d"),
        "total" => round((float)$row["total"], 2),
        "days_found" => $daysFound,
        "expected_days" => $expectedDays,
        "complete" => $daysFound >= $expectedDays
    ]);

} catch (Throwable $e) {

    http_response_code(400);

    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);

}

?>