import json
import numpy as np
import pandas as pd
from pathlib import Path
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent

# 1) Load the sales data exported from MySQL
import mysql.connector

PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

conn = mysql.connector.connect(
    host=os.getenv("PW_DB_HOST", "localhost"),
    port=int(os.getenv("PW_DB_PORT", "3306")),
    user=os.getenv("PW_DB_USER", "root"),
    password=os.getenv("PW_DB_PASSWORD", ""),
    database=os.getenv("PW_DB_NAME", "powerwash"),
)
df = pd.read_sql(
    """
    SELECT
        DATE(o.paid_at) AS transaction_date,
        b.name AS branch,
        SUM(
            CASE
                WHEN p.order_id IS NOT NULL THEN p.amount_paid
                WHEN o.payment_missing = 1 THEN o.total
                ELSE 0
            END
        ) AS total_sales_php
    FROM orders o
    INNER JOIN branches b ON b.id = o.branch_id
    LEFT JOIN payments p ON p.order_id = o.id
    WHERE o.status = 'paid'
      AND o.refunded_at IS NULL
      AND o.archived = 0
      AND o.paid_at IS NOT NULL
    GROUP BY DATE(o.paid_at), b.name
    ORDER BY b.name, transaction_date
    """,
    conn,
)
conn.close()
df["total_sales_php"] = df["total_sales_php"].astype(float)
df["transaction_date"] = pd.to_datetime(df["transaction_date"])
df = df.sort_values(["branch", "transaction_date"]).reset_index(drop=True)

# Learn only from data up to today, so the forecast starts tomorrow
cutoff = min(pd.Timestamp.today().normalize(), df["transaction_date"].max())
df = df[df["transaction_date"] <= cutoff].reset_index(drop=True)

TARGET = "total_sales_php"
BRANCHES = sorted(df["branch"].unique())


def design(frame):
    """Build the feature table: branch, weekday and yearly seasonality."""
    d = frame["transaction_date"]
    cols = {}
    for b in BRANCHES:
        cols[f"branch_{b}"] = (frame["branch"] == b).astype(float)
    for w in range(7):
        cols[f"weekday_{w}"] = (d.dt.day_of_week == w).astype(float)
    doy = d.dt.day_of_year
    for k in (1, 2):
        cols[f"sin{k}"] = np.sin(2 * np.pi * k * doy / 365.25)
        cols[f"cos{k}"] = np.cos(2 * np.pi * k * doy / 365.25)
    return pd.DataFrame(cols)


def fit(frame, lam=1.0):
    """Ridge linear regression, solved with numpy."""
    X = design(frame).to_numpy()
    y = frame[TARGET].to_numpy(dtype=float)
    A = X.T @ X + lam * np.eye(X.shape[1])
    return np.linalg.solve(A, X.T @ y)


def predict(frame, w):
    return np.clip(design(frame).to_numpy() @ w, 0, None)


# 2) Accuracy check: hold out the last 60 days
last_date = df["transaction_date"].max()
cut = last_date - pd.Timedelta(days=60)
train = df[df["transaction_date"] <= cut]
test = df[df["transaction_date"] > cut]

w_check = fit(train)
pred = predict(test, w_check)
actual = test[TARGET].to_numpy(dtype=float)
mae = np.mean(np.abs(actual - pred))
mape = np.mean(np.abs(actual - pred) / np.clip(actual, 1, None)) * 100

# Baseline for comparison: average per branch and weekday
tr = train.assign(weekday=train["transaction_date"].dt.day_of_week)
means = tr.groupby(["branch", "weekday"])[TARGET].mean()
overall = tr[TARGET].mean()
te = test.assign(weekday=test["transaction_date"].dt.day_of_week)
base_pred = np.array(
    [means.get((b, w), overall) for b, w in zip(te["branch"], te["weekday"])]
)
base_mae = np.mean(np.abs(actual - base_pred))
base_mape = np.mean(np.abs(actual - base_pred) / np.clip(actual, 1, None)) * 100

print("ACCURACY CHECK (last 60 days held out)")
print(f"  Model    MAE: PHP {mae:,.2f} | MAPE: {mape:.1f}%")
print(f"  Baseline MAE: PHP {base_mae:,.2f} | MAPE: {base_mape:.1f}%  (weekday average)")

# 3) Retrain on ALL data up to today and save the model's learned numbers
w_final = fit(df)
names = list(design(df.head(1)).columns)
with open(BASE_DIR / "sales_model_v2.json", "w") as f:
    json.dump({"features": names, "weights": w_final.tolist()}, f, indent=2)

# 4) Forecast from tomorrow through the end of 2027 for every branch
future_dates = pd.date_range(last_date + pd.Timedelta(days=1), "2027-12-31", freq="D")
future = pd.DataFrame(
    [(d, b) for d in future_dates for b in BRANCHES],
    columns=["transaction_date", "branch"],
)
future["predicted_sales_php"] = predict(future, w_final).round(2)

out = future.rename(columns={"transaction_date": "forecast_date"})[
    ["forecast_date", "branch", "predicted_sales_php"]
].copy()
out["forecast_date"] = out["forecast_date"].dt.strftime("%Y-%m-%d")
out.to_csv(BASE_DIR / "sales_forecasts_new.csv", index=False)

# 5) Sanity check: recent actual vs forecast, average per day per branch
recent = df[df["transaction_date"] > cut][TARGET].mean()
print()
print("SANITY CHECK (average sales per day per branch)")
print(f"  Last 60 days actual : PHP {recent:,.0f}")
print(f"  Forecast            : PHP {out['predicted_sales_php'].mean():,.0f}")
print()
print("Learned from data up to:", last_date.date())
print("Forecast range:", out["forecast_date"].min(), "to", out["forecast_date"].max())
print("Rows saved:", len(out), "-> sales_forecasts_new.csv")