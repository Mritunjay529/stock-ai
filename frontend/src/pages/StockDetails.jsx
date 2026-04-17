import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Brain, BarChart3 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";

import { getStockDetails } from "@/lib/marketApi";

const timeRanges = ["1D", "1W", "1M", "3M", "1Y", "ALL"];

const StockDetails = () => {
  const { ticker } = useParams();
  const [range, setRange] = useState("3M");
  const symbol = ticker || "NVDA";
  const { data, isLoading, error } = useQuery({
    queryKey: ["stock-details", symbol],
    queryFn: () => getStockDetails(symbol),
  });

  const stock = data?.quote;
  const technicalIndicators = useMemo(() => {
    if (!stock) {
      return [];
    }

    const spread = stock.high && stock.low ? stock.high - stock.low : 0;
    return [
      { name: "Daily Change", value: `${stock.percent_change.toFixed(2)}%`, signal: stock.sentiment },
      { name: "Open vs Price", value: stock.open ? `$${stock.open.toFixed(2)}` : "N/A", signal: stock.price >= (stock.open || 0) ? "Bullish" : "Bearish" },
      { name: "Day Range", value: spread ? `$${spread.toFixed(2)}` : "N/A", signal: "Neutral" },
      { name: "Previous Close", value: stock.previous_close ? `$${stock.previous_close.toFixed(2)}` : "N/A", signal: "Neutral" },
      { name: "Exchange", value: stock.exchange || "N/A", signal: "Neutral" },
      { name: "Sector", value: stock.sector || "N/A", signal: "Neutral" },
    ];
  }, [stock]);

  const chartData = useMemo(() => {
    const source = data?.chart || [];
    if (range === "ALL") {
      return source;
    }
    const rangeMap = {
      "1D": 1,
      "1W": 7,
      "1M": 30,
      "3M": 90,
      "1Y": 365,
    };
    const days = rangeMap[range] || 90;
    return source.slice(-days);
  }, [data?.chart, range]);

  const composedChartData = useMemo(
    () =>
      chartData.map((point, index) => ({
        ...point,
        actual: point.price,
        predicted: index === chartData.length - 1 ? data?.prediction?.target_price || point.price : point.price,
      })),
    [chartData, data?.prediction?.target_price],
  );

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading live stock details...</div>
      </div>
    );
  }

  if (error || !stock) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-lg border border-destructive/30 bg-card p-6 text-sm text-destructive">
          {error?.message || "Unable to load stock details."}
        </div>
      </div>
    );
  }

  const sentimentColor =
    stock.sentiment === "Bullish" ? "text-success" : stock.sentiment === "Bearish" ? "text-destructive" : "text-muted-foreground";
  const sentimentBg =
    stock.sentiment === "Bullish" ? "bg-success/10" : stock.sentiment === "Bearish" ? "bg-destructive/10" : "bg-muted";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/" className="p-1.5 rounded hover:bg-muted transition-snappy">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold font-mono">{stock.display_symbol}</h1>
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${sentimentBg} ${sentimentColor}`}>{stock.sentiment}</span>
          </div>
          <p className="text-sm text-muted-foreground">{stock.name}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="font-mono text-2xl font-semibold">${stock.price.toFixed(2)}</p>
          <p className={`font-mono text-sm ${stock.percent_change >= 0 ? "text-success" : "text-destructive"}`}>
            {stock.percent_change >= 0 ? "+" : ""}
            {stock.percent_change.toFixed(2)}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-10 gap-4">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-card rounded-lg border p-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-semibold">Price Chart - Actual vs Predicted</p>
              <div className="flex gap-1">
                {timeRanges.map((item) => (
                  <button
                    key={item}
                    onClick={() => setRange(item)}
                    className={`px-2.5 py-1 text-xs rounded font-medium transition-snappy ${
                      range === item ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={composedChartData}>
                <defs>
                  <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.15} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} interval={14} />
                <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                />
                <Area type="monotone" dataKey="actual" stroke="#3B82F6" strokeWidth={2} fill="url(#actualGrad)" name="Actual" />
                <Line type="monotone" dataKey="predicted" stroke="#10B981" strokeWidth={1.5} strokeDasharray="4 4" dot={false} name="Predicted" />
              </AreaChart>
            </ResponsiveContainer>
            <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="w-3 h-0.5 bg-primary inline-block rounded" /> Actual
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-0.5 bg-success inline-block rounded border-dashed" style={{ borderTop: "1.5px dashed #10B981", background: "none" }} /> Predicted
              </span>
            </div>
          </div>

          <div className="bg-card rounded-lg border p-4">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-semibold">Technical Indicators</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {technicalIndicators.map((indicator) => (
                <div key={indicator.name} className="border rounded-md p-3">
                  <p className="text-xs text-muted-foreground">{indicator.name}</p>
                  <p className="font-mono text-sm font-semibold mt-1">{indicator.value}</p>
                  <span
                    className={`text-xs font-medium ${
                      indicator.signal === "Bullish"
                        ? "text-success"
                        : indicator.signal === "Bearish" || indicator.signal === "Overbought"
                          ? "text-destructive"
                          : "text-muted-foreground"
                    }`}
                  >
                    {indicator.signal}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="bg-card rounded-lg border p-4">
            <div className="flex items-center gap-2 mb-4">
              <Brain className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold">AI Prediction</p>
            </div>
            <div className="space-y-3">
              <div className="text-center py-3">
                <p className={`text-3xl font-bold font-mono ${sentimentColor}`}>{data.prediction.sentiment}</p>
                <p className="text-xs text-muted-foreground mt-1">Model Confidence</p>
                <div className="mt-2 w-full bg-muted rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      data.prediction.sentiment === "Bullish"
                        ? "bg-success"
                        : data.prediction.sentiment === "Bearish"
                          ? "bg-destructive"
                          : "bg-muted-foreground"
                    }`}
                    style={{ width: `${data.prediction.confidence}%` }}
                  />
                </div>
                <p className="font-mono text-xs mt-1">{data.prediction.confidence}%</p>
              </div>
              <div className="border-t pt-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Predicted Target</span>
                  <span className="font-mono font-medium">${data.prediction.target_price.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Support Level</span>
                  <span className="font-mono font-medium">${data.prediction.support_level.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Resistance</span>
                  <span className="font-mono font-medium">${data.prediction.resistance_level.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-lg border p-4">
            <p className="text-sm font-semibold mb-3">Sentiment Gauge</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden flex">
                <div className="bg-success h-full" style={{ width: "55%" }} />
                <div className="bg-muted-foreground/30 h-full" style={{ width: "20%" }} />
                <div className="bg-destructive h-full" style={{ width: "25%" }} />
              </div>
            </div>
            <div className="flex justify-between text-xs mt-2 text-muted-foreground">
              <span className="text-success">55% Bull</span>
              <span>20% Neutral</span>
              <span className="text-destructive">25% Bear</span>
            </div>
          </div>

          <div className="bg-card rounded-lg border p-4">
            <p className="text-sm font-semibold mb-3">Key Stats</p>
            <div className="space-y-2">
              {[
                ["Market Cap", data.stats.market_cap || "N/A"],
                ["Exchange", data.stats.exchange || "N/A"],
                ["Day High", stock.high ? `$${stock.high.toFixed(2)}` : "N/A"],
                ["Day Low", stock.low ? `$${stock.low.toFixed(2)}` : "N/A"],
                ["Previous Close", stock.previous_close ? `$${stock.previous_close.toFixed(2)}` : "N/A"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-mono font-medium">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StockDetails;
