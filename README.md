# FraudGuard – Financial Transaction Fraud Detection

FraudGuard is a machine learning project I built to detect potentially fraudulent financial transactions.

I trained a Random Forest classifier using the BankSim dataset and built a web application around it. Users can check individual transactions or upload a CSV file to analyse multiple transactions.

### Links
- **Live App:** https://financial-transaction-fraud-detecti-three.vercel.app
- **API:** https://fraudguard-api-8dqm.onrender.com
- **API Docs:** https://fraudguard-api-8dqm.onrender.com/docs
- **GitHub:** https://github.com/Ashwini8686/financial-transaction-fraud-detection
- **Model:** https://huggingface.co/Ashwini86/fraudguard-model

## Features

- Predicts potential fraud in individual transactions.
- Displays the predicted fraud probability.
- Supports batch analysis through CSV uploads.
- Stores prediction history using SQLite.
- Provides dashboard statistics and prediction history management.
- Includes a health-check endpoint for the API.

## Tech Stack

| Component | Technologies |
|---|---|
| Language | Python, JavaScript |
| Data Processing | Pandas, NumPy |
| Machine Learning | Scikit-learn, Random Forest |
| Backend | FastAPI, Uvicorn |
| Frontend | React, Vite, Tailwind CSS |
| Database | SQLite |
| Deployment | Render, Vercel |
| Model Hosting | Hugging Face |

## Dataset

I used the **BankSim synthetic transaction dataset**.

| Details | Count |
|---|---:|
| Total transactions | 594,643 |
| Fraudulent transactions | 7,200 |
| Legitimate transactions | 587,443 |
| Fraud percentage | ~1.21% |

One challenge was the imbalance between legitimate and fraudulent transactions. I accounted for this during model training using balanced class weights.

## Model & Evaluation

I used a Random Forest classifier with the following configuration:

- Number of trees: 200
- Class weighting: `balanced`
- Random state: 42
- Decision threshold: 0.41

The preprocessing pipeline uses `StandardScaler` for numerical features and `OneHotEncoder` for categorical features.

I split the data chronologically into training, validation, and test sets to evaluate the model on later transactions.

### Test Set Results

| Metric | Score |
|---|---:|
| Average Precision | 0.9348 |
| Precision | 92.98% |
| Recall | 78.06% |
| F1-score | ~0.85 |
| Accuracy | ~99.70% |

The threshold was selected using validation data, targeting at least 80% recall while maintaining high precision.

**Confusion Matrix**

| | Predicted Legitimate | Predicted Fraud |
|---|---:|---:|
| Actual Legitimate | 98,970 | 67 |
| Actual Fraud | 237 | 843 |

Since the dataset is imbalanced, I focused more on precision, recall, F1-score, and Average Precision than accuracy alone.

These results are from synthetic data and should not be treated as guaranteed real-world banking performance.

## How It Works

1. The user enters transaction details or uploads a CSV file.
2. The React frontend sends the data to the FastAPI backend.
3. The saved preprocessing and Random Forest pipeline processes the input.
4. The model returns a fraud probability.
5. The application applies the decision threshold and displays the prediction.
6. Prediction records are stored in SQLite.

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
├── .gitignore
└── README.md
```

The trained model is hosted on Hugging Face and downloaded during the Render build.

## Run Locally

**1. Clone the repository**

```bash
git clone https://github.com/Ashwini8686/financial-transaction-fraud-detection.git
cd financial-transaction-fraud-detection
```

**2. Set up the backend**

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

**5. Start the frontend**

```powershell
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Then run:

```bash
npm run dev
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/predict` | Transaction prediction |
| GET | `/transactions` | Prediction history |
| GET | `/dashboard/stats` | Dashboard statistics |
| DELETE | `/transactions/{id}` | Delete a prediction |
| DELETE | `/transactions` | Clear history |

## Limitations

- BankSim contains synthetic rather than real banking transactions.
- A predicted fraud probability is a risk estimate, not confirmation of fraud.
- The current Render deployment uses ephemeral SQLite storage, so history may be lost after a restart.

## Future Work

- Test additional classification models.
- Improve prediction explainability.
- Add persistent database storage.
- Monitor model performance and data drift.

---

**Ashwini**  
Built as a project to explore machine learning and full-stack application development.