from pathlib import Path
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import csv
import io
import os
import sqlite3

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", str(BASE_DIR / "Models" / "fraud_detection_pipeline.joblib")))
DATABASE_PATH = Path(os.getenv("DATABASE_PATH", str(BASE_DIR / "Data" / "fraudguard.db")))

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model artifact not found: {MODEL_PATH}")

saved_artifact = joblib.load(MODEL_PATH)
preprocessor = saved_artifact["preprocessor"]
model = saved_artifact["model"]
DEFAULT_THRESHOLD = float(saved_artifact["threshold"])
FEATURE_COLUMNS = list(preprocessor.feature_names_in_)


def get_connection():
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                age TEXT NOT NULL, gender TEXT NOT NULL, merchant TEXT NOT NULL,
                category TEXT NOT NULL, step INTEGER NOT NULL, amount REAL NOT NULL,
                previous_transaction_count INTEGER NOT NULL,
                previous_average_amount REAL NOT NULL, has_previous_history INTEGER NOT NULL,
                fraud_probability REAL NOT NULL, threshold REAL NOT NULL,
                prediction INTEGER NOT NULL, result TEXT NOT NULL, created_at TEXT NOT NULL,
                analyst_action TEXT NOT NULL DEFAULT 'Pending'
            )
        """)
        columns = {row["name"] for row in connection.execute("PRAGMA table_info(transactions)")}
        if "analyst_action" not in columns:
            connection.execute("ALTER TABLE transactions ADD COLUMN analyst_action TEXT NOT NULL DEFAULT 'Pending'")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at)")
        connection.execute("CREATE INDEX IF NOT EXISTS idx_transactions_prediction ON transactions(prediction)")


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="FraudGuard Transaction Risk API",
    description="Random Forest risk scoring, batch audit, and analyst triage history.",
    version="3.0.0",
    lifespan=lifespan,
)

origins = [
    "http://localhost:5173", "http://localhost:5174",
    "http://127.0.0.1:5173", "http://127.0.0.1:5174",
]
frontend_origin = os.getenv("FRONTEND_ORIGIN", "").strip().rstrip("/")
if frontend_origin:
    origins.append(frontend_origin)

app.add_middleware(
    CORSMiddleware, allow_origins=origins,
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)


class TransactionInput(BaseModel):
    age: str = Field(pattern=r"^[0-6U]$")
    gender: str = Field(pattern=r"^[FMEU]$")
    merchant: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=100)
    step: int = Field(ge=0)
    amount: float = Field(ge=0)
    previous_transaction_count: int = Field(ge=0)
    previous_average_amount: float = Field(ge=0)
    has_previous_history: int = Field(ge=0, le=1)


class BatchInput(BaseModel):
    transactions: list[TransactionInput] = Field(min_length=1, max_length=5000)
    threshold_override: float = Field(default=DEFAULT_THRESHOLD, ge=0.01, le=0.99)


class AnalystActionInput(BaseModel):
    analyst_action: str = Field(pattern=r"^(Pending|Confirmed fraud|Marked legitimate|Escalated)$")


def validate_threshold(value: float | None) -> float:
    selected = DEFAULT_THRESHOLD if value is None else value
    if not 0.01 <= selected <= 0.99:
        raise HTTPException(status_code=422, detail="threshold_override must be between 0.01 and 0.99")
    return float(selected)


def score_rows(rows, selected_threshold):
    frame = pd.DataFrame(rows, columns=FEATURE_COLUMNS)
    probabilities = model.predict_proba(preprocessor.transform(frame))[:, 1]
    results = []
    for row, probability in zip(rows, probabilities):
        probability = float(probability)
        prediction = int(probability >= selected_threshold)
        results.append({
            **row,
            "fraud_probability": round(probability, 6),
            "threshold": selected_threshold,
            "prediction": prediction,
            "result": "Fraudulent" if prediction else "Legitimate",
            "risk_tier": "High risk" if prediction else ("Review" if probability >= selected_threshold * 0.5 else "Low risk"),
        })
    return results


@app.get("/")
def home():
    return {"message": "FraudGuard API is running", "model": saved_artifact.get("model_name", "Random Forest"), "threshold": DEFAULT_THRESHOLD}


@app.get("/health")
def health():
    return {"status": "healthy", "model_loaded": model is not None, "database_exists": DATABASE_PATH.exists()}


@app.get("/model/info")
def model_info():
    return {"model_name": saved_artifact.get("model_name", "Random Forest"), "default_threshold": DEFAULT_THRESHOLD, "features": FEATURE_COLUMNS, "test_average_precision": 0.9348}


@app.post("/predict")
def predict_transaction(transaction: TransactionInput, threshold_override: float | None = Query(default=None, ge=0.01, le=0.99)):
    selected_threshold = validate_threshold(threshold_override)
    row = transaction.model_dump()
    try:
        scored = score_rows([row], selected_threshold)[0]
        created_at = datetime.now(timezone.utc).isoformat()
        with get_connection() as connection:
            cursor = connection.execute("""
                INSERT INTO transactions (
                    age, gender, merchant, category, step, amount,
                    previous_transaction_count, previous_average_amount,
                    has_previous_history, fraud_probability, threshold,
                    prediction, result, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                row["age"], row["gender"], row["merchant"], row["category"], row["step"],
                row["amount"], row["previous_transaction_count"], row["previous_average_amount"],
                row["has_previous_history"], scored["fraud_probability"], selected_threshold,
                scored["prediction"], scored["result"], created_at,
            ))
            transaction_id = cursor.lastrowid
        return {"id": transaction_id, **scored, "created_at": created_at}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Transaction scoring or persistence failed")


@app.post("/predict/batch")
def predict_batch(payload: BatchInput):
    try:
        rows = [item.model_dump() for item in payload.transactions]
        return {"total_scored": len(rows), "threshold": payload.threshold_override, "results": score_rows(rows, payload.threshold_override)}
    except Exception:
        raise HTTPException(status_code=500, detail="Batch scoring failed")


@app.get("/transactions")
def get_transactions(
    search: str = Query(default="", max_length=100),
    prediction: int | None = Query(default=None, ge=0, le=1),
    limit: int = Query(default=100, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
):
    conditions, params = [], []
    if search.strip():
        term = f"%{search.strip()}%"
        conditions.append("(merchant LIKE ? OR category LIKE ? OR result LIKE ?)")
        params.extend([term, term, term])
    if prediction is not None:
        conditions.append("prediction = ?")
        params.append(prediction)
    where = "WHERE " + " AND ".join(conditions) if conditions else ""
    with get_connection() as connection:
        total = connection.execute(f"SELECT COUNT(*) FROM transactions {where}", params).fetchone()[0]
        rows = connection.execute(f"SELECT * FROM transactions {where} ORDER BY id DESC LIMIT ? OFFSET ?", params + [limit, offset]).fetchall()
    return {"total": total, "limit": limit, "offset": offset, "transactions": [dict(row) for row in rows]}


@app.patch("/transactions/{transaction_id}/action")
def update_analyst_action(transaction_id: int, payload: AnalystActionInput):
    with get_connection() as connection:
        cursor = connection.execute("UPDATE transactions SET analyst_action = ? WHERE id = ?", (payload.analyst_action, transaction_id))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"id": transaction_id, "analyst_action": payload.analyst_action}


@app.get("/dashboard/stats")
def dashboard_stats():
    with get_connection() as connection:
        row = connection.execute("""
            SELECT COUNT(*) AS total_transactions,
            SUM(CASE WHEN prediction=1 THEN 1 ELSE 0 END) AS fraud_detected,
            SUM(CASE WHEN prediction=0 THEN 1 ELSE 0 END) AS legitimate,
            AVG(fraud_probability) AS average_probability
            FROM transactions
        """).fetchone()
    total, fraud, legitimate = row["total_transactions"] or 0, row["fraud_detected"] or 0, row["legitimate"] or 0
    return {"total_transactions": total, "fraud_detected": fraud, "legitimate": legitimate,
            "fraud_rate": round(fraud / total * 100, 2) if total else 0,
            "average_probability": round(row["average_probability"] or 0, 4)}


@app.delete("/transactions/{transaction_id}")
def delete_transaction(transaction_id: int):
    with get_connection() as connection:
        cursor = connection.execute("DELETE FROM transactions WHERE id = ?", (transaction_id,))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"message": "Transaction deleted", "id": transaction_id}


@app.delete("/transactions")
def clear_transactions():
    with get_connection() as connection:
        count = connection.execute("DELETE FROM transactions").rowcount
    return {"message": "Transaction history cleared", "deleted_count": count}

