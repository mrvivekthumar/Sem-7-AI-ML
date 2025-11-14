import React from "react";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    PolarRadiusAxis,
    Radar,
} from "recharts";

function MetricsTab({ metrics, fetchMetrics, loading, displayModel, selectedHorizon }) {
    // Transform metrics for charts
    const getChartData = () => {
        if (!metrics) return [];

        return Object.entries(metrics).map(([model, values]) => ({
            model: displayModel(model),
            MAE: values.mae_mean || 0,
            RMSE: values.rmse_mean || 0,
            "R² Score": (values.r2_mean || 0) * 100, // Scale to percentage
            "MAPE (%)": values.mape_mean || 0,
        }));
    };

    // Radar chart data (normalized)
    const getRadarData = () => {
        if (!metrics) return [];

        const models = Object.keys(metrics);
        const maxMAE = Math.max(...models.map((m) => metrics[m].mae_mean || 0));
        const maxRMSE = Math.max(...models.map((m) => metrics[m].rmse_mean || 0));

        return models.map((model) => ({
            model: displayModel(model),
            MAE: ((metrics[model].mae_mean || 0) / maxMAE) * 100,
            RMSE: ((metrics[model].rmse_mean || 0) / maxRMSE) * 100,
            "R²": (metrics[model].r2_mean || 0) * 100,
        }));
    };

    return (
        <div>
            {/* Fetch Button */}
            <div className="form-section">
                <h3>📈 Model Training Metrics</h3>
                <div className="info-box">
                    View performance metrics from model training for <strong>{selectedHorizon}</strong> horizon.
                    Metrics include MAE, RMSE, R² score, and MAPE.
                </div>

                <div className="btn-group">
                    <button
                        className="btn btn-primary"
                        onClick={fetchMetrics}
                        disabled={loading}
                    >
                        {loading ? "⏳ Loading..." : "📊 Load Metrics"}
                    </button>
                </div>
            </div>

            {/* Metrics Display */}
            {metrics && (
                <>
                    {/* Summary Cards */}
                    <div className="stats-grid">
                        {Object.entries(metrics).map(([model, values]) => (
                            <div key={model} className="stat-card">
                                <div className="stat-icon">
                                    {model === "rf" ? "🌲" : model === "lgb" ? "💡" : "🔷"}
                                </div>
                                <div className="stat-label">{displayModel(model)}</div>
                                <div className="stat-value">{values.mae_mean?.toFixed(2) || "N/A"}</div>
                                <div className="stat-subtitle">MAE (MW)</div>
                                <div style={{ marginTop: "10px", fontSize: "0.85rem", color: "#666" }}>
                                    RMSE: {values.rmse_mean?.toFixed(2) || "N/A"} |
                                    R²: {values.r2_mean?.toFixed(4) || "N/A"}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Detailed Table */}
                    <div className="results-section">
                        <h3>📋 Detailed Metrics</h3>
                        <div className="metrics-table-container">
                            <table className="metrics-table">
                                <thead>
                                    <tr>
                                        <th>Model</th>
                                        <th>MAE (MW)</th>
                                        <th>RMSE (MW)</th>
                                        <th>R² Score</th>
                                        <th>MAPE (%)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {Object.entries(metrics).map(([model, values]) => (
                                        <tr key={model}>
                                            <td>
                                                <span className={`model-badge ${model}`}>
                                                    {displayModel(model)}
                                                </span>
                                            </td>
                                            <td>
                                                {values.mae_mean?.toFixed(2) || "N/A"}
                                                {values.mae_std && (
                                                    <span style={{ fontSize: "0.8rem", color: "#999" }}>
                                                        {" "}± {values.mae_std.toFixed(2)}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {values.rmse_mean?.toFixed(2) || "N/A"}
                                                {values.rmse_std && (
                                                    <span style={{ fontSize: "0.8rem", color: "#999" }}>
                                                        {" "}± {values.rmse_std.toFixed(2)}
                                                    </span>
                                                )}
                                            </td>
                                            <td>{values.r2_mean?.toFixed(4) || "N/A"}</td>
                                            <td>{values.mape_mean?.toFixed(2) || "N/A"}%</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Bar Chart Comparison */}
                    <div className="chart-container">
                        <div className="chart-title">📊 Model Performance Comparison</div>
                        <ResponsiveContainer width="100%" height={400}>
                            <BarChart data={getChartData()}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="model" />
                                <YAxis />
                                <Tooltip />
                                <Legend />
                                <Bar dataKey="MAE" fill="#66bb6a" radius={[8, 8, 0, 0]} />
                                <Bar dataKey="RMSE" fill="#1e88e5" radius={[8, 8, 0, 0]} />
                                <Bar dataKey="R² Score" fill="#ffa726" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Radar Chart */}
                    <div className="chart-container">
                        <div className="chart-title">🎯 Model Performance Radar</div>
                        <ResponsiveContainer width="100%" height={400}>
                            <RadarChart data={getRadarData()}>
                                <PolarGrid />
                                <PolarAngleAxis dataKey="model" />
                                <PolarRadiusAxis />
                                <Radar
                                    name="MAE"
                                    dataKey="MAE"
                                    stroke="#66bb6a"
                                    fill="#66bb6a"
                                    fillOpacity={0.6}
                                />
                                <Radar
                                    name="RMSE"
                                    dataKey="RMSE"
                                    stroke="#1e88e5"
                                    fill="#1e88e5"
                                    fillOpacity={0.6}
                                />
                                <Radar
                                    name="R²"
                                    dataKey="R²"
                                    stroke="#ffa726"
                                    fill="#ffa726"
                                    fillOpacity={0.6}
                                />
                                <Legend />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>
                </>
            )}

            {loading && (
                <div className="loading">
                    <div className="loading-spinner"></div>
                    <p>Loading metrics...</p>
                </div>
            )}

            {!metrics && !loading && (
                <div className="empty-state">
                    <div className="empty-state-icon">📈</div>
                    <p>No metrics loaded yet. Click "Load Metrics" to view model performance.</p>
                </div>
            )}
        </div>
    );
}

export default MetricsTab;
