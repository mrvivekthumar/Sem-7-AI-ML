import numpy as np
import pandas as pd
from typing import List, Union, Dict

# Canonical feature order used by the training pipeline
FEATURE_ORDER = [
    "temperature",
    "solar_generation",
    "hour",
    "dayofweek",
    "is_weekend",
    "lag_1",
    "lag_24",
    "lag_48",
    "lag_168",
    "roll_mean_3",
    "roll_mean_24",
    "roll_std_24",  # FIXED: Added missing feature
    "hour_of_day_sin",
    "hour_of_day_cos",
    "day_of_week_sin",
    "day_of_week_cos",
]

# Default values for missing features
DEFAULT_FILL = {
    "temperature": 25.0,
    "solar_generation": 0.0,
    "hour": 12,
    "dayofweek": 0,
    "is_weekend": 0,
    "lag_1": 18000.0,  # approximate median demand
    "lag_24": 18000.0,
    "lag_48": 18000.0,
    "lag_168": 18000.0,
    "roll_mean_3": 18000.0,
    "roll_mean_24": 18000.0,
    "roll_std_24": 2000.0,  # approximate std
    "hour_of_day_sin": 0.0,
    "hour_of_day_cos": 1.0,
    "day_of_week_sin": 0.0,
    "day_of_week_cos": 1.0,
}


def prepare_features(
    sample: Union[Dict, List[Dict]], feature_list: List[str] = None
) -> pd.DataFrame:
    """
    Convert input sample(s) to DataFrame with proper feature ordering.

    Args:
        sample: Single dict or list of dicts with feature values
        feature_list: List of feature names in correct order (default: FEATURE_ORDER)

    Returns:
        DataFrame with features in correct order
    """
    if feature_list is None:
        feature_list = FEATURE_ORDER

    # Convert to DataFrame
    if isinstance(sample, dict):
        df = pd.DataFrame([sample])
    elif isinstance(sample, list):
        df = pd.DataFrame(sample)
    else:
        raise ValueError(f"sample must be dict or list of dicts, got {type(sample)}")

    # Map common aliases
    alias_map = {
        "hour_of_day": "hour",
        "day_of_week": "dayofweek",
        "rolling_mean_3": "roll_mean_3",
        "rolling_mean_24": "roll_mean_24",
        "rolling_std_24": "roll_std_24",
    }
    df = df.rename(columns=alias_map)

    # Ensure all features exist
    for f in feature_list:
        if f not in df.columns:
            default_val = DEFAULT_FILL.get(f, np.nan)
            df[f] = default_val

    # Return in correct order
    df = df[feature_list]
    return df


def compute_cyclic_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add cyclic encoding for hour and day of week if not present.

    Args:
        df: DataFrame with 'hour' and 'dayofweek' columns

    Returns:
        DataFrame with added cyclic features
    """
    if "hour" in df.columns and "hour_of_day_sin" not in df.columns:
        df["hour_of_day_sin"] = np.sin(2 * np.pi * df["hour"] / 24)
        df["hour_of_day_cos"] = np.cos(2 * np.pi * df["hour"] / 24)

    if "dayofweek" in df.columns and "day_of_week_sin" not in df.columns:
        df["day_of_week_sin"] = np.sin(2 * np.pi * df["dayofweek"] / 7)
        df["day_of_week_cos"] = np.cos(2 * np.pi * df["dayofweek"] / 7)

    return df
