import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Brain, ExternalLink, Newspaper, Radar, Search, Target, TrendingDown, TrendingUp, X } from "lucide-react";
import { Area, Bar, CartesianGrid, ComposedChart, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { getMarketStocks, getPredictionAssets, getStockDetails, getStockNews } from "@/lib/marketApi";

const SEARCH_SYMBOLS = ["AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA", "AMD", "NFLX", "INTC", "CRM", "JPM"];
const FEATURED_PREDICTION_SYMBOLS = ["BTC", "ETH", "GOLD"];
const DEFAULT_SYMBOL = "BTC";
const DISCLAIMER_SESSION_KEY = "stockai.predictionDisclaimerAccepted";

const predictionToneClasses = {
  Bullish: "bg-success/10 text-success border-success/20",
  Bearish: "bg-destructive/10 text-destructive border-destructive/20",
  Neutral: "bg-muted text-muted-foreground border-border",
};

const metricCardClass = "rounded-xl border bg-card/70 backdrop-blur p-4";

function hasAcceptedDisclaimerThisSession() {
  try {
    return sessionStorage.getItem(DISCLAIMER_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function setAcceptedDisclaimerThisSession() {
  try {
    sessionStorage.setItem(DISCLAIMER_SESSION_KEY, "true");
  } catch {
    // ignore storage failures
  }
}

function buildProjectedChart(data) {
  const points = data?.chart || [];
  const targetPrice = data?.prediction?.target_price;
  const sentiment = data?.prediction?.sentiment;

  if (!points.length || !targetPrice || !sentiment) {
    return points.map((point) => ({
      ...point,
      actual: point.price,
      projected: null,
      volume: point.volume || null,
    }));
  }

  const projectionWindow = Math.min(12, Math.max(6, Math.floor(points.length * 0.15)));
  const pivotIndex = Math.max(0, points.length - projectionWindow);
  const pivotPrice = points[pivotIndex].price;

  return points.map((point, index) => {
    if (index < pivotIndex) {
      return {
        ...point,
        actual: point.price,
        projected: null,
        volume: point.volume || null,
      };
    }

    // Junction point: both values to create seamless connection
    if (index === pivotIndex) {
      return {
        ...point,
        actual: point.price,
        projected: point.price,
        volume: point.volume || null,
      };
    }

    // Projected region: smooth cubic ease
    const progress = (index - pivotIndex) / (points.length - 1 - pivotIndex);
    const eased = progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    const projected = pivotPrice + (targetPrice - pivotPrice) * eased;

    return {
      ...point,
      actual: null,
      projected: Number(projected.toFixed(2)),
      volume: point.volume || null,
    };
  });
}

const formatPrice = (value) => {
  const num = Number(value);
  if (num >= 100000) return `$${(num / 1000).toFixed(0)}K`;
  if (num >= 10000) return `$${(num / 1000).toFixed(1)}K`;
  if (num >= 1000) return `$${num.toFixed(0)}`;
  return `$${num.toFixed(2)}`;
};

const ChartTooltip = ({ active, payload, label, projectedColor }) => {
  if (!active || !payload?.length) return null;

  const actualEntry = payload.find((p) => p.dataKey === "actual" && p.value != null);
  const projectedEntry = payload.find((p) => p.dataKey === "projected" && p.value != null);
  const volumeEntry = payload.find((p) => p.dataKey === "volume" && p.value != null);
  const primary = actualEntry || projectedEntry;
  if (!primary) return null;

  const isProjected = !actualEntry && !!projectedEntry;
  const accentColor = isProjected ? projectedColor : "#3b82f6";

  return (
    <div
      style={{
        background: "rgba(15, 23, 42, 0.92)",
        backdropFilter: "blur(12px)",
        border: `1px solid ${accentColor}33`,
        borderRadius: 14,
        padding: "12px 16px",
        boxShadow: `0 8px 32px rgba(0,0,0,0.35), 0 0 0 1px ${accentColor}15`,
        minWidth: 160,
      }}
    >
      <p style={{ fontSize: 11, color: "#94a3b8", marginBottom: 8, letterSpacing: "0.06em" }}>{label}</p>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: volumeEntry ? 6 : 0 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: accentColor,
            display: "inline-block",
            boxShadow: `0 0 6px ${accentColor}80`,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: 18, fontWeight: 600, color: "#f1f5f9", fontFamily: "'Roboto Mono', monospace" }}>
          ${Number(primary.value).toFixed(2)}
        </span>
        <span style={{ fontSize: 11, color: accentColor, fontWeight: 500 }}>
          {isProjected ? "Projected" : "Actual"}
        </span>
      </div>
      {volumeEntry ? (
        <p style={{ fontSize: 10, color: "#64748b", margin: 0 }}>
          Vol: {Number(volumeEntry.value).toLocaleString()}
        </p>
      ) : null}
    </div>
  );
};

const renderLegend = (props) => {
  const { payload } = props;
  const labels = { actual: "Actual Price", projected: "Projected Price", volume: "Volume" };
  return (
    <div style={{ display: "flex", justifyContent: "center", gap: 24, paddingTop: 8 }}>
      {payload
        .filter((entry) => entry.dataKey !== "volume")
        .map((entry) => (
          <div key={entry.dataKey} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 3,
                borderRadius: 2,
                background: entry.color,
                display: "inline-block",
              }}
            />
            <span style={{ fontSize: 11, color: "#94a3b8", letterSpacing: "0.03em" }}>
              {labels[entry.dataKey] || entry.dataKey}
            </span>
          </div>
        ))}
    </div>
  );
};

const ActiveDot = (props) => {
  const { cx, cy, stroke } = props;
  return (
    <g>
      <circle cx={cx} cy={cy} r={6} fill={stroke} fillOpacity={0.15} />
      <circle cx={cx} cy={cy} r={3.5} fill={stroke} stroke="#fff" strokeWidth={1.5} />
    </g>
  );
};

const PredictionChart = ({ quote, prediction, chartData, chartId = "main" }) => {
  if (!quote || !prediction) {
    return null;
  }

  const projectedColor = prediction.sentiment === "Bearish" ? "#ef4444" : "#10b981";
  const hasVolume = chartData.some((d) => d.volume != null && d.volume > 0);

  return (
    <ResponsiveContainer width="100%" height={hasVolume ? 460 : 410}>
      <ComposedChart data={chartData} margin={{ top: 20, right: 28, left: -4, bottom: 8 }}>
        <defs>
          <linearGradient id={`actualGrad-${chartId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.28} />
            <stop offset="60%" stopColor="#3b82f6" stopOpacity={0.08} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`projGrad-${chartId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={projectedColor} stopOpacity={0.22} />
            <stop offset="50%" stopColor={projectedColor} stopOpacity={0.08} />
            <stop offset="100%" stopColor={projectedColor} stopOpacity={0} />
          </linearGradient>
          <filter id={`glow-${chartId}`}>
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <CartesianGrid strokeDasharray="4 6" stroke="hsl(var(--border))" opacity={0.15} vertical={false} />

        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: "#64748b" }}
          tickLine={false}
          axisLine={{ stroke: "hsl(var(--border))", strokeOpacity: 0.3 }}
          minTickGap={32}
          dy={6}
        />
        <YAxis
          yAxisId="price"
          tick={{ fontSize: 11, fill: "#64748b" }}
          tickLine={false}
          axisLine={false}
          width={68}
          domain={["auto", "auto"]}
          tickFormatter={formatPrice}
        />
        {hasVolume ? (
          <YAxis
            yAxisId="volume"
            orientation="right"
            tick={false}
            tickLine={false}
            axisLine={false}
            width={0}
            domain={[0, (dataMax) => dataMax * 5]}
          />
        ) : null}

        <Tooltip
          content={<ChartTooltip projectedColor={projectedColor} />}
          cursor={{ stroke: "#475569", strokeDasharray: "3 3", strokeWidth: 1 }}
        />

        <Legend content={renderLegend} />

        {/* Reference lines */}
        <ReferenceLine
          yAxisId="price"
          y={prediction.target_price}
          stroke={projectedColor}
          strokeDasharray="6 4"
          strokeOpacity={0.7}
          strokeWidth={1.5}
          label={{
            value: `Target $${prediction.target_price.toFixed(2)}`,
            fill: projectedColor,
            fontSize: 11,
            fontWeight: 600,
            position: "right",
          }}
        />
        <ReferenceLine
          yAxisId="price"
          y={prediction.support_level}
          stroke="#f59e0b"
          strokeDasharray="4 6"
          strokeOpacity={0.45}
          label={{ value: "Support", fill: "#f59e0b", fontSize: 10, position: "left" }}
        />
        <ReferenceLine
          yAxisId="price"
          y={prediction.resistance_level}
          stroke="#94a3b8"
          strokeDasharray="4 6"
          strokeOpacity={0.4}
          label={{ value: "Resistance", fill: "#94a3b8", fontSize: 10, position: "left" }}
        />

        {/* Volume bars */}
        {hasVolume ? (
          <Bar
            yAxisId="volume"
            dataKey="volume"
            fill="#3b82f6"
            fillOpacity={0.12}
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
            name="volume"
          />
        ) : null}

        {/* Actual price area */}
        <Area
          yAxisId="price"
          type="monotone"
          dataKey="actual"
          stroke="#3b82f6"
          strokeWidth={2.5}
          fill={`url(#actualGrad-${chartId})`}
          connectNulls={false}
          name="actual"
          dot={false}
          activeDot={<ActiveDot />}
          animationDuration={800}
          animationEasing="ease-out"
        />

        {/* Projected price area */}
        <Area
          yAxisId="price"
          type="monotone"
          dataKey="projected"
          stroke={projectedColor}
          strokeWidth={2.5}
          strokeDasharray="6 3"
          fill={`url(#projGrad-${chartId})`}
          connectNulls={false}
          name="projected"
          dot={false}
          activeDot={<ActiveDot />}
          animationDuration={1000}
          animationEasing="ease-out"
          filter={`url(#glow-${chartId})`}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
};

const PredictionSummaryCards = ({ quote, prediction }) => {
  if (!quote || !prediction) {
    return null;
  }

  const movePct = (((prediction.target_price - quote.price) / quote.price) * 100).toFixed(2);
  const sentimentTone = predictionToneClasses[prediction.sentiment] || predictionToneClasses.Neutral;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className={metricCardClass}>
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Current Price</p>
          <Radar className="h-4 w-4 text-primary" />
        </div>
        <p className="mt-3 text-3xl font-semibold font-mono">${quote.price.toFixed(2)}</p>
        <p className={`mt-2 text-sm font-mono ${quote.percent_change >= 0 ? "text-success" : "text-destructive"}`}>
          {quote.percent_change >= 0 ? "+" : ""}
          {quote.percent_change.toFixed(2)}% today
        </p>
      </div>

      <div className={metricCardClass}>
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Model Bias</p>
          <Brain className="h-4 w-4 text-primary" />
        </div>
        <div className={`mt-3 inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${sentimentTone}`}>
          {prediction.sentiment}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Confidence: {prediction.confidence}%</p>
      </div>

      <div className={metricCardClass}>
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Predicted Target</p>
          <Target className="h-4 w-4 text-primary" />
        </div>
        <p className="mt-3 text-3xl font-semibold font-mono">${prediction.target_price.toFixed(2)}</p>
        <p className={`mt-2 text-sm font-medium ${Number(movePct) >= 0 ? "text-success" : "text-destructive"}`}>
          {Number(movePct) >= 0 ? "+" : ""}
          {movePct}% from current price
        </p>
      </div>

      <div className={metricCardClass}>
        <div className="flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Range</p>
          {Number(movePct) >= 0 ? <TrendingUp className="h-4 w-4 text-success" /> : <TrendingDown className="h-4 w-4 text-destructive" />}
        </div>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Support</span>
            <span className="font-mono">${prediction.support_level.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Resistance</span>
            <span className="font-mono">${prediction.resistance_level.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const PredictionDetail = ({ quote, prediction, chartData, chartId }) => {
  if (!quote || !prediction) {
    return null;
  }

  const sentimentTone = predictionToneClasses[prediction.sentiment] || predictionToneClasses.Neutral;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.45fr_0.7fr] gap-4">
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4">
          <div>
            <p className="text-2xl font-semibold">{quote.name}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {quote.display_symbol} {quote.exchange ? `| ${quote.exchange}` : ""}
            </p>
          </div>
          <div className={`rounded-full border px-3 py-1.5 text-xs font-medium ${sentimentTone}`}>{prediction.sentiment} setup</div>
        </div>

        <PredictionChart quote={quote} prediction={prediction} chartData={chartData} chartId={chartId} />
      </section>

      <aside className="space-y-4">
        <div className={metricCardClass}>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Trading Context</p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Sector</span>
              <span className="text-right">{quote.sector || "N/A"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Market Cap</span>
              <span>{quote.market_cap || "N/A"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Day High</span>
              <span className="font-mono">{quote.high ? `$${quote.high.toFixed(2)}` : "N/A"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Day Low</span>
              <span className="font-mono">{quote.low ? `$${quote.low.toFixed(2)}` : "N/A"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Previous Close</span>
              <span className="font-mono">{quote.previous_close ? `$${quote.previous_close.toFixed(2)}` : "N/A"}</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};

const sentimentDotColors = {
  Bullish: "bg-emerald-400",
  Bearish: "bg-red-400",
  Neutral: "bg-slate-400",
};

const formatNewsTime = (isoString) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffHours = Math.floor(diffMs / 3600000);
    if (diffHours < 1) return "Just now";
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
};

const PredictionNewsSection = ({ news = [], isLoading }) => {
  if (isLoading) {
    return (
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Newspaper className="h-4 w-4 text-primary" />
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Bitcoin News</p>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border bg-muted/30 p-4 animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-2" />
              <div className="h-3 bg-muted rounded w-1/2" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!news.length) return null;

  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-2 mb-5">
        <Newspaper className="h-4 w-4 text-primary" />
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Bitcoin News</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {news.slice(0, 6).map((item) => {
          const dotColor = sentimentDotColors[item.sentiment] || sentimentDotColors.Neutral;
          return (
            <a
              key={item.id}
              href={item.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-xl border bg-card/70 backdrop-blur p-4 transition-all duration-200 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                  {item.headline}
                </h3>
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-primary shrink-0 mt-0.5 transition-colors" />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                <span className="font-medium">{item.sentiment}</span>
                <span className="text-muted-foreground/40">•</span>
                <span>{item.source}</span>
                <span className="text-muted-foreground/40">•</span>
                <span>{formatNewsTime(item.timestamp)}</span>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
};

const Prediction = () => {
  const [searchInput, setSearchInput] = useState("");
  const [selectedSymbol, setSelectedSymbol] = useState(DEFAULT_SYMBOL);
  const [pendingSymbol, setPendingSymbol] = useState(null);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [animateSearchResult, setAnimateSearchResult] = useState(false);

  const { data: predictionAssets = [], error: predictionAssetsError } = useQuery({
    queryKey: ["prediction-assets"],
    queryFn: getPredictionAssets,
  });

  const { data: marketStocks = [] } = useQuery({
    queryKey: ["prediction-stock-list"],
    queryFn: () => getMarketStocks(SEARCH_SYMBOLS),
  });

  const { data: btcNews = [], isLoading: btcNewsLoading } = useQuery({
    queryKey: ["prediction-btc-news"],
    queryFn: () => getStockNews(["AAPL", "MSFT", "NVDA", "TSLA", "GOOGL", "META"]),
    staleTime: 5 * 60 * 1000,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["prediction-stock-detail", selectedSymbol],
    queryFn: () => getStockDetails(selectedSymbol),
    enabled: Boolean(selectedSymbol),
  });

  const symbolOptions = useMemo(
    () =>
      marketStocks.map((stock) => ({
        symbol: stock.display_symbol,
        name: stock.name,
      })),
    [marketStocks],
  );

  const featuredAssets = useMemo(
    () => FEATURED_PREDICTION_SYMBOLS.map((symbol) => predictionAssets.find((item) => item.display_symbol === symbol)).filter(Boolean),
    [predictionAssets],
  );

  const defaultAsset = useMemo(
    () => featuredAssets.find((asset) => asset.display_symbol === DEFAULT_SYMBOL) || featuredAssets[0] || null,
    [featuredAssets],
  );

  const searchedChartData = useMemo(() => buildProjectedChart(data), [data]);
  const defaultChartData = useMemo(
    () => {
      if (!defaultAsset) return [];
      const totalPoints = 30;
      const pivotIndex = Math.floor(totalPoints * 0.78);
      const start = defaultAsset.price * 0.91;
      const pivotPrice = defaultAsset.price;
      const targetPrice = defaultAsset.prediction.target_price;

      return Array.from({ length: totalPoints }, (_, index) => {
        const dateLabel = new Date(Date.now() - (totalPoints - 1 - index) * 86400000)
          .toLocaleDateString("en-US", { month: "short", day: "2-digit" });

        if (index < pivotIndex) {
          const progress = index / (pivotIndex - 1);
          const price = start + (pivotPrice - start) * progress;
          return { date: dateLabel, actual: Number(price.toFixed(2)), projected: null, volume: Math.floor(800000 + Math.random() * 3000000) };
        }

        if (index === pivotIndex) {
          return { date: dateLabel, actual: Number(pivotPrice.toFixed(2)), projected: Number(pivotPrice.toFixed(2)), volume: Math.floor(800000 + Math.random() * 3000000) };
        }

        const progress = (index - pivotIndex) / (totalPoints - 1 - pivotIndex);
        const eased = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
        const projected = pivotPrice + (targetPrice - pivotPrice) * eased;
        return { date: dateLabel, actual: null, projected: Number(projected.toFixed(2)), volume: Math.floor(600000 + Math.random() * 2000000) };
      });
    },
    [defaultAsset],
  );

  useEffect(() => {
    if (!hasSearched) {
      return;
    }
    setAnimateSearchResult(true);
    const timer = setTimeout(() => setAnimateSearchResult(false), 450);
    return () => clearTimeout(timer);
  }, [selectedSymbol, hasSearched]);

  const beginPredictionSelection = (symbol) => {
    if (!symbol) {
      return;
    }

    if (hasAcceptedDisclaimerThisSession()) {
      setSelectedSymbol(symbol);
      setSearchInput(symbol);
      setHasSearched(true);
      return;
    }

    setPendingSymbol(symbol);
    setShowDisclaimer(true);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const normalized = searchInput.trim().toUpperCase();
    if (!normalized) {
      return;
    }
    beginPredictionSelection(normalized);
  };

  const acceptDisclaimer = () => {
    if (!pendingSymbol) {
      setShowDisclaimer(false);
      return;
    }

    setAcceptedDisclaimerThisSession();
    setSelectedSymbol(pendingSymbol);
    setSearchInput(pendingSymbol);
    setHasSearched(true);
    setPendingSymbol(null);
    setShowDisclaimer(false);
  };

  const dismissDisclaimer = () => {
    setPendingSymbol(null);
    setShowDisclaimer(false);
  };

  const handleFeaturedSelect = (symbol) => {
    beginPredictionSelection(symbol);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {showDisclaimer ? (
        <div className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-sm flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-full bg-amber-500/10 p-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Investment Disclaimer</h2>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    Invest on your own risk. These predictions are informational only and should not be treated as financial advice.
                  </p>
                </div>
              </div>
              <button type="button" onClick={dismissDisclaimer} className="rounded-md p-1 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={dismissDisclaimer} className="rounded-md border px-4 py-2 text-sm font-medium">
                Cancel
              </button>
              <button type="button" onClick={acceptDisclaimer} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                I Understand
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_0.85fr] gap-4">
        <section className="rounded-2xl border bg-card overflow-hidden">
          <div className="bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.18),_transparent_48%),linear-gradient(135deg,rgba(15,23,42,0.97),rgba(17,24,39,0.92))] px-6 py-6 text-white">
            <p className="text-xs uppercase tracking-[0.28em] text-blue-200/80">Default Prediction</p>
            <div className="mt-4 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div>
                <h1 className="text-4xl font-semibold">{defaultAsset?.name || "Prediction Lab"}</h1>
                <p className="mt-2 text-lg text-blue-100/80 font-mono">{defaultAsset?.display_symbol || DEFAULT_SYMBOL}</p>
                <p className="mt-4 max-w-2xl text-sm text-blue-100/70 leading-relaxed">
                  This default prediction stays on the left side when the page opens. Search from the right, and your searched prediction will appear above after disclaimer approval.
                </p>
              </div>

              {defaultAsset ? (
                <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 min-w-[220px]">
                  <p className="text-xs uppercase tracking-[0.2em] text-blue-100/70">Current Price</p>
                  <p className="mt-3 text-4xl font-semibold font-mono">${defaultAsset.price.toFixed(2)}</p>
                  <p className={`mt-2 text-sm font-mono ${defaultAsset.percent_change >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                    {defaultAsset.percent_change >= 0 ? "+" : ""}
                    {defaultAsset.percent_change.toFixed(2)}% today
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border bg-card p-5 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Search</p>
            <form className="mt-3 space-y-3" onSubmit={handleSearchSubmit}>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="prediction-symbol"
                  list="prediction-symbols"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value.replace(/\s+/g, "").toUpperCase())}
                  placeholder="Search stocks like AAPL or NVDA"
                  className="w-full rounded-md border bg-background pl-9 pr-24 py-2.5 text-sm font-mono outline-none ring-offset-background focus:ring-2 focus:ring-primary/40"
                />
                <datalist id="prediction-symbols">
                  {symbolOptions.map((item) => (
                    <option key={item.symbol} value={item.symbol}>
                      {item.name}
                    </option>
                  ))}
                </datalist>
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  Search
                </button>
              </div>
            </form>
          </div>

          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground mb-3">Featured Assets</p>
            <div className="space-y-3">
              {featuredAssets.map((asset) => {
                const assetMovePct = (((asset.prediction.target_price - asset.price) / asset.price) * 100).toFixed(2);
                const assetTone = predictionToneClasses[asset.prediction.sentiment] || predictionToneClasses.Neutral;

                return (
                  <button
                    key={asset.display_symbol}
                    type="button"
                    onClick={() => handleFeaturedSelect(asset.display_symbol)}
                    className={`w-full rounded-xl border p-4 text-left transition-snappy hover:border-primary/40 ${
                      defaultAsset?.display_symbol === asset.display_symbol ? "border-primary/50 bg-primary/5" : "bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{asset.name}</p>
                        <p className="text-xs text-muted-foreground font-mono mt-1">{asset.display_symbol}</p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${assetTone}`}>{asset.prediction.sentiment}</span>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <p className="text-2xl font-semibold font-mono">${asset.price.toFixed(2)}</p>
                      <p className={`text-sm font-medium ${Number(assetMovePct) >= 0 ? "text-success" : "text-destructive"}`}>
                        {Number(assetMovePct) >= 0 ? "+" : ""}
                        {assetMovePct}%
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {predictionAssetsError && !featuredAssets.length ? (
        <div className="rounded-lg border border-destructive/30 bg-card p-4 text-sm text-destructive">{predictionAssetsError.message}</div>
      ) : null}

      {hasSearched ? (
        <section
          className={`space-y-4 transition-all duration-500 ease-out ${
            animateSearchResult ? "opacity-0 translate-y-4" : "opacity-100 translate-y-0"
          }`}
        >
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-primary">Searched Prediction</p>
            <h2 className="mt-2 text-2xl font-semibold">Prediction Result for {selectedSymbol}</h2>
          </div>

          {isLoading ? <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading prediction data for {selectedSymbol}...</div> : null}
          {error ? <div className="rounded-lg border border-destructive/30 bg-card p-6 text-sm text-destructive">{error.message}</div> : null}

          {data?.quote && data?.prediction ? (
            <>
              <PredictionSummaryCards quote={data.quote} prediction={data.prediction} />
              <PredictionDetail quote={data.quote} prediction={data.prediction} chartData={searchedChartData} chartId={selectedSymbol} />
            </>
          ) : null}
        </section>
      ) : null}

      {!hasSearched && defaultAsset ? (
        <section className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-primary">Default Asset View</p>
            <h2 className="mt-2 text-2xl font-semibold">{defaultAsset.name} Prediction</h2>
          </div>

          <PredictionSummaryCards quote={defaultAsset} prediction={defaultAsset.prediction} />
          <PredictionDetail quote={defaultAsset} prediction={defaultAsset.prediction} chartData={defaultChartData} chartId="default" />

          <PredictionNewsSection news={btcNews} isLoading={btcNewsLoading} />
        </section>
      ) : null}
    </div>
  );
};

export default Prediction;
