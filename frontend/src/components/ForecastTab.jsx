import React from "react";
import {
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    ReferenceLine,
    Area,
    ComposedChart,
} from "recharts";

function ForecastTab({
    form,
    handleChange,
    handleForecast,
    forecast,
    forecastStats,
    peakLowData,
    loading,
    selectedHorizon,
}) {
    return (
        <div>
            {/* Forecast Button */}
            <div className="form-section">
                <h3>📊 Generate Multi-Step Forecast</h3>
                <div className="info-box">
                    Generate hour-by-hour demand forecast for <strong>{selectedHorizon}</strong>.
                    This will produce time-series predictions showing peak and low demand periods.
                </div>

                <div className="btn-group">
                    <button
                        className="btn btn-primary"
                        onClick={handleForecast}
                        disabled={loading}
                    >
                        {loading ? "⏳ Generating..." : "🚀 Run Forecast"}
                    </button>
                </div>
            </div>

            {/* Statistics Cards */}
            {forecastStats && (
                <div className="stats-grid">
                    <div className="stat-card peak">
                        <div className="stat-icon">🔴</div>
                        <div className="stat-label">Peak Demand</div>
                        <div className="stat-value">{forecastStats.peak.toFixed(2)} MW</div>
                        <div className="stat-subtitle">Hour {forecastStats.peakIndex}</div>
                    </div>

                    <div className="stat-card mean">
                        <div className="stat-icon">📊</div>
                        <div className="stat-label">Average Demand</div>
                        <div className="stat-value">{forecastStats.mean.toFixed(2)} MW</div>
                        <div className="stat-subtitle">Overall mean</div>
                    </div>

                    <div className="stat-card low">
                        <div className="stat-icon">🟢</div>
                        <div className="stat-label">Lowest Demand</div>
                        <div className="stat-value">{forecastStats.low.toFixed(2)} MW</div>
                        <div className="stat-subtitle">Hour {forecastStats.lowIndex}</div>
                    </div>
                </div>
            )}

            {/* Peak/Low Analysis */}
            {peakLowData && (
                <div className="results-section">
                    <h3>⚡ Peak & Off-Peak Analysis</h3>

                    <div className="success-box">
                        <strong>Peak Hours:</strong> {peakLowData.peak_hours?.length || 0} hours identified
                        (Top 25% demand periods)
                    </div>

                    <div className="info-box">
                        <strong>Off-Peak Hours:</strong> {peakLowData.off_peak_hours?.length || 0} hours identified
                        (Bottom 25% demand periods)
                    </div>

                    <div style={{ marginTop: "20px" }}>
                        <p><strong>Statistics:</strong></p>
                        <ul style={{ marginLeft: "20px", lineHeight: "1.8" }}>
                            <li>Demand Range: {peakLowData.statistics?.range.toFixed(2)} MW</li>
                            <li>Standard Deviation: {peakLowData.statistics?.std.toFixed(2)} MW</li>
                            <li>Maximum: {peakLowData.statistics?.max.toFixed(2)} MW</li>
                            <li>Minimum: {peakLowData.statistics?.min.toFixed(2)} MW</li>
                        </ul>
                    </div>
                </div>
            )}

            {/* Forecast Chart - Line */}
            {forecast.length > 0 && (
                <div className="chart-container">
                    <div className="chart-title">📈 Demand Forecast Timeline</div>
                    <ResponsiveContainer width="100%" height={400}>
                        <ComposedChart data={forecast}>
                            <defs>
                                <linearGradient id="colorDemand" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#1e88e5" stopOpacity={0.8} />
                                    <stop offset="95%" stopColor="#1e88e5" stopOpacity={0.1} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                            <XAxis
                                dataKey="hour"
                                label={{ value: "Hours", position: "insideBottom", offset: -5 }}
                            />
                            <YAxis
                                label={{ value: "Demand (MW)", angle: -90, position: "insideLeft" }}
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "white",
                                    border: "1px solid #e0e0e0",
                                    borderRadius: "8px",
                                }}
                            />
                            <Legend />

                            {forecastStats && (
                                <>
                                    <ReferenceLine
                                        y={forecastStats.peak}
                                        stroke="#ef5350"
                                        strokeDasharray="5 5"
                                        label="Peak"
                                    />
                                    <ReferenceLine
                                        y={forecastStats.low}
                                        stroke="#66bb6a"
                                        strokeDasharray="5 5"
                                        label="Low"
                                    />
                                    <ReferenceLine
                                        y={forecastStats.mean}
                                        stroke="#ffa726"
                                        strokeDasharray="3 3"
                                        label="Mean"
                                    />
                                </>
                            )}

                            <Area
                                type="monotone"
                                dataKey="demand"
                                stroke="#1e88e5"
                                strokeWidth={3}
                                fill="url(#colorDemand)"
                                name="Ensemble Forecast"
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            )}

            {/* Model Comparison Chart */}
            {forecast.length > 0 && forecast.length <= 168 && (
                <div className="chart-container">
                    <div className="chart-title">🔍 Model Comparison</div>
                    <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={forecast}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                            <XAxis dataKey="hour" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            <Line
                                type="monotone"
                                dataKey="rf"
                                stroke="#66bb6a"
                                strokeWidth={2}
                                dot={false}
                                name="Random Forest"
                            />
                            <Line
                                type="monotone"
                                dataKey="lgb"
                                stroke="#1e88e5"
                                strokeWidth={2}
                                dot={false}
                                name="LightGBM"
                            />
                            <Line
                                type="monotone"
                                dataKey="xgb"
                                stroke="#ffa726"
                                strokeWidth={2}
                                dot={false}
                                name="XGBoost"
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            )}

            {/* Distribution Chart */}
            {forecast.length > 0 && (
                <div className="chart-container">
                    <div className="chart-title">📊 Demand Distribution</div>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={forecast.slice(0, 50)}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="hour" />
                            <YAxis />
                            <Tooltip />
                            <Bar dataKey="demand" fill="#1e88e5" radius={[8, 8, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}

            {loading && (
                <div className="loading">
                    <div className="loading-spinner"></div>
                    <p>Generating forecast...</p>
                </div>
            )}

            {!forecast.length && !loading && (
                <div className="empty-state">
                    <div className="empty-state-icon">📊</div>
                    <p>No forecast data yet. Click "Run Forecast" to generate predictions.</p>
                </div>
            )}
        </div>
    );
}

export default ForecastTab;
