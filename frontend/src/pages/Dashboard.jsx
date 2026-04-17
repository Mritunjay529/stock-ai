import { useMemo } from "react";
import { Link } from "react-router-dom";
import { TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts";

import { getMarketOverview } from "@/lib/marketApi";

const generateChartData = (base, drift = 0, points = 24) => {
  const data = [];
  let price = base;

  for (let i = 0; i < points; i += 1) {
    price += base * 0.0012 + drift;
    data.push({ day: `D${i + 1}`, price: parseFloat(price.toFixed(2)) });
  }

  return data;
};

const MiniChart = ({ data, positive }) => (
  <ResponsiveContainer width="100%" height={40}>
    <AreaChart data={data}>
      <defs>
        <linearGradient id={positive ? "greenGrad" : "redGrad"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={positive ? "#10B981" : "#EF4444"} stopOpacity={0.3} />
          <stop offset="100%" stopColor={positive ? "#10B981" : "#EF4444"} stopOpacity={0} />
        </linearGradient>
      </defs>
      <Area
        type="monotone"
        dataKey="price"
        stroke={positive ? "#10B981" : "#EF4444"}
        strokeWidth={1.5}
        fill={`url(#${positive ? "greenGrad" : "redGrad"})`}
      />
    </AreaChart>
  </ResponsiveContainer>
);

const Dashboard = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["market-overview"],
    queryFn: getMarketOverview,
  });

  const marketIndices = data?.indices || [];
  const topMovers = data?.top_movers || [];
  const watchlistItems = data?.watchlist || [];

  const chartDataMap = useMemo(
    () =>
      marketIndices.map((idx) => generateChartData(idx.price || 0, ((idx.percent_change || 0) / 100) * (idx.price || 0) * 0.04)),
    [marketIndices],
  );

  const portfolioData = useMemo(() => generateChartData(100000, 800, 60), []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading live market overview...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-lg border border-destructive/30 bg-card p-6 text-sm text-destructive">{error.message}</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Market overview and watchlist</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {marketIndices.map((idx, i) => (
          <div key={idx.display_symbol} className="bg-card rounded-lg border p-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-xs text-muted-foreground">{idx.name}</p>
                <p className="font-mono text-sm font-semibold">{idx.display_symbol}</p>
              </div>
              {idx.percent_change >= 0 ? (
                <TrendingUp className="h-4 w-4 text-success" />
              ) : (
                <TrendingDown className="h-4 w-4 text-destructive" />
              )}
            </div>
            <p className="font-mono text-lg font-semibold">{idx.price.toLocaleString()}</p>
            <p className={`font-mono text-xs font-medium ${idx.percent_change >= 0 ? "text-success" : "text-destructive"}`}>
              {idx.percent_change >= 0 ? "+" : ""}
              {idx.percent_change.toFixed(2)}%
            </p>
            <div className="mt-2">
              <MiniChart data={chartDataMap[i]} positive={idx.percent_change >= 0} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card rounded-lg border p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm text-muted-foreground">Portfolio Value</p>
              <p className="font-mono text-2xl font-semibold">$124,532.80</p>
              <p className="font-mono text-xs text-success font-medium">+$2,341.50 (1.92%)</p>
            </div>
            <Link to="/portfolio" className="text-xs text-primary flex items-center gap-1 hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={portfolioData}>
              <defs>
                <linearGradient id="portfolioGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" hide />
              <YAxis hide domain={["dataMin - 500", "dataMax + 500"]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(val) => [`$${val.toLocaleString()}`, "Value"]}
              />
              <Area type="monotone" dataKey="price" stroke="#3B82F6" strokeWidth={2} fill="url(#portfolioGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card rounded-lg border p-4">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold">Top Movers</p>
            <Link to="/markets" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {topMovers.map((stock) => (
              <Link
                key={stock.display_symbol}
                to={`/stock/${stock.display_symbol}`}
                className="flex items-center justify-between py-1.5 hover:bg-muted/50 rounded px-2 -mx-2 transition-snappy"
              >
                <div>
                  <p className="font-mono text-sm font-semibold">{stock.display_symbol}</p>
                  <p className="text-xs text-muted-foreground">{stock.name}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm">${stock.price.toFixed(2)}</p>
                  <p className={`font-mono text-xs ${stock.percent_change >= 0 ? "text-success" : "text-destructive"}`}>
                    {stock.percent_change >= 0 ? "+" : ""}
                    {stock.percent_change.toFixed(2)}%
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card rounded-lg border p-4">
        <p className="text-sm font-semibold mb-4">Watchlist</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 font-medium">Ticker</th>
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium text-right">Price</th>
                <th className="pb-2 font-medium text-right">Change</th>
                <th className="pb-2 font-medium text-right">AI Prediction</th>
              </tr>
            </thead>
            <tbody>
              {watchlistItems.map((item) => (
                <tr key={item.display_symbol} className="border-b last:border-0">
                  <td className="py-2.5 font-mono font-semibold">
                    <Link to={`/stock/${item.display_symbol}`} className="text-primary hover:underline">
                      {item.display_symbol}
                    </Link>
                  </td>
                  <td className="py-2.5 text-muted-foreground">{item.name}</td>
                  <td className="py-2.5 font-mono text-right">${item.price.toFixed(2)}</td>
                  <td className={`py-2.5 font-mono text-right ${item.percent_change >= 0 ? "text-success" : "text-destructive"}`}>
                    {item.percent_change >= 0 ? "+" : ""}
                    {item.percent_change.toFixed(2)}%
                  </td>
                  <td className="py-2.5 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                        item.prediction === "Bullish"
                          ? "bg-success/10 text-success"
                          : item.prediction === "Bearish"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {item.prediction}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
