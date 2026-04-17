import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Brain, Radar, Search, Target, TrendingDown, TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { getMarketStocks, getPredictionAssets, getStockDetails } from "@/lib/marketApi";

const SEARCH_SYMBOLS = ["AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "TSLA", "AMD", "NFLX", "INTC", "CRM", "JPM"];
const FEATURED_PREDICTION_SYMBOLS = ["BTC", "ETH", "GOLD"];

const predictionToneClasses = {
  Bullish: "bg-success/10 text-success border-success/20",
  Bearish: "bg-destructive/10 text-destructive border-destructive/20",
  Neutral: "bg-muted text-muted-foreground border-border",
};

const Prediction = () => {
  const [searchInput, setSearchInput] = useState("NVDA");
  const [selectedSymbol, setSelectedSymbol] = useState("NVDA");

  const { data: predictionAssets = [], error: predictionAssetsError } = useQuery({
    queryKey: ["prediction-assets"],
    queryFn: getPredictionAssets,
  });

  const { data: marketStocks = [] } = useQuery({
    queryKey: ["prediction-stock-list"],
    queryFn: () => getMarketStocks(SEARCH_SYMBOLS),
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

  const chartData = useMemo(() => {
    const points = data?.chart || [];
    const targetPrice = data?.prediction?.target_price;
    const sentiment = data?.prediction?.sentiment;
    if (!points.length || !targetPrice || !sentiment) {
      return points.map((point) => ({
        ...point,
        actual: point.price,
        projected: point.price,
      }));
    }

    const pivotIndex = Math.max(0, points.length - 8);

    return points.map((point, index) => ({
      ...point,
      actual: point.price,
      projected:
        index < pivotIndex
          ? point.price
          : Number(
              (
                point.price +
                (targetPrice - points[pivotIndex].price) * ((index - pivotIndex + 1) / (points.length - pivotIndex))
              ).toFixed(2),
            ),
    }));
  }, [data]);

  const featuredAssets = useMemo(
    () => FEATURED_PREDICTION_SYMBOLS.map((symbol) => predictionAssets.find((item) => item.display_symbol === symbol)).filter(Boolean),
    [predictionAssets],
  );

  const prediction = data?.prediction;
  const quote = data?.quote;
  const upside = quote && prediction ? (((prediction.target_price - quote.price) / quote.price) * 100).toFixed(2) : null;
  const sentimentTone = prediction ? predictionToneClasses[prediction.sentiment] || predictionToneClasses.Neutral : predictionToneClasses.Neutral;

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const normalized = searchInput.trim().toUpperCase();
    if (!normalized) {
      return;
    }
    setSelectedSymbol(normalized);
    setSearchInput(normalized);
  };

  const handleFeaturedSelect = (symbol) => {
    setSelectedSymbol(symbol);
    setSearchInput(symbol);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="rounded-2xl border bg-card overflow-hidden">
        <div className="bg-gradient-to-r from-primary/15 via-primary/5 to-transparent px-6 py-6">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Prediction Lab</p>
              <h1 className="mt-2 text-3xl font-semibold">Fast live outlook across crypto, commodities, and stocks</h1>
              <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
                BTC, ETH, and Gold are loaded up front, and you can search another stock symbol anytime without waiting on unnecessary refetches.
              </p>
            </div>
            <form className="rounded-xl border bg-background/80 backdrop-blur px-4 py-3 min-w-[300px]" onSubmit={handleSearchSubmit}>
              <label className="block text-xs font-medium text-muted-foreground mb-2" htmlFor="prediction-symbol">
                Search a stock for prediction
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="prediction-symbol"
                  list="prediction-symbols"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value.replace(/\s+/g, "").toUpperCase())}
                  placeholder="Search stocks like AAPL or NVDA"
                  className="w-full rounded-md border bg-background pl-9 pr-20 py-2 text-sm font-mono outline-none ring-offset-background focus:ring-2 focus:ring-primary/40"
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
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {featuredAssets.map((asset) => {
          const assetUpside = (((asset.prediction.target_price - asset.price) / asset.price) * 100).toFixed(2);
          const assetTone = predictionToneClasses[asset.prediction.sentiment] || predictionToneClasses.Neutral;

          return (
            <button
              key={asset.display_symbol}
              type="button"
              onClick={() => handleFeaturedSelect(asset.display_symbol)}
              className={`rounded-xl border bg-card p-5 text-left transition-snappy hover:border-primary/40 hover:shadow-sm ${
                selectedSymbol === asset.display_symbol ? "border-primary/50" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{asset.name}</p>
                  <p className="mt-2 text-2xl font-semibold font-mono">{asset.display_symbol}</p>
                </div>
                <div className={`rounded-full border px-3 py-1 text-xs font-medium ${assetTone}`}>{asset.prediction.sentiment}</div>
              </div>
              <p className="mt-4 text-3xl font-semibold font-mono">${asset.price.toFixed(2)}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Target</p>
                  <p className="font-mono mt-1">${asset.prediction.target_price.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Move</p>
                  <p className={`font-mono mt-1 ${Number(assetUpside) >= 0 ? "text-success" : "text-destructive"}`}>
                    {Number(assetUpside) >= 0 ? "+" : ""}
                    {assetUpside}%
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {predictionAssetsError && !featuredAssets.length ? (
        <div className="rounded-lg border border-destructive/30 bg-card p-4 text-sm text-destructive">{predictionAssetsError.message}</div>
      ) : null}

      {isLoading ? (
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading prediction data for {selectedSymbol}...</div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-card p-6 text-sm text-destructive">{error.message}</div>
      ) : null}

      {quote && prediction ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-xl border bg-card p-5">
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

            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Model Bias</p>
                <Brain className="h-4 w-4 text-primary" />
              </div>
              <div className={`mt-3 inline-flex items-center rounded-full border px-3 py-1 text-sm font-medium ${sentimentTone}`}>
                {prediction.sentiment}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">Confidence: {prediction.confidence}%</p>
            </div>

            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Predicted Target</p>
                <Target className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-3 text-3xl font-semibold font-mono">${prediction.target_price.toFixed(2)}</p>
              <p className={`mt-2 text-sm font-medium ${Number(upside) >= 0 ? "text-success" : "text-destructive"}`}>
                {Number(upside) >= 0 ? "+" : ""}
                {upside}% from current price
              </p>
            </div>

            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Range</p>
                {quote.percent_change >= 0 ? <TrendingUp className="h-4 w-4 text-success" /> : <TrendingDown className="h-4 w-4 text-destructive" />}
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

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-lg font-semibold">{quote.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {quote.display_symbol} {quote.exchange ? `| ${quote.exchange}` : ""}
                  </p>
                </div>
                <div className={`rounded-full border px-3 py-1 text-xs font-medium ${sentimentTone}`}>{prediction.sentiment} setup</div>
              </div>

              <ResponsiveContainer width="100%" height={360}>
                <AreaChart data={chartData} margin={{ top: 12, right: 14, left: -16, bottom: 4 }}>
                  <defs>
                    <linearGradient id="predictionActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
                      <stop offset="65%" stopColor="#2563eb" stopOpacity={0.08} />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="predictionProjected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.22} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    domain={["auto", "auto"]}
                    tickFormatter={(value) => `$${Number(value).toFixed(0)}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    formatter={(value, name) => [`$${Number(value).toFixed(2)}`, name === "actual" ? "Live" : "Projected"]}
                  />
                  <ReferenceLine
                    y={prediction.target_price}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    strokeOpacity={0.7}
                    label={{ value: `Target $${prediction.target_price.toFixed(2)}`, fill: "#10b981", fontSize: 12, position: "insideTopRight" }}
                  />
                  <ReferenceLine
                    y={prediction.support_level}
                    stroke="#f59e0b"
                    strokeDasharray="3 5"
                    strokeOpacity={0.55}
                  />
                  <ReferenceLine
                    y={prediction.resistance_level}
                    stroke="#ef4444"
                    strokeDasharray="3 5"
                    strokeOpacity={0.45}
                  />
                  <Area type="monotone" dataKey="actual" stroke="#2563eb" strokeWidth={2.5} fill="url(#predictionActual)" name="actual" />
                  <Area type="monotone" dataKey="projected" stroke="#10b981" strokeWidth={2.5} fill="url(#predictionProjected)" name="projected" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl border bg-card p-5 space-y-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Trading Context</p>
                <div className="mt-3 space-y-3 text-sm">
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

              <div className="rounded-xl border bg-muted/30 p-4">
                <p className="text-sm font-semibold">Disclaimer</p>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  This application provides AI-based stock insights for informational purposes only and does not constitute financial advice. All investment decisions, including risk management and capital allocation, are the sole responsibility of the user.

                  Investing in financial markets involves risk, and users should conduct their own research or consult a financial advisor. The developers are not liable for any losses incurred through the use of this platform.
                </p>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default Prediction;
