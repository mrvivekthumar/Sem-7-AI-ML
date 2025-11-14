import React from "react";

function PredictTab({
    form,
    handleChange,
    handlePredict,
    result,
    loading,
    displayModel,
    selectedHorizon,
}) {
    return (
        <div>
            {/* Input Form */}
            <div className="form-section">
                <h3>📝 Input Features</h3>
                <div className="info-box">
                    Enter the feature values below to predict electricity demand for <strong>{selectedHorizon}</strong> ahead.
                </div>

                <div className="form-grid">
                    <div className="form-item">
                        <label>🌡️ Temperature (°C)</label>
                        <input
                            type="number"
                            name="temperature"
                            value={form.temperature}
                            onChange={handleChange}
                            step="0.1"
                        />
                    </div>

                    <div className="form-item">
                        <label>☀️ Solar Generation (MW)</label>
                        <input
                            type="number"
                            name="solar_generation"
                            value={form.solar_generation}
                            onChange={handleChange}
                            step="0.1"
                        />
                    </div>

                    <div className="form-item">
                        <label>🕐 Hour (0-23)</label>
                        <input
                            type="number"
                            name="hour"
                            value={form.hour}
                            onChange={handleChange}
                            min="0"
                            max="23"
                        />
                    </div>

                    <div className="form-item">
                        <label>📅 Day of Week (0-6)</label>
                        <input
                            type="number"
                            name="dayofweek"
                            value={form.dayofweek}
                            onChange={handleChange}
                            min="0"
                            max="6"
                        />
                    </div>

                    <div className="form-item">
                        <label>🏖️ Is Weekend</label>
                        <input
                            type="number"
                            name="is_weekend"
                            value={form.is_weekend}
                            onChange={handleChange}
                            min="0"
                            max="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>🎉 Is Holiday</label>
                        <input
                            type="number"
                            name="is_holiday"
                            value={form.is_holiday}
                            onChange={handleChange}
                            min="0"
                            max="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>⏮️ Lag 1 Hour (MW)</label>
                        <input
                            type="number"
                            name="lag_1"
                            value={form.lag_1}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>⏮️ Lag 24 Hours (MW)</label>
                        <input
                            type="number"
                            name="lag_24"
                            value={form.lag_24}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>⏮️ Lag 48 Hours (MW)</label>
                        <input
                            type="number"
                            name="lag_48"
                            value={form.lag_48}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>⏮️ Lag 168 Hours (MW)</label>
                        <input
                            type="number"
                            name="lag_168"
                            value={form.lag_168}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>📊 Rolling Mean 3h (MW)</label>
                        <input
                            type="number"
                            name="roll_mean_3"
                            value={form.roll_mean_3}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>📊 Rolling Mean 24h (MW)</label>
                        <input
                            type="number"
                            name="roll_mean_24"
                            value={form.roll_mean_24}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>📊 Rolling Std 24h (MW)</label>
                        <input
                            type="number"
                            name="roll_std_24"
                            value={form.roll_std_24}
                            onChange={handleChange}
                            step="1"
                        />
                    </div>

                    <div className="form-item">
                        <label>🔄 Hour Sin</label>
                        <input
                            type="number"
                            name="hour_of_day_sin"
                            value={form.hour_of_day_sin}
                            onChange={handleChange}
                            step="0.01"
                        />
                    </div>

                    <div className="form-item">
                        <label>🔄 Hour Cos</label>
                        <input
                            type="number"
                            name="hour_of_day_cos"
                            value={form.hour_of_day_cos}
                            onChange={handleChange}
                            step="0.01"
                        />
                    </div>

                    <div className="form-item">
                        <label>🔄 Day Sin</label>
                        <input
                            type="number"
                            name="day_of_week_sin"
                            value={form.day_of_week_sin}
                            onChange={handleChange}
                            step="0.01"
                        />
                    </div>

                    <div className="form-item">
                        <label>🔄 Day Cos</label>
                        <input
                            type="number"
                            name="day_of_week_cos"
                            value={form.day_of_week_cos}
                            onChange={handleChange}
                            step="0.01"
                        />
                    </div>
                </div>

                <div className="btn-group">
                    <button className="btn btn-primary" onClick={handlePredict} disabled={loading}>
                        {loading ? "⏳ Predicting..." : "🚀 Predict Demand"}
                    </button>
                </div>
            </div>

            {/* Results */}
            {result && (
                <div className="results-section">
                    <h3>🎯 Prediction Results</h3>

                    <div className="prediction-cards">
                        {Object.entries(result)
                            .filter(([key]) => key !== "ensemble_mean")
                            .map(([model, value]) => (
                                <div key={model} className="prediction-card">
                                    <div className="model-name">{displayModel(model)}</div>
                                    <div className="prediction-value">
                                        {typeof value === "number" ? value.toFixed(2) : "N/A"}
                                    </div>
                                    <div style={{ fontSize: "0.8rem", color: "#666" }}>MW</div>
                                </div>
                            ))}

                        {result.ensemble_mean && (
                            <div className="prediction-card ensemble">
                                <div className="model-name">🏆 Ensemble Mean</div>
                                <div className="prediction-value">
                                    {result.ensemble_mean.toFixed(2)}
                                </div>
                                <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.8)" }}>
                                    MW
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {loading && (
                <div className="loading">
                    <div className="loading-spinner"></div>
                    <p>Making prediction...</p>
                </div>
            )}
        </div>
    );
}

export default PredictTab;
