from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import logging
import numpy as np
import pandas as pd
import os
import json
from pathlib import Path
from datetime import datetime, timedelta

from app.model_registery import ModelRegistry
from app.utils_preprocess import prepare_features

# Setup logging
logging.basicConfig(level=logging.INFO)
LOGGER = logging.getLogger(__name__)

# Initialize FastAPI
app = FastAPI(
    title="Delhi Power Demand Forecast API",
    description="AI/ML API for electricity demand forecasting",
    version="1.0.0",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load models on startup
BASE_DIR = Path(__file__).resolve().parent.parent.parent
MODEL_DIR = os.environ.get("MODEL_DIR", str(BASE_DIR / "data" / "models"))


# Debug logging
print("=" * 60)
print(f"🔍 Current file: {__file__}")
print(f"🔍 BASE_DIR: {BASE_DIR}")
print(f"🔍 MODEL_DIR: {MODEL_DIR}")
print(f"🔍 MODEL_DIR exists: {os.path.exists(MODEL_DIR)}")

if os.path.exists(MODEL_DIR):
    files = os.listdir(MODEL_DIR)
    print(f"🔍 Files found ({len(files)}): {files[:10]}")  # Show first 10 files
else:
    print(f"❌ ERROR: MODEL_DIR does not exist!")
    print(f"❌ Please create the directory or train models first")
print("=" * 60)

# Load models
try:
    registry = ModelRegistry(MODEL_DIR)
    MODELS = registry.load_models()

    print(f"✅ Successfully loaded models for horizons: {list(MODELS.keys())}")
    for horizon, models in MODELS.items():
        model_types = [k for k, v in models.items() if v is not None]
        print(f"  {horizon}: {model_types}")

    if not MODELS:
        LOGGER.warning(
            "⚠️ No models loaded! Please check MODEL_DIR path and train models."
        )

except Exception as e:
    LOGGER.error(f"❌ Failed to load models: {e}")
    MODELS = {}

LOGGER.info(f"Loaded models for horizons: {list(MODELS.keys())}")


# === Pydantic Schemas ===


class PredictRequest(BaseModel):
    horizon: str  # '1h', '24h', '7d', '30d'
    sample: Dict[str, Any]
    models: Optional[List[str]] = None  # ['rf', 'lgb', 'xgb', 'lstm']


class BatchPredictRequest(BaseModel):
    horizon: str
    samples: List[Dict[str, Any]]
    models: Optional[List[str]] = None


class MultiHorizonRequest(BaseModel):
    """Request for predictions across all horizons"""

    sample: Dict[str, Any]
    horizons: Optional[List[str]] = None  # if None, predict all


class PeakLowRequest(BaseModel):
    """Request for peak/low demand analysis"""

    start_time: str  # ISO format datetime
    predictions: List[float]  # predicted demand values


# === API Endpoints ===


@app.get("/")
def root():
    return {
        "message": "Delhi Power Demand Forecast API",
        "status": "running",
        "version": "1.0.0",
        "available_horizons": list(MODELS.keys()),
    }


@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "models_loaded": len(MODELS),
        "horizons": list(MODELS.keys()),
    }


@app.get("/models")
def list_models():
    """List all loaded models by horizon"""
    return {
        horizon: [m for m in models.keys() if models[m] is not None]
        for horizon, models in MODELS.items()
    }


@app.get("/metrics")
def get_metrics(
    horizon: str = Query(..., description="Forecast horizon (1h, 24h, 7d, 30d)")
):
    """Get training metrics for a specific horizon"""
    metrics_file = os.path.join(MODEL_DIR, f"metrics_{horizon}.json")

    if not os.path.exists(metrics_file):
        raise HTTPException(
            status_code=404, detail=f"No metrics found for horizon {horizon}"
        )

    try:
        with open(metrics_file, "r") as fh:
            metrics = json.load(fh)
        return {"horizon": horizon, "metrics": metrics}
    except Exception as e:
        LOGGER.exception("Failed to load metrics file")
        raise HTTPException(status_code=500, detail=f"Failed to load metrics: {str(e)}")


@app.get("/metrics/all")
def get_all_metrics():
    """Get training metrics for all horizons"""
    all_metrics = {}

    for horizon in MODELS.keys():
        metrics_file = os.path.join(MODEL_DIR, f"metrics_{horizon}.json")
        if os.path.exists(metrics_file):
            try:
                with open(metrics_file, "r") as fh:
                    all_metrics[horizon] = json.load(fh)
            except Exception as e:
                LOGGER.warning(f"Failed to load metrics for {horizon}: {e}")

    return {"metrics": all_metrics}


@app.post("/predict")
def predict(req: PredictRequest):
    """
    Make prediction for a single sample at a specific horizon.

    Returns individual model predictions and ensemble mean.
    """
    hz = req.horizon

    if hz not in MODELS:
        raise HTTPException(
            status_code=404,
            detail=f"Horizon {hz} not found. Available: {list(MODELS.keys())}",
        )

    models_available = MODELS[hz]
    selected = (
        req.models
        if req.models
        else [m for m in models_available.keys() if m != "scaler"]
    )
    selected = [
        s for s in selected if s in models_available and models_available[s] is not None
    ]

    if not selected:
        raise HTTPException(status_code=400, detail="No valid models selected")

    # Prepare features
    try:
        df = prepare_features(req.sample)
    except Exception as e:
        raise HTTPException(
            status_code=400, detail=f"Feature preparation failed: {str(e)}"
        )

    # Make predictions
    results = {}
    scaler = models_available.get("scaler")

    for model_name in selected:
        model = models_available.get(model_name)
        if model is None:
            results[model_name] = None
            continue

        try:
            X = df.values

            # Apply scaling for non-LGB models
            if scaler is not None and model_name != "lgb":
                X = scaler.transform(X)

            # Make prediction
            if model_name == "lgb":
                pred = model.predict(df)
            elif model_name == "lstm":
                # LSTM might need sequence reshaping
                pred = model.predict(X, verbose=0)
            else:
                pred = model.predict(X)

            # Extract scalar value
            if hasattr(pred, "__iter__") and not isinstance(pred, str):
                pred = float(pred[0]) if len(pred) > 0 else None
            else:
                pred = float(pred)

            results[model_name] = pred

        except Exception as e:
            LOGGER.exception(f"Prediction failed for {hz} {model_name}")
            results[model_name] = None

    # Calculate ensemble mean
    valid_preds = [
        v for v in results.values() if isinstance(v, (int, float)) and not np.isnan(v)
    ]
    ensemble = float(np.mean(valid_preds)) if valid_preds else None

    return {
        "horizon": hz,
        "predictions": results,
        "ensemble_mean": ensemble,
        "timestamp": datetime.utcnow().isoformat(),
    }


@app.post("/predict/batch")
def predict_batch(req: BatchPredictRequest):
    """
    Make predictions for multiple samples at a specific horizon.

    Useful for generating forecasts for next 24/168/720 hours.
    """
    hz = req.horizon

    if hz not in MODELS:
        raise HTTPException(status_code=404, detail=f"Horizon {hz} not found")

    models_available = MODELS[hz]
    selected = (
        req.models
        if req.models
        else [m for m in models_available.keys() if m != "scaler"]
    )
    selected = [
        s for s in selected if s in models_available and models_available[s] is not None
    ]

    if not selected:
        raise HTTPException(status_code=400, detail="No valid models selected")

    # Prepare all features at once
    try:
        df = prepare_features(req.samples)
    except Exception as e:
        raise HTTPException(
            status_code=400, detail=f"Feature preparation failed: {str(e)}"
        )

    # Make predictions for all samples
    scaler = models_available.get("scaler")
    X = df.values

    if scaler is not None:
        X_scaled = scaler.transform(X)
    else:
        X_scaled = X

    results = []

    for i in range(len(df)):
        preds = {}
        X_sample = X[i : i + 1]
        X_sample_scaled = X_scaled[i : i + 1]

        for model_name in selected:
            model = models_available.get(model_name)
            if model is None:
                preds[model_name] = None
                continue

            try:
                if model_name == "lgb":
                    pred = model.predict(pd.DataFrame(X_sample, columns=df.columns))
                elif model_name == "lstm":
                    pred = model.predict(X_sample_scaled, verbose=0)
                else:
                    pred = model.predict(X_sample_scaled)

                preds[model_name] = (
                    float(pred[0]) if hasattr(pred, "__iter__") else float(pred)
                )

            except Exception as e:
                LOGGER.exception(
                    f"Prediction failed for sample {i}, model {model_name}"
                )
                preds[model_name] = None

        # Calculate ensemble
        valid_preds = [
            v for v in preds.values() if isinstance(v, (int, float)) and not np.isnan(v)
        ]
        ensemble = float(np.mean(valid_preds)) if valid_preds else None

        results.append({"index": i, "ensemble": ensemble, **preds})

    return {"horizon": hz, "predictions": results, "count": len(results)}


@app.post("/predict/multi-horizon")
def predict_multi_horizon(req: MultiHorizonRequest):
    """
    Predict across multiple horizons (1h, 24h, 7d, 30d) for a single sample.

    Useful for dashboard showing all forecast horizons at once.
    """
    horizons = req.horizons if req.horizons else list(MODELS.keys())
    results = {}

    for hz in horizons:
        if hz not in MODELS:
            results[hz] = {"error": f"Horizon {hz} not available"}
            continue

        try:
            # Make prediction for this horizon
            pred_req = PredictRequest(horizon=hz, sample=req.sample)
            pred_result = predict(pred_req)
            results[hz] = pred_result
        except Exception as e:
            LOGGER.exception(f"Multi-horizon prediction failed for {hz}")
            results[hz] = {"error": str(e)}

    return {"predictions": results, "timestamp": datetime.utcnow().isoformat()}


@app.post("/analyze/peak-low")
def analyze_peak_low(req: PeakLowRequest):
    """
    Analyze peak and low demand periods from a forecast.

    Returns:
        - Peak demand time and value
        - Low demand time and value
        - Peak hours list
        - Off-peak hours list
    """
    try:
        start_time = datetime.fromisoformat(req.start_time.replace("Z", "+00:00"))
    except Exception as e:
        raise HTTPException(
            status_code=400, detail=f"Invalid start_time format: {str(e)}"
        )

    predictions = req.predictions

    if not predictions:
        raise HTTPException(status_code=400, detail="No predictions provided")

    # Create time series
    timestamps = [start_time + timedelta(hours=i) for i in range(len(predictions))]

    # Find peak and low
    peak_idx = int(np.argmax(predictions))
    low_idx = int(np.argmin(predictions))

    peak_value = float(predictions[peak_idx])
    low_value = float(predictions[low_idx])

    # Define threshold for peak hours (top 25% of demand)
    threshold = np.percentile(predictions, 75)
    peak_hours = [
        {
            "timestamp": timestamps[i].isoformat(),
            "hour": i,
            "demand": float(predictions[i]),
        }
        for i in range(len(predictions))
        if predictions[i] >= threshold
    ]

    # Define off-peak hours (bottom 25%)
    off_peak_threshold = np.percentile(predictions, 25)
    off_peak_hours = [
        {
            "timestamp": timestamps[i].isoformat(),
            "hour": i,
            "demand": float(predictions[i]),
        }
        for i in range(len(predictions))
        if predictions[i] <= off_peak_threshold
    ]

    return {
        "peak": {
            "timestamp": timestamps[peak_idx].isoformat(),
            "hour": peak_idx,
            "demand": peak_value,
        },
        "low": {
            "timestamp": timestamps[low_idx].isoformat(),
            "hour": low_idx,
            "demand": low_value,
        },
        "peak_hours": peak_hours,
        "off_peak_hours": off_peak_hours,
        "statistics": {
            "mean": float(np.mean(predictions)),
            "std": float(np.std(predictions)),
            "max": peak_value,
            "min": low_value,
            "range": peak_value - low_value,
        },
    }


@app.get("/forecast/example")
def get_example_forecast():
    """
    Returns an example forecast request for testing.
    Useful for frontend development.
    """
    example = {
        "horizon": "24h",
        "sample": {
            "temperature": 28.5,
            "solar_generation": 150.0,
            "hour": 14,
            "dayofweek": 2,
            "is_weekend": 0,
            "lag_1": 19500.0,
            "lag_24": 18000.0,
            "lag_48": 17800.0,
            "lag_168": 18200.0,
            "roll_mean_3": 19000.0,
            "roll_mean_24": 18100.0,
            "roll_std_24": 2100.0,
            "hour_of_day_sin": 0.97,
            "hour_of_day_cos": -0.26,
            "day_of_week_sin": 0.78,
            "day_of_week_cos": 0.62,
        },
    }

    return {
        "example_request": example,
        "description": "Use this structure to make predictions",
    }


# Error handlers
@app.exception_handler(Exception)
def global_exception_handler(request, exc):
    LOGGER.exception("Unhandled exception")
    return HTTPException(status_code=500, detail=f"Internal server error: {str(exc)}")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
