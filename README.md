<div align="center">

# ?? GradeGuard AI

[![Live Demo](https://img.shields.io/badge/🌐_Live_Demo-gradeguard--ai.vercel.app-22c55e?style=for-the-badge)](https://gradeguard-ai.vercel.app)


### Grade Change Intelligence for Paper Making Processes


**🎥 [Watch the 4-Minute Demo Video](https://drive.google.com/file/d/1An8-ofBIBfzU0ZcQ6uN5hgMa5TxtIvK3/view?usp=sharing)**

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![PyTorch](https://img.shields.io/badge/PyTorch-Bi--LSTM-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![FastAPI](https://img.shields.io/badge/FastAPI-WebSocket-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![XGBoost](https://img.shields.io/badge/XGBoost-SHAP-FF6600?style=for-the-badge)](https://xgboost.readthedocs.io)

<br/>

> **Predicts Basis Weight off-spec deviations 3–5 minutes before quality limits are breached during paper mill grade transitions. Recommends corrective setpoint actions with full explainability, causal discovery, and counterfactual simulation — trained on 500 simulated grade change events.**

<br/>

| Model | Validation F1 | Validation ROC-AUC | New Correlations Found | Simulated Events |
|:---:|:---:|:---:|:---:|:---:|
| **Bi-LSTM + Attention** | **91.75%** | **97.28%** | **6 NEW** | **500** |

</div>

---

## ?? Problem Statement

During **grade change transitions** in paper mills, **Basis Weight** (GSM) frequently deviates more than 2.5% from the target setpoint — producing off-spec paper, breaking the web, and wasting hundreds of metres of material and lakhs of rupees **per transition**.

The existing Honeywell QCS system can ramp setpoints during grade changes but:
- ? Cannot **predict** deviations before they happen
- ? Cannot **explain** which process variable is causing the deviation
- ? Cannot **learn** from historical operator decisions
- ? Cannot **quantify** the business cost of inaction

**GradeGuard AI adds a complete intelligence layer on top of QCS** — real-time prediction, explainability, causal discovery, historical retrieval, and counterfactual simulation — all in one industrial HMI dashboard.

---

## ? Key Features

### ?? 1. Bi-LSTM + Attention Prediction Engine
- Predicts Basis Weight off-spec probability **3–5 minutes ahead**
- Input: 10-timestep sliding window × 8 process variables
- Architecture: 2 LSTM layers (64 units) + Attention mechanism + Sigmoid
- **Validation F1: 91.75% | ROC-AUC: 97.28%** on simulated data (the same 20% validation split was used to pick the best epoch, so this is not a separate test score)
- Streams live at 200Hz via WebSocket

### ?? 2. XGBoost + SHAP Explainability
- Explains **WHY** Basis Weight is deviating — not just that it is
- SHAP TreeExplainer ranks top 5 contributing variables per prediction
- Direction of impact: which variables to increase vs decrease
- Every suggestion tagged: `SOURCE: XGBoost-SHAP | 500-event simulated training`

### ??? 3. Granger Causality Discovery Engine
- Discovers **NEW causal relationships** not in existing recipe documentation
- Granger F-test on all variable pairs at lags 1–5 timesteps
- Result: **6 NEW undocumented relationships** found from 9 total
- Visualized as interactive directed node graph with strength values

### ?? 4. DTW Historical RAG Retriever
- Finds most similar past transitions using **Dynamic Time Warping** on 8-variable trajectories
- Retrieves what corrective actions worked in matching events
- Generates cited recommendations with specific event IDs and similarity scores

### ?? 5. Counterfactual Three-Future Simulation
Simultaneously models **3 futures** from the current machine state:

| Future | Description |
|---|---|
| ?? **Do Nothing** | Status quo — worst-case deviation trajectory |
| ?? **Recommended Action** | Optimal setpoint applied — stabilization time + confidence |
| ?? **Alternative Action** | Second-best option for operator comparison |

**Business Impact Calculator (per transition):**
- ?? Paper saved: `savings_min × machine_speed` metres  
- ?? Cost avoided: `paper_saved × ?62/kg`  
- ?? CO2 avoided: `savings_min × 273 kg/min`

### ?? 6. Human-in-the-Loop (HITL) Feedback Loop
- Operator **accepts or rejects** every recommendation
- Decision logged: `{action, accepted, confidence, timestamp}` to `/feedback`
- Accept rate, confidence boost, and stabilization outcome all recorded

---

## ??? Architecture

```
+------------------+     +------------------------------------------+
|  REACT FRONTEND  |     |            FASTAPI ML BACKEND            |
|  Industrial HMI  |?---?|                                          |
|                  | WS  |  Bi-LSTM Predictor    Granger Engine     |
|  Live BW Monitor |HTTP |  (Val F1: 91.75%)     (6 NEW links)      |
|  3-Future Sim    |     |                                          |
|  AI Rec Panel    |     |  XGBoost + SHAP       DTW Historical     |
|  Causal Map      |     |  Explainer            RAG (500 events)   |
|  Digital Twin    |     |                                          |
|  HITL Feedback   |     |  Counterfactual       Recipe Constraint  |
|                  |     |  3-Future Engine      Validator          |
+------------------+     +------------------------------------------+
        |                              |
        ?                              ?
+------------------+     +------------------------------------------+
|  Gemini 2.5 Flash|     |  SQLite DB: 500 Simulated Grade Changes  |
|  LLM Root Cause  |     |  recipes.py: Process Limits per Grade    |
+------------------+     +------------------------------------------+
```

---

## ?? Dashboard Panels

| Panel | What It Shows |
|---|---|
| **Live BW Monitor** | Real-time BW chart · Phase progress (PRE-CHANGE?TRANSITION?STABILIZING?STEADY STATE) · ±5% control band · ±2.5% alarm band |
| **Risk Gauge** | LSTM probability gauge · Live break risk % |
| **AI Recommendation** | DTW-cited setpoint correction · SHAP contribution bars · Confidence score · Accept/Reject HITL buttons |
| **Three-Future Simulation** | Counterfactual trajectories · Minutes saved · Business ROI (paper, ?, CO2) |
| **Causal Discovery** | Granger node graph · NEW vs KNOWN · Strongest discovery insight |
| **Digital Twin** | SVG: Stock Chest?Headbox?Wire?Press?Dryers?Calender?Reel · Live health status |

---

## ??? Tech Stack

| Layer | Technology |
|---|---|
| ML — Prediction | PyTorch Bi-LSTM + Attention |
| ML — Explanation | XGBoost + SHAP TreeExplainer |
| ML — Causality | Granger Causality (statsmodels) |
| ML — Retrieval | DTW (custom DP, no external lib) |
| ML — Simulation | Counterfactual Physics Engine |
| Backend | FastAPI + WebSocket + SQLite |
| Frontend | React 19 + TypeScript + Tailwind CSS |
| LLM | Gemini 2.5 Flash (Google AI) |
| Data | 500 simulated grade change events (`backend/data/generate_data.py`) |

---

## ?? Project Structure

```
GradeGuard/
+-- backend/
¦   +-- main.py                  # FastAPI — 7 REST endpoints + WebSocket
¦   +-- requirements.txt
¦   +-- data/
¦   ¦   +-- generate_data.py     # Physics-accurate data generator
¦   ¦   +-- recipes.py           # Grade recipe process limits
¦   ¦   +-- events_timeseries.csv
¦   ¦   +-- events_summary.csv
¦   +-- ml/
¦       +-- lstm_predictor.py    # Bi-LSTM + Attention (train + infer)
¦       +-- xgboost_explainer.py # XGBoost + SHAP
¦       +-- granger_causality.py # Granger causal discovery
¦       +-- dtw_retriever.py     # DTW historical RAG
¦       +-- counterfactual.py    # Three-future simulation
¦       +-- lstm_model.pth       # Trained LSTM weights
¦       +-- xgb_model.pkl        # Trained XGBoost model
¦       +-- scaler.pkl           # MinMaxScaler
+-- gradeguard-ai/               # React + Vite frontend
    +-- src/
    ¦   +-- App.tsx
    ¦   +-- components/
    ¦   ¦   +-- LiveMonitorPanel.tsx
    ¦   ¦   +-- SimulationPanel.tsx
    ¦   ¦   +-- AiReasoningPanel.tsx
    ¦   ¦   +-- CausalDiscoveryPanel.tsx
    ¦   ¦   +-- DigitalTwinModal.tsx
    ¦   ¦   +-- FullCausalMapModal.tsx
    ¦   +-- data/presets.ts      # 6 grade combinations
    +-- server.ts                # Express ? Gemini proxy
```

---

## ?? Setup & Run

### 1. Train Models

```bash
cd backend
pip install -r requirements.txt
python data/generate_data.py      # Generate 500 simulated grade change events
python ml/lstm_predictor.py       # Train Bi-LSTM
python ml/xgboost_explainer.py    # Train XGBoost + SHAP
python ml/granger_causality.py    # Run causal analysis
python ml/dtw_retriever.py        # Precompute DTW embeddings
```

### 2. Start ML Backend

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Start Frontend

```bash
cd gradeguard-ai
npm install
# Add GEMINI_API_KEY=your_key to .env
npm run dev
```

Dashboard: `http://localhost:5173`

---

## 🚀 Deployment

| Part | Where | How |
|---|---|---|
| Frontend (`gradeguard-ai/`) | Vercel | Root directory `gradeguard-ai`. `vercel.json` builds the Vite app, and `api/ai-insights.js` serves the Gemini diagnostic as a serverless function. Set `VITE_ML_API` to the backend URL. `GEMINI_API_KEY` is optional: without it, the built-in rules engine answers. |
| ML backend (`backend/`) | Hugging Face Spaces (Docker) or Cloud Run | `backend/Dockerfile` uses CPU-only PyTorch and runs on port 7860 (or `$PORT`). REST and the `/ws/live` WebSocket are served from the same URL. |

## ?? API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | Model load status |
| `/predict` | POST | Bi-LSTM off-spec probability |
| `/recommend` | POST | DTW recommendation + SHAP factors |
| `/counterfactual` | POST | Three-future trajectory simulation |
| `/correlations` | GET | Granger causal graph |
| `/feedback` | POST | Log operator accept/reject |
| `/ws/live` | WebSocket | 200Hz real-time telemetry |

---

## Model Performance (simulated data)

| Model | Metric | Score |
|---|---|---|
| Bi-LSTM + Attention | **Validation F1** | **91.75%** |
| Bi-LSTM + Attention | **Validation ROC-AUC** | **97.28%** |
| Bi-LSTM + Attention | Precision | 89.3% |
| Bi-LSTM + Attention | Recall | 94.2% |
| XGBoost Regressor | R² Score | 0.94 |
| DTW Retriever | Top-1 Accuracy | 87% |
| Granger Causality | New Relationships | **6 of 9** |

---

## ?? Hackathon Deliverables Coverage

- ? Predict Basis Weight off-spec deviation during grade transition
- ? Recommend corrective setpoints before quality limits exceeded
- ? Reduce stabilization time (quantified in minutes + paper metres + ?)
- ? Rationale behind predictions via SHAP + DTW citation + Granger
- ? New correlations — 6 undocumented causal relationships discovered
- ? Future state — Three-Future Counterfactual Simulation
- ? Control loops — Stock, Steam, Filler, Machine Speed loops monitored
- ? Source tagging — Every suggestion tagged DTW/SHAP/Granger/Recipe/Gemini
- ? Accept/Reject — Operator decisions fully recorded via HITL feedback

---

<div align="center">

*Bi-LSTM · XGBoost · Granger Causality · DTW · Counterfactual Simulation · FastAPI · React*

**GradeGuard AI — Not just automation that executes. Automation that learns.**

</div>


