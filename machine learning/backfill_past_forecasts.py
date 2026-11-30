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

WANT_START = date(2025, 1, 1)    # earliest date you would like predictions for
REAL_START = date(2026, 11, 24)  # first date that already has a real forecast (never touched)
MIN_TRAIN_DAYS = 180             # days of sales needed before the first backfilled date
TARGET = "total_sales_php"

# ---------------- LOAD SALES FROM MYSQL ----------------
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
    GROUP BY DATE(o.paid_at), b.name
    ORDER BY b.name, transaction_date
    """
)
df = pd.DataFrame(cur.fetchall(), columns=["transaction_date", "branch", TARGET])
df["transaction_date"] = pd.to_datetime(df["transaction_date"])
df[TARGET] = df[TARGET].astype(float)
BRANCHES = sorted(df["branch"].unique())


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


# ---------------- WORK OUT THE DATE RANGE ----------------
first_data = df["transaction_date"].min().date()
start = max(WANT_START, first_data + timedelta(days=MIN_TRAIN_DAYS))
if start.day != 1:  # begin on the 1st so whole months are complete
    start = (start.replace(day=1) + timedelta(days=32)).replace(day=1)
end = REAL_START - timedelta(days=1)

if start > end:
    cur.close()
    conn.close()
    raise SystemExit("Not enough sales history before the real forecasts begin.")

print(f"Sales data starts on {first_data}")
print(f"Branches: {', '.join(BRANCHES)}")
print(f"Backfill range: {start} to {end}")

# ---------------- PREDICT EACH PAST DAY ----------------
# Each day is predicted using ONLY sales from before that day.
parts = []
for d in pd.date_range(start, end):
    train = df[df["transaction_date"] < d]
    w = fit(train)
    day = pd.DataFrame({"transaction_date": [d] * len(BRANCHES), "branch": BRANCHES})
    day["predicted_sales_php"] = predict(day, w).round(2)
    parts.append(day)

out = pd.concat(parts, ignore_index=True)

# ---------------- QUICK ACCURACY CHECK ----------------
check = out.merge(df, on=["transaction_date", "branch"])
if len(check):
    err = (check[TARGET] - check["predicted_sales_php"]).abs()
    mape = (err / check[TARGET].clip(lower=1)).mean() * 100
    print(f"\nCompared with real sales: average error PHP {err.mean():,.2f} per branch-day ({mape:.1f}%)")

print(f"Rows to save: {len(out)}")
print(out.head(4).to_string(index=False))

# ---------------- CONFIRM AND SAVE ----------------
if input("\nType YES to save these rows to MySQL: ").strip() != "YES":
    cur.close()
    conn.close()
    raise SystemExit("Cancelled. Nothing was saved.")

records = [
    (r.transaction_date.date(), r.branch, float(r.predicted_sales_php))
    for r in out.itertuples()
]

try:
    cur.executemany(
        "INSERT IGNORE INTO sales_forecasts "
        "(forecast_date, branch, predicted_sales_php) "
        "VALUES (%s, %s, %s)",
        records,
    )
    inserted = cur.rowcount
    conn.commit()
    print(f"\nInserted {inserted} missing rows ({start} to {end}).")
    print("Existing forecast records were preserved.")
except mysql.connector.Error as error:
    conn.rollback()
    print("\nMYSQL ERROR:", error)
finally:
    cur.close()
    conn.close()