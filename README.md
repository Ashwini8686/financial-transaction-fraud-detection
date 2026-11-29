# FraudGuard — Financial Transaction Fraud Detection System

FraudGuard is an end-to-end machine learning application for identifying potentially fraudulent financial transactions. It combines a trained Random Forest pipeline, a FastAPI prediction service, a React frontend, and SQLite-backed prediction history.

## Features

- Transaction fraud prediction using a trained Random Forest model.
- Fraud probability scoring and configurable decision threshold.
- FastAPI REST API with request validation.
- React and Tailwind CSS dashboard.
- Persistent prediction history using SQLite.
- Search and filter saved predictions.
- Individual transaction deletion and history clearing.
- Dashboard statistics based on saved predictions.
- Model evaluation metrics and confusion-matrix information.

## Technology Stack

| Layer | Technology |
|---|---|
| Programming | Python, JavaScript |
| Data analysis | Pandas, NumPy |
| Machine learning | Scikit-learn, Random Forest |
| Backend | FastAPI, Uvicorn |
| Frontend | React, Vite, Tailwind CSS |
| Icons | Lucide React |
| Database | SQLite |
| Backend deployment | Render |
| Frontend deployment | Vercel |

## Dataset

The project uses the BankSim synthetic transaction dataset.

- Total records: 594,643
- Fraudulent records: 7,200
- Legitimate records: 587,443
- Fraud prevalence: approximately 1.21%

The dataset is synthetic. Results should not be interpreted as guaranteed real-world banking performance.

## Machine Learning Evaluation

The selected Random Forest model was evaluated using a chronological train/validation/test split.

| Metric | Test result |
|---|---:|
| Average Precision | 0.9348 |
| Fraud precision | 92.98% |
| Fraud recall | 78.06% |
| F1-score | Approximately 0.85 |
| Decision threshold | 0.41 |

The decision threshold was selected using validation data.

Test confusion matrix:

| | Predicted legitimate | Predicted fraud |
|---|---:|---:|
| Actual legitimate | 98,970 | 67 |
| Actual fraud | 237 | 843 |

Accuracy alone is not emphasized because the dataset is highly imbalanced.

## Project Structure

```text
financial-transaction-fraud-detection/
├── API/
│   └── main.py
├── Models/
│   └── fraud_detection_pipeline.joblib
├── Data/
│   └── fraudguard.db
├── frontend/
│   ├── src/
│   ├── package.json
│   ├── vercel.json
│   └── .env.example
├── backups/
├── requirements.txt
├── render.yaml
├── .gitignore
└── README.md
```

The SQLite database is generated at runtime and should not be committed to Git.

## Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/Ashwini8686/financial-transaction-fraud-detection.git
cd financial-transaction-fraud-detection
```

### 2. Create and activate a Python environment

```bash
python -m venv .venv
```

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

```bash
pip install -r requirements.txt
```

### 4. Start the backend

```bash
uvicorn API.main:app --reload
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### 5. Install frontend dependencies

```bash
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API information |
| GET | `/health` | Health status |
| POST | `/predict` | Predict a transaction |
| GET | `/transactions` | Retrieve prediction history |
| GET | `/dashboard/stats` | Retrieve dashboard statistics |
| DELETE | `/transactions/{id}` | Delete one transaction |
| DELETE | `/transactions` | Clear transaction history |

## Deployment

### Backend — Render

- Connect the GitHub repository to Render.
- Use the included `render.yaml` blueprint.
- Configure `FRONTEND_ORIGIN` with the deployed Vercel frontend origin.
- Ensure the persistent disk is mounted at `/opt/render/project/src/Data`.
- Deploy and verify `/health`.

### Frontend — Vercel

- Import the GitHub repository into Vercel.
- Set the root directory to `frontend`.
- Configure `VITE_API_URL` with the deployed Render API URL.
- Build command: `npm run build`.
- Output directory: `dist`.
- Deploy and verify the application.

## Limitations

- BankSim is synthetic data, not actual banking transaction data.
- Predictions are model-generated risk assessments, not confirmed fraud findings.
- Model performance on this dataset does not guarantee performance on unseen real-world financial systems.
- The application is an educational and demonstration project, not a production banking security system.

## Author

Developed as a machine learning and full-stack engineering project.
