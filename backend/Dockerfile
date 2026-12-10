# GradeGuard AI ML backend (FastAPI + PyTorch CPU + XGBoost/SHAP)
# Works on Hugging Face Spaces (Docker SDK, port 7860) and Google Cloud Run ($PORT).
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

COPY requirements.txt .
# CPU-only PyTorch keeps the image and memory small
RUN pip install --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt

COPY . .
# HF Spaces runs as a non-root user; SQLite feedback DB needs a writable data dir
RUN useradd -m -u 1000 app && chown -R app /app
USER app

EXPOSE 7860
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
