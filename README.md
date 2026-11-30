# FraudGuard — Financial Transaction Fraud Detection System

**FraudGuard** is an end-to-end machine learning application that identifies potentially fraudulent financial transactions. It combines a Random Forest classification pipeline, a FastAPI backend, and a React dashboard to provide transaction risk scores, fraud predictions, and prediction-history management.

**Live application:** https://financial-transaction-fraud-detecti-three.vercel.app
**Backend API:** https://fraudguard-api-8dqm.onrender.com
**API documentation:** https://fraudguard-api-8dqm.onrender.com/docs
**Source code:** https://github.com/Ashwini8686/financial-transaction-fraud-detection
**Trained model:** https://huggingface.co/Ashwini86/fraudguard-model

---

## Features

- Fraud prediction using a trained Random Forest model.
- Transaction-level fraud probability scoring.
- Configurable classification decision threshold.
- Interactive dashboard for transaction analysis.
- Batch CSV transaction analysis.
- Prediction history stored using SQLite.
- Search, filter, and delete saved predictions.
- Dashboard statistics based on prediction history.
- Model evaluation metrics and confusion-matrix information.
- REST API with request validation and health checks.

## Technology Stack

| Layer | Technologies |
|---|---|
| Programming | Python, JavaScript |
| Data analysis | Pandas, NumPy |
| Machine learning | Scikit-learn, Random Forest |
| Backend | FastAPI, Uvicorn |
| Frontend | React, Vite, Tailwind CSS |
| Icons | Lucide React |
| Database | SQLite |
| Model hosting | Hugging Face |
| Backend deployment | Render |
| Frontend deployment | Vercel |
| Version control | Git, GitHub |

## System Architecture

```text
                 User
                  |
                  v
          React + Vite Frontend
             (Vercel)
                  |
             HTTP Requests
                  |
                  v
            FastAPI Backend
              (Render)
                  |
          +-------+-------+
          |               |
          v               v
    Random Forest       SQLite
    ML Pipeline       Prediction
          |             History
          |
          v
    Fraud Probability
          |
          v
    Decision Threshold
          |
          v
   Fraud Risk Prediction
          |
          v
    Frontend Dashboard
```

## Dataset

FraudGuard uses the **BankSim synthetic transaction dataset**.

| Dataset information | Count |
|---|---:|
| Total transactions | 594,643 |
| Fraudulent transactions | 7,200 |
| Legitimate transactions | 587,443 |
| Fraud prevalence | Approximately 1.21% |

The dataset is synthetic and does not represent actual banking transactions.

## Machine Learning Approach

The selected model is a Random Forest classifier.

The model development process includes:

1. Data exploration and preprocessing.
2. Feature engineering.
3. Chronological train, validation, and test splitting.
4. Handling class imbalance.
5. Feature scaling and categorical encoding.
6. Random Forest model training.
7. Validation-based decision threshold selection.
8. Final evaluation on the chronological test set.

The preprocessing pipeline uses StandardScaler for numerical features and OneHotEncoder for categorical features.

### Model configuration

| Parameter | Value |
|---|---|
| Algorithm | Random Forest |
| Number of estimators | 200 |
| Class weighting | Balanced |
| Random state | 42 |
| Parallel processing | All available cores |
| Decision threshold | 0.41 |

### Test-set evaluation

| Metric | Result |
|---|---:|
| Average Precision | 0.9348 |
| Fraud precision | 92.98% |
| Fraud recall | 78.06% |
| F1-score | Approximately 0.85 |
| Accuracy | Approximately 99.70% |

**Test confusion matrix**

| | Predicted legitimate | Predicted fraud |
|---|---:|---:|
| Actual legitimate | 98,970 | 67 |
| Actual fraud | 237 | 843 |

The decision threshold of 0.41 was selected using validation data, targeting high precision while maintaining a minimum recall of 80% on validation data.

Because the dataset is highly imbalanced, Average Precision, precision, recall, and F1-score are more informative than accuracy alone.

These results describe performance on the synthetic dataset's chronological test split. They do not guarantee equivalent performance on real financial transactions.

## Project Structure

```text
financial-transaction-fraud-detection/
│
├── API/
│   └── main.py
│
├── Models/
│   └── fraud_detection_pipeline.joblib
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── .env.example
│
├── requirements.txt
├── render.yaml
├── .gitignore
└── README.md
```

The trained model is hosted on Hugging Face rather than committed to GitHub. Render downloads it during the build process.

The SQLite database is created at runtime and is not committed to the repository.

## Run Locally

### Prerequisites

- Python 3.11 or compatible version
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Ashwini8686/financial-transaction-fraud-detection.git
cd financial-transaction-fraud-detection
```

### 2. Create and activate a virtual environment

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

```powershell
pip install -r requirements.txt
```

### 4. Download the trained model

```powershell
New-Item -ItemType Directory -Force Models
python -c "from huggingface_hub import hf_hub_download; hf_hub_download(repo_id='Ashwini86/fraudguard-model', filename='fraud_detection_pipeline.joblib', local_dir='Models')"
```

### 5. Start the backend

From the project root:

```powershell
uvicorn API.main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

Interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

### 6. Configure the frontend

Open another terminal:

```powershell
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://127.0.0.1:8000
```

### 7. Start the frontend

```powershell
npm run dev
```

Open the local Vite URL shown in the terminal.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API information |
| GET | `/health` | Backend and model health status |
| POST | `/predict` | Predict transaction fraud risk |
| GET | `/transactions` | Retrieve prediction history |
| GET | `/dashboard/stats` | Retrieve dashboard statistics |
| DELETE | `/transactions/{id}` | Delete an individual prediction |
| DELETE | `/transactions` | Clear prediction history |

## Deployment

### Frontend — Vercel

- GitHub repository connected to Vercel.
- Root directory: `frontend`.
- Framework: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.
- Environment variable: `VITE_API_URL`.

### Backend — Render

- GitHub repository connected to Render.
- Deployment configuration: `render.yaml`.
- Application server: Uvicorn.
- Model downloaded from Hugging Face during the build.
- Environment variable: `MODEL_PATH`.
- Frontend CORS origin configured through `FRONTEND_ORIGIN`.

The current free-tier deployment uses `/tmp/fraudguard.db` for SQLite storage. This filesystem is ephemeral, so prediction history may be lost when the service restarts or redeploys.

## Limitations

- BankSim is synthetic data, not real-world banking data.
- Predictions are risk estimates, not confirmed fraud findings.
- Model performance on synthetic data does not guarantee real-world performance.
- The current SQLite deployment uses ephemeral storage.
- The application is an educational and demonstration project, not a production banking security system.

## Future Improvements

- Integrate real-world transaction data where legally and appropriately available.
- Explore additional machine learning models and calibration techniques.
- Add monitoring for model performance and data drift.
- Introduce persistent database storage.
- Improve explainability of individual transaction predictions.
- Expand automated testing and deployment checks.

## Author

**Ashwini**

Developed as an end-to-end machine learning and full-stack engineering project.
