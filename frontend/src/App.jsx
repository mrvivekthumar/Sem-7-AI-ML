import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";
import PredictTab from "./components/PredictTab";
import ForecastTab from "./components/ForecastTab";
import MetricsTab from "./components/MetricsTab";

// API Configuration
const API_BASE = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";

// Horizon configurations
const HORIZON_OPTIONS = [
  { key: "1h", label: "Next 1 Hour", points: 1, icon: "⚡" },
  { key: "24h", label: "Next 24 Hours", points: 24, icon: "📅" },
  { key: "7d", label: "Next 7 Days", points: 168, icon: "📊" },
  { key: "30d", label: "Next 30 Days", points: 720, icon: "📈" },
];

// Model display names
const MODEL_NAMES = {
  rf: "Random Forest",
  lgb: "LightGBM",
  xgb: "XGBoost",
  lstm: "LSTM",
};

function App() {
  // State management
  const [form, setForm] = useState({
    temperature: 28.5,
    solar_generation: 150.0,
    hour: 14,
    dayofweek: 2,
    is_weekend: 0,
    is_holiday: 0,
    lag_1: 19500.0,
    lag_24: 18000.0,
    lag_48: 17800.0,
    lag_168: 18200.0,
    roll_mean_3: 19000.0,
    roll_mean_24: 18100.0,
    roll_std_24: 2100.0,
    hour_of_day_sin: 0.97,
    hour_of_day_cos: -0.26,
    day_of_week_sin: 0.78,
    day_of_week_cos: 0.62,
  });

  const [selectedHorizon, setSelectedHorizon] = useState("24h");
  const [activeTab, setActiveTab] = useState("predict");
  const [loading, setLoading] = useState(false);

  // Results
  const [predictResult, setPredictResult] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [forecastStats, setForecastStats] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [peakLowData, setPeakLowData] = useState(null);

  // Load initial data
  useEffect(() => {
    checkAPIHealth();
  }, []);

  // Clear results when horizon changes
  useEffect(() => {
    setPredictResult(null);
    setForecast([]);
    setForecastStats(null);
    setMetrics(null);
    setPeakLowData(null);
  }, [selectedHorizon]);

  // API Health Check
  const checkAPIHealth = async () => {
    try {
      const res = await axios.get(`${API_BASE}/health`);
      console.log("✅ API Connected:", res.data);
    } catch (err) {
      console.error("❌ API Connection Failed:", err.message);
    }
  };

  // Form handler
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: parseFloat(value) || 0 }));
  };

  // === PREDICT HANDLER ===
  const handlePredict = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/predict`, {
        horizon: selectedHorizon,
        sample: form,
        models: ["rf", "lgb", "xgb"],
      });

      setPredictResult(res.data.predictions);
      setActiveTab("predict");
    } catch (err) {
      alert(`Prediction Error: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // === FORECAST HANDLER ===
  const handleForecast = async () => {
    setLoading(true);
    try {
      const horizonConfig = HORIZON_OPTIONS.find((h) => h.key === selectedHorizon);
      const numPoints = horizonConfig?.points || 24;

      // Generate samples for each time step
      const samples = Array.from({ length: numPoints }, (_, i) => ({
        ...form,
        hour: (form.hour + i) % 24,
        dayofweek: Math.floor((form.dayofweek + (form.hour + i) / 24)) % 7,
      }));

      const res = await axios.post(`${API_BASE}/predict/batch`, {
        horizon: selectedHorizon,
        samples,
        models: ["rf", "lgb", "xgb"],
      });

      if (res.data?.predictions) {
        const forecastData = res.data.predictions.map((p, i) => ({
          index: i,
          hour: i,
          demand: p.ensemble || p.rf || p.lgb || p.xgb || 0,
          rf: p.rf,
          lgb: p.lgb,
          xgb: p.xgb,
        }));

        setForecast(forecastData);

        // Calculate statistics
        const demands = forecastData.map((d) => d.demand);
        const peak = Math.max(...demands);
        const low = Math.min(...demands);
        const mean = demands.reduce((a, b) => a + b, 0) / demands.length;

        const peakIndex = forecastData.findIndex((d) => d.demand === peak);
        const lowIndex = forecastData.findIndex((d) => d.demand === low);

        setForecastStats({
          peak,
          peakIndex,
          low,
          lowIndex,
          mean,
        });

        // Call peak/low analysis endpoint
        await analyzePeakLow(forecastData);

        setActiveTab("forecast");
      }
    } catch (err) {
      alert(`Forecast Error: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // === ANALYZE PEAK/LOW ===
  const analyzePeakLow = async (forecastData) => {
    try {
      const predictions = forecastData.map((d) => d.demand);
      const startTime = new Date().toISOString();

      const res = await axios.post(`${API_BASE}/analyze/peak-low`, {
        start_time: startTime,
        predictions,
      });

      setPeakLowData(res.data);
    } catch (err) {
      console.error("Peak/Low analysis failed:", err.message);
    }
  };

  // === FETCH METRICS ===
  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/metrics`, {
        params: { horizon: selectedHorizon },
      });

      setMetrics(res.data.metrics);
      setActiveTab("metrics");
    } catch (err) {
      alert(`Metrics Error: ${err.response?.data?.detail || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Display helper
  const displayModel = (key) => MODEL_NAMES[key] || key.toUpperCase();

  return (
    <div className="app">
      {/* Header */}
      <div className="app-header">
        <h1>⚡ Delhi Electricity Demand Forecasting</h1>
        <p>AI-powered prediction system for peak demand analysis</p>
      </div>

      <div className="container">
        {/* Horizon Selector */}
        <div className="horizon-selector">
          <h3>🔮 Select Forecast Horizon</h3>
          <div className="horizon-buttons">
            {HORIZON_OPTIONS.map((option) => (
              <button
                key={option.key}
                className={`horizon-btn ${selectedHorizon === option.key ? "active" : ""}`}
                onClick={() => setSelectedHorizon(option.key)}
              >
                <span style={{ fontSize: "1.5rem", marginRight: "8px" }}>
                  {option.icon}
                </span>
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs Navigation */}
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === "predict" ? "active" : ""}`}
            onClick={() => setActiveTab("predict")}
          >
            🎯 Single Prediction
          </button>
          <button
            className={`tab-btn ${activeTab === "forecast" ? "active" : ""}`}
            onClick={() => setActiveTab("forecast")}
          >
            📊 Multi-Step Forecast
          </button>
          <button
            className={`tab-btn ${activeTab === "metrics" ? "active" : ""}`}
            onClick={() => setActiveTab("metrics")}
          >
            📈 Model Metrics
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "predict" && (
          <PredictTab
            form={form}
            handleChange={handleChange}
            handlePredict={handlePredict}
            result={predictResult}
            loading={loading}
            displayModel={displayModel}
            selectedHorizon={selectedHorizon}
          />
        )}

        {activeTab === "forecast" && (
          <ForecastTab
            form={form}
            handleChange={handleChange}
            handleForecast={handleForecast}
            forecast={forecast}
            forecastStats={forecastStats}
            peakLowData={peakLowData}
            loading={loading}
            selectedHorizon={selectedHorizon}
          />
        )}

        {activeTab === "metrics" && (
          <MetricsTab
            metrics={metrics}
            fetchMetrics={fetchMetrics}
            loading={loading}
            displayModel={displayModel}
            selectedHorizon={selectedHorizon}
          />
        )}
      </div>
    </div>
  );
}

export default App;
