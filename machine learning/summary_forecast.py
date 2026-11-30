
import pandas as pd
from pathlib import Path

# Locate the Python project folder
BASE_DIR = Path(__file__).resolve().parent

# Load the updated daily forecast
forecast = pd.read_csv(
    BASE_DIR / "daily_sales_forecast_nov2026_to_nov2027.csv"
)

forecast["transaction_date"] = pd.to_datetime(
    forecast["transaction_date"]
)

# Get the actual forecast period
forecast_start = forecast["transaction_date"].min()
forecast_end = forecast["transaction_date"].max()

# --------------------------------------------------
# 1. NEXT 7 DAYS FORECAST
# --------------------------------------------------

next_7_days = forecast[
    forecast["transaction_date"] < forecast_start + pd.Timedelta(days=7)
]

weekly_7 = (
    next_7_days.groupby("branch", as_index=False)
    ["predicted_sales_php"].sum()
)

weekly_7["predicted_sales_php"] = (
    weekly_7["predicted_sales_php"].round(2)
)

weekly_7.to_csv(
    BASE_DIR / "next_7_days_forecast.csv",
    index=False
)

# --------------------------------------------------
# 2. NEXT 30 DAYS FORECAST
# --------------------------------------------------

next_30_days = forecast[
    forecast["transaction_date"] < forecast_start + pd.Timedelta(days=30)
]

monthly_30 = (
    next_30_days.groupby("branch", as_index=False)
    ["predicted_sales_php"].sum()
)

monthly_30["predicted_sales_php"] = (
    monthly_30["predicted_sales_php"].round(2)
)

monthly_30.to_csv(
    BASE_DIR / "next_30_days_forecast.csv",
    index=False
)

# --------------------------------------------------
# 3. WEEKLY FORECAST
# Weeks run Monday through Sunday.
# Partial weeks are included at the beginning/end.
# --------------------------------------------------

forecast["week_start"] = (
    forecast["transaction_date"]
    - pd.to_timedelta(
        forecast["transaction_date"].dt.day_of_week,
        unit="D"
    )
)

weekly_forecast = (
    forecast.groupby(["branch", "week_start"], as_index=False)
    .agg(
        period_start=("transaction_date", "min"),
        period_end=("transaction_date", "max"),
        predicted_sales_php=("predicted_sales_php", "sum")
    )
)

weekly_forecast["predicted_sales_php"] = (
    weekly_forecast["predicted_sales_php"].round(2)
)

weekly_forecast = weekly_forecast[
    [
        "branch",
        "period_start",
        "period_end",
        "predicted_sales_php"
    ]
]

weekly_forecast.to_csv(
    BASE_DIR / "weekly_sales_forecast_nov2026_nov2027.csv",
    index=False
)

# --------------------------------------------------
# 4. MONTHLY FORECAST
# Includes partial November 2026 and November 2027.
# --------------------------------------------------

forecast["month"] = (
    forecast["transaction_date"].dt.to_period("M").astype(str)
)

monthly_forecast = (
    forecast.groupby(["branch", "month"], as_index=False)
    ["predicted_sales_php"].sum()
)

monthly_forecast["predicted_sales_php"] = (
    monthly_forecast["predicted_sales_php"].round(2)
)

monthly_forecast.to_csv(
    BASE_DIR / "monthly_sales_forecast_nov2026_nov2027.csv",
    index=False
)

# --------------------------------------------------
# 5. 12-MONTH FORECAST PER BRANCH
# November 6, 2026 to November 5, 2027.
# --------------------------------------------------

annual_forecast = (
    forecast.groupby("branch", as_index=False)
    ["predicted_sales_php"].sum()
)

annual_forecast["predicted_sales_php"] = (
    annual_forecast["predicted_sales_php"].round(2)
)

annual_forecast.to_csv(
    BASE_DIR / "annual_sales_forecast_nov2026_nov2027.csv",
    index=False
)

# Calculate the combined forecast for all branches
total_annual_sales = forecast["predicted_sales_php"].sum()

# --------------------------------------------------
# 6. DISPLAY RESULTS
# --------------------------------------------------

print("\nSALES FORECAST SUMMARIES COMPLETED!")
print("-----------------------------------")

print("\nFORECAST PERIOD:")
print(f"{forecast_start.date()} to {forecast_end.date()}")

print("\nNEXT 7 DAYS FORECAST:")
print(weekly_7.to_string(index=False))

print("\nNEXT 30 DAYS FORECAST:")
print(monthly_30.to_string(index=False))

print("\nWEEKLY SALES FORECAST:")
print(weekly_forecast.head(10).to_string(index=False))

print("\nMONTHLY SALES FORECAST:")
print(monthly_forecast.to_string(index=False))

print("\n12-MONTH SALES FORECAST PER BRANCH:")
print(annual_forecast.to_string(index=False))

print(
    "\nTOTAL FORECAST SALES FOR ALL BRANCHES:",
    f"PHP {total_annual_sales:,.2f}"
)

print("\nFILES SAVED SUCCESSFULLY:")
print("- next_7_days_forecast.csv")
print("- next_30_days_forecast.csv")
print("- weekly_sales_forecast_nov2026_nov2027.csv")
print("- monthly_sales_forecast_nov2026_nov2027.csv")
print("- annual_sales_forecast_nov2026_nov2027.csv")