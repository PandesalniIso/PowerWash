import sys
import numpy as np
import pandas as pd
import mysql.connector
from datetime import date, timedelta
import os
from pathlib import Path
from dotenv import load_dotenv

# ---------------- SETTINGS ----------------
PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

DB = {
    "host": os.getenv("PW_DB_HOST", "localhost"),
    "port": int(os.getenv("PW_DB_PORT", "3306")),
    "user": os.getenv("PW_DB_USER", "root"),
    "password": os.getenv("PW_DB_PASSWORD", ""),
    "database": os.getenv("PW_DB_NAME", "powerwash"),
}
DAYS_AHEAD = 365        # how far ahead to forecast
MIN_TRAIN_DAYS = 60     # minimum days of sales needed
TARGET = "total_sales_php"
AUTO_YES = "--yes" in sys.argv   # for scheduled runs (skips the YES question)

today = date.today()
yesterday = today - timedelta(days=1)

# ---------------- LOAD SALES (finished days only) ----------------
conn = mysql.connector.connect(**DB)
cur = conn.cursor()
cur.execute(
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
      AND o.paid_at < %s
    GROUP BY DATE(o.paid_at), b.name
    ORDER BY b.name, transaction_date
    """,
    (today,),
)
df = pd.DataFrame(cur.fetchall(), columns=["transaction_date", "branch", TARGET])

if df.empty:
    conn.close()
    raise SystemExit("No sales found in PowerWash orders. Nothing to learn from.")

df["transaction_date"] = pd.to_datetime(df["transaction_date"])
df[TARGET] = df[TARGET].astype(float)
BRANCHES = sorted(df["branch"].unique())

first_day = df["transaction_date"].min().date()
last_day = df["transaction_date"].max().date()
if (last_day - first_day).days + 1 < MIN_TRAIN_DAYS:
    conn.close()
    raise SystemExit(f"Need at least {MIN_TRAIN_DAYS} days of sales to forecast.")


# ---------------- SAME MODEL AS train_forecast.py ----------------
def design(frame):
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
    X = design(frame).to_numpy()
    y = frame[TARGET].to_numpy(dtype=float)
    A = X.T @ X + lam * np.eye(X.shape[1])
    return np.linalg.solve(A, X.T @ y)


def predict(frame, w):
    return np.clip(design(frame).to_numpy() @ w, 0, None)


# ---------------- QUICK ACCURACY CHECK (last 60 days held out) ----------------
cut = df["transaction_date"].max() - pd.Timedelta(days=60)
train, test = df[df["transaction_date"] <= cut], df[df["transaction_date"] > cut]
if len(train) and len(test):
    pred = predict(test, fit(train))
    actual = test[TARGET].to_numpy(dtype=float)
    mae = np.mean(np.abs(actual - pred))
    mape = np.mean(np.abs(actual - pred) / np.clip(actual, 1, None)) * 100
    print(f"Accuracy check (last 60 days): average error PHP {mae:,.2f} per branch-day ({mape:.1f}%)")

# ---------------- PREDICT TODAY AND THE NEXT 365 DAYS ----------------
w = fit(df)
future_dates = pd.date_range(today, date(today.year + 1, 12, 31), freq="D")
future = pd.DataFrame(
    [(d, b) for d in future_dates for b in BRANCHES],
    columns=["transaction_date", "branch"],
)
future["predicted_sales_php"] = predict(future, w).round(2)

# ---------------- SUMMARY ----------------
cur.execute("SELECT COUNT(*) FROM sales_forecasts WHERE forecast_date >= %s", (today,))
to_replace = cur.fetchone()[0]
cur.execute("SELECT COUNT(*) FROM sales_forecasts WHERE forecast_date < %s", (today,))
kept = cur.fetchone()[0]

print(f"\nLearned from sales: {first_day} to {last_day}")
print(f"Branches: {', '.join(BRANCHES)}")
print(f"New forecast: {future_dates[0].date()} to {future_dates[-1].date()} ({len(future)} rows)")
print(f"Old rows from {today} onward that will be REPLACED: {to_replace}")
print(f"Past rows before {today} that stay UNTOUCHED: {kept}")
print(future.head(4).to_string(index=False))

if not AUTO_YES:
    if input("\nType YES to replace the forecast: ").strip() != "YES":
        cur.close()
        conn.close()
        raise SystemExit("Cancelled. Nothing was changed.")

# ---------------- SAVE (delete future rows + insert new ones, all or nothing) ----------------
records = [
    (r.transaction_date.date(), r.branch, float(r.predicted_sales_php))
    for r in future.itertuples()
]

try:
    cur.execute("DELETE FROM sales_forecasts WHERE forecast_date >= %s", (today,))
    cur.executemany(
        "INSERT INTO sales_forecasts (forecast_date, branch, predicted_sales_php) VALUES (%s, %s, %s)",
        records,
    )
    conn.commit()
    print(f"\nDone. Replaced {to_replace} rows with {len(records)} new ones.")
except mysql.connector.Error as error:
    conn.rollback()
    print("\nMYSQL ERROR (nothing was changed):", error)
finally:
    cur.close()
    conn.close()