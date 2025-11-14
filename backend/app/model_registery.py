import os
import joblib
import json
import logging
from typing import Dict, Any, Optional
from pathlib import Path

try:
    import lightgbm as lgb
except Exception:
    lgb = None

try:
    import xgboost as xgb
except Exception:
    xgb = None

try:
    import tensorflow as tf
except Exception:
    tf = None

LOGGER = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

# Default model directory
DEFAULT_MODEL_DIR = os.environ.get("MODEL_DIR", "data/models")


class ModelRegistry:
    """
    Discover and load models saved by the training pipeline.
    Expects filenames with horizon in them (e.g. rf_1h_fold1.joblib, lgb_24h.txt)
    """

    def __init__(self, model_dir: str = DEFAULT_MODEL_DIR):
        self.model_dir = model_dir
        self.registry: Dict[str, Dict[str, list]] = {}
        self._discover()

    def _discover(self):
        """Scan model directory and register all model files by horizon and type."""
        print(f"🔍 ModelRegistry scanning: {self.model_dir}")
        if not os.path.exists(self.model_dir):
            LOGGER.warning(f"Model dir not found: {self.model_dir}")
            return

        files = os.listdir(self.model_dir)
        print(f"🔍 Found {len(files)} files: {files}")

        for fname in os.listdir(self.model_dir):
            path = os.path.join(self.model_dir, fname)

            # Skip non-model files
            if fname.startswith(".") or fname.endswith(".json"):
                continue

            # RandomForest models: rf_1h_fold1.joblib
            if fname.startswith("rf_") and fname.endswith(".joblib"):
                parts = fname.replace(".joblib", "").split("_")
                if len(parts) >= 2:
                    horizon = parts[1]
                    self.registry.setdefault(horizon, {}).setdefault("rf", []).append(
                        path
                    )

            # XGBoost models: xgb_1h_fold1.joblib
            elif fname.startswith("xgb_") and fname.endswith(".joblib"):
                parts = fname.replace(".joblib", "").split("_")
                if len(parts) >= 2:
                    horizon = parts[1]
                    self.registry.setdefault(horizon, {}).setdefault("xgb", []).append(
                        path
                    )

            # LightGBM models: lgb_1h_fold1.txt or .model
            elif fname.startswith("lgb_") and (
                fname.endswith(".txt") or fname.endswith(".model")
            ):
                parts = fname.split("_")
                if len(parts) >= 2:
                    horizon = parts[1]
                    self.registry.setdefault(horizon, {}).setdefault("lgb", []).append(
                        path
                    )

            # LSTM models: lstm_1h_savedmodel (directory)
            elif fname.startswith("lstm_") and os.path.isdir(path):
                parts = fname.split("_")
                if len(parts) >= 2:
                    horizon = parts[1]
                    self.registry.setdefault(horizon, {}).setdefault("lstm", []).append(
                        path
                    )

            # Scalers: scaler_1h.joblib
            elif fname.startswith("scaler_") and fname.endswith(".joblib"):
                parts = fname.replace(".joblib", "").split("_")
                if len(parts) >= 2:
                    horizon = parts[1]
                    self.registry.setdefault(horizon, {}).setdefault(
                        "scaler", []
                    ).append(path)

        LOGGER.info(f"Discovered horizons: {list(self.registry.keys())}")

    def _load_joblib(self, path: str) -> Optional[Any]:
        """Load joblib model with error handling."""
        try:
            return joblib.load(path)
        except Exception as e:
            LOGGER.error(f"Failed to load joblib model {path}: {e}")
            return None

    def _load_lgb(self, path: str) -> Optional[Any]:
        """Load LightGBM booster with error handling."""
        if lgb is None:
            LOGGER.warning("LightGBM not installed, skipping")
            return None
        try:
            return lgb.Booster(model_file=path)
        except Exception as e:
            LOGGER.error(f"Failed to load LightGBM model {path}: {e}")
            return None

    def _load_xgb(self, path: str) -> Optional[Any]:
        """Load XGBoost model with error handling."""
        if xgb is None:
            LOGGER.warning("XGBoost not installed, skipping")
            return None
        try:
            return joblib.load(path)
        except Exception as e:
            LOGGER.error(f"Failed to load XGBoost model {path}: {e}")
            return None

    def _load_lstm(self, path: str) -> Optional[Any]:
        """Load TensorFlow LSTM model with error handling."""
        if tf is None:
            LOGGER.warning("TensorFlow not installed, skipping LSTM")
            return None
        try:
            return tf.keras.models.load_model(path)
        except Exception as e:
            LOGGER.error(f"Failed to load LSTM model {path}: {e}")
            return None

    def load_models(self) -> Dict[str, Dict[str, Any]]:
        """
        Load one model per type per horizon (latest file if multiple exist).

        Returns:
            Dict mapping horizon -> model_type -> loaded_model
        """
        loaded = {}

        for horizon, types in self.registry.items():
            loaded[horizon] = {}

            for model_type, paths in types.items():
                # Pick latest file by modification time
                paths_sorted = sorted(
                    paths, key=lambda p: os.path.getmtime(p), reverse=True
                )
                chosen = paths_sorted[0]

                if model_type == "rf":
                    loaded[horizon]["rf"] = self._load_joblib(chosen)
                elif model_type == "xgb":
                    loaded[horizon]["xgb"] = self._load_xgb(chosen)
                elif model_type == "lgb":
                    loaded[horizon]["lgb"] = self._load_lgb(chosen)
                elif model_type == "lstm":
                    loaded[horizon]["lstm"] = self._load_lstm(chosen)
                elif model_type == "scaler":
                    loaded[horizon]["scaler"] = self._load_joblib(chosen)

                if loaded[horizon].get(model_type) is not None:
                    LOGGER.info(
                        f"Loaded {model_type} for horizon {horizon} from {chosen}"
                    )

        return loaded


# CLI utility for testing
if __name__ == "__main__":
    mr = ModelRegistry()
    print("Discovered horizons:", list(mr.registry.keys()))
    models = mr.load_models()
    print("Loaded models:", {h: list(t.keys()) for h, t in models.items()})
