# FraudGuard – Financial Transaction Fraud Detection

FraudGuard is a machine learning project I built to detect potentially fraudulent financial transactions. It uses a Random Forest model trained on BankSim data and provides a web interface for checking individual transactions and analysing CSV files.

**Live Demo:** [FraudGuard](https://financial-transaction-fraud-detecti-three.vercel.app)  
**API Docs:** [FastAPI](https://fraudguard-api-8dqm.onrender.com/docs)  
**GitHub:** [Source Code](https://github.com/Ashwini8686/financial-transaction-fraud-detection)  
**Model:** [Hugging Face](https://huggingface.co/Ashwini86/fraudguard-model)

## Features

- Predicts fraud risk for individual transactions.
- Displays the predicted fraud probability.
- Supports batch analysis through CSV uploads.
- Stores prediction history using SQLite.
- Provides dashboard statistics and prediction history management.
- Exposes prediction and history operations through a REST API.

## Tech Stack

| Component | Technology |
|---|---|
| Language | Python, JavaScript |
| Data processing | Pandas, NumPy |
| Machine Learning | Scikit-learn, Random Forest |
| Backend | FastAPI, Uvicorn |
| Frontend | React, Vite, Tailwind CSS |
| Database | SQLite |
| Model hosting | Hugging Face |
| Deployment | Render, Vercel |

## Dataset

I used the **BankSim synthetic transaction dataset** for training and evaluation.

| Details | Count |
|---|---:|
| Total transactions | 594,643 |
| Legitimate transactions | 587,443 |
| Fraudulent transactions | 7,200 |
| Fraud percentage | 1.21% |

Since fraudulent transactions represent a small portion of the dataset, class imbalance was an important part of the model development process.

## Model and Evaluation

I trained a Random Forest classifier with 200 estimators and balanced class weights. The preprocessing pipeline uses `StandardScaler` for numerical features and `OneHotEncoder` for categorical features.

I used a chronological train-validation-test split to evaluate the model on later transactions rather than relying on a random split.

The classification threshold was selected using validation data. I chose **0.41** to target at least 80% recall while maintaining high precision.

### Test Set Results

| Metric | Score |
|---|---:|
| Average Precision | 0.9348 |
| Precision | 92.98% |
| Recall | 78.06% |
| F1-score | ~0.85 |
| Accuracy | ~99.70% |

**Confusion Matrix**

| | Predicted Legitimate | Predicted Fraud |
|---|---:|---:|
| Actual Legitimate | 98,970 | 67 |
| Actual Fraud | 237 | 843 |

I focused on Average Precision, precision, and recall because accuracy alone can be misleading with an imbalanced dataset.

These results are from a synthetic dataset and do not guarantee similar performance on real banking transactions.

## How It Works

1. The user enters transaction details or uploads a CSV file.
2. The React frontend sends the data to the FastAPI backend.
3. The backend processes the input using the saved ML pipeline.
4. The model returns a fraud probability.
5. The configured threshold is used to generate the prediction.
6. The result is displayed and stored in SQLite.

## Project Structure

```text
financial-transaction-fraud-detection/
│
├── API/
│   └── main.py
├── Models/
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── requirements.txt
├── render.yaml
└── README.md
```

The trained model is hosted on Hugging Face and downloaded during the Render build.

## Run Locally

**1. Clone the repository**

```bash
git clone https://github.com/Ashwini8686/financial-transaction-fraud-detection.git
cd financial-transaction-fraud-detection
```

**2. Set up the Python environment**

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**3. Download the model**

```powershell
New-Item -ItemType Directory -Force Models
python -c "from huggingface_hub import hf_hub_download; hf_hub_download(repo_id='Ashwini86/fraudguard-model', filename='fraud_detection_pipeline.joblib', local_dir='Models')"
```

**4. Start the backend**

```powershell
uvicorn API.main:app --reload
```

**5. Set up and start the frontend**

```powershell
cd frontend
npm install
```

Create a `.env` file inside `frontend`:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Then run:

```powershell
npm run dev
```

## Deployment

- Frontend deployed on Vercel.
- Backend deployed on Render.
- Model hosted on Hugging Face.
- SQLite used for prediction history.

**Note:** The current Render deployment uses ephemeral storage for SQLite. Prediction history may be lost when the service restarts or redeploys.

## Limitations

- BankSim is synthetic data, not real banking data.
- Predictions indicate risk, not confirmed fraud.
- Performance on synthetic data may differ from real-world performance.
- Persistent database storage is not configured in the current deployment.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.