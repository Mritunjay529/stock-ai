import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AreaChart, Area, ResponsiveContainer } from "recharts";

import { getMarketStocks } from "@/lib/marketApi";

const generateMini = (base, percentChange) => {
  const data = [];
  let price = base;
  const drift = ((percentChange || 0) / 100) * base * 0.03;

  for (let i = 0; i < 20; i += 1) {
    price += drift;
    data.push({ v: parseFloat(price.toFixed(2)) });
  }

  return data;
};

const Markets = () => {
  const [search, setSearch] = useState("");
  const [sector, setSector] = useState("All");
  const { data: allStocks = [], isLoading, error } = useQuery({
    queryKey: ["market-stocks"],
    queryFn: () => getMarketStocks(),
  });

  const sectors = ["All", ...new Set(allStocks.map((stock) => stock.sector || "Unknown"))];

  const filtered = allStocks.filter((stock) => {
    const matchSearch =
      stock.display_symbol.toLowerCase().includes(search.toLowerCase()) ||
      stock.name.toLowerCase().includes(search.toLowerCase());
    const matchSector = sector === "All" || (stock.sector || "Unknown") === sector;
    return matchSearch && matchSector;
  });

  const miniCharts = useMemo(
    () => Object.fromEntries(allStocks.map((stock) => [stock.display_symbol, generateMini(stock.price, stock.percent_change)])),
    [allStocks],
  );

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading live market data...</div>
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
      <h1 className="text-2xl font-semibold">Markets</h1>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search stocks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border rounded-lg bg-card focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
        <div className="flex gap-1 flex-wrap">
          {sectors.map((item) => (
            <button
              key={item}
              onClick={() => setSector(item)}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-snappy ${
                sector === item ? "bg-primary text-primary-foreground" : "text-muted-foreground bg-muted hover:bg-muted/80"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-card rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground text-xs">
              <th className="px-4 py-3 font-medium">Ticker</th>
              <th className="px-4 py-3 font-medium hidden sm:table-cell">Name</th>
              <th className="px-4 py-3 font-medium text-right">Price</th>
              <th className="px-4 py-3 font-medium text-right">Change</th>
              <th className="px-4 py-3 font-medium text-right hidden md:table-cell">Market Cap</th>
              <th className="px-4 py-3 font-medium hidden lg:table-cell w-24">Trend</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((stock) => (
              <tr key={stock.display_symbol} className="border-b last:border-0 hover:bg-muted/30 transition-snappy">
                <td className="px-4 py-3">
                  <Link to={`/stock/${stock.display_symbol}`} className="font-mono font-semibold text-primary hover:underline">
                    {stock.display_symbol}
                  </Link>
                </td>
                <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{stock.name}</td>
                <td className="px-4 py-3 font-mono text-right">${stock.price.toFixed(2)}</td>
                <td className={`px-4 py-3 font-mono text-right ${stock.percent_change >= 0 ? "text-success" : "text-destructive"}`}>
                  {stock.percent_change >= 0 ? "+" : ""}
                  {stock.percent_change.toFixed(2)}%
                </td>
                <td className="px-4 py-3 font-mono text-right hidden md:table-cell text-muted-foreground">{stock.market_cap || "-"}</td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <ResponsiveContainer width={80} height={30}>
                    <AreaChart data={miniCharts[stock.display_symbol]}>
                      <Area type="monotone" dataKey="v" stroke={stock.percent_change >= 0 ? "#10B981" : "#EF4444"} strokeWidth={1.5} fill="none" />
                    </AreaChart>
                  </ResponsiveContainer>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Markets;
