import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, CartesianGrid } from "recharts";

import { getCurrentUser } from "@/lib/auth";
import { getMarketStocks } from "@/lib/marketApi";
import { getPortfolioHoldings, savePortfolioHoldings } from "@/lib/portfolio";

const COLORS = ["#1d4ed8", "#059669", "#d97706", "#dc2626", "#7c3aed", "#db2777", "#0891b2", "#65a30d"];

const EMPTY_FORM = {
  ticker: "",
  name: "",
  shares: "",
  avgCost: "",
};

function buildPerformanceSeries(holdings) {
  const start = new Date();
  start.setDate(start.getDate() - 41);

  return Array.from({ length: 14 }, (_, index) => {
    const currentDate = new Date(start);
    currentDate.setDate(start.getDate() + index * 3);

    const portfolioValue = holdings.reduce((sum, holding) => {
      const progress = index / 13;
      const livePrice = holding.currentPrice ?? holding.avgCost;
      const base = holding.avgCost + (livePrice - holding.avgCost) * progress;
      const wave = (Math.sin(index + holding.ticker.length) * 0.018 + 1) * base;
      return sum + holding.shares * wave;
    }, 0);

    return {
      date: currentDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      value: Number(portfolioValue.toFixed(2)),
    };
  });
}

const Portfolio = () => {
  const user = getCurrentUser();
  const [holdings, setHoldings] = useState(() => getPortfolioHoldings());
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingTicker, setEditingTicker] = useState(null);

  const portfolioSymbols = useMemo(
    () => Array.from(new Set(holdings.map((holding) => holding.ticker.trim().toUpperCase()).filter(Boolean))),
    [holdings],
  );

  const { data: liveQuotes = [], isLoading, error } = useQuery({
    queryKey: ["portfolio-live-quotes", portfolioSymbols],
    queryFn: () => getMarketStocks(portfolioSymbols),
    enabled: portfolioSymbols.length > 0,
  });

  const quoteMap = useMemo(
    () => Object.fromEntries(liveQuotes.map((quote) => [quote.display_symbol, quote])),
    [liveQuotes],
  );

  const enriched = useMemo(
    () =>
      holdings.map((holding) => {
        const quote = quoteMap[holding.ticker];
        const currentPrice = quote?.price ?? holding.avgCost;
        const value = holding.shares * currentPrice;
        const cost = holding.shares * holding.avgCost;
        const pl = value - cost;
        const plPct = cost ? (pl / cost) * 100 : 0;

        return {
          ...holding,
          name: quote?.name || holding.name,
          currentPrice,
          dayChange: quote?.percent_change ?? 0,
          value,
          cost,
          pl,
          plPct,
        };
      }),
    [holdings, quoteMap],
  );

  const totalValue = enriched.reduce((sum, holding) => sum + holding.value, 0);
  const totalCost = enriched.reduce((sum, holding) => sum + holding.cost, 0);
  const totalPL = totalValue - totalCost;
  const totalPLPct = totalCost ? (totalPL / totalCost) * 100 : 0;
  const pieData = enriched.map((holding) => ({ name: holding.ticker, value: holding.value }));
  const perfData = useMemo(() => buildPerformanceSeries(enriched), [enriched]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingTicker(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextHolding = {
      ticker: form.ticker.trim().toUpperCase(),
      name: form.name.trim() || form.ticker.trim().toUpperCase(),
      shares: Number(form.shares),
      avgCost: Number(form.avgCost),
    };

    if (!nextHolding.ticker || nextHolding.shares <= 0 || nextHolding.avgCost <= 0) {
      return;
    }

    const nextHoldings = editingTicker
      ? holdings.map((holding) => (holding.ticker === editingTicker ? nextHolding : holding))
      : [...holdings.filter((holding) => holding.ticker !== nextHolding.ticker), nextHolding];

    setHoldings(nextHoldings);
    savePortfolioHoldings(nextHoldings);
    resetForm();
  };

  const handleEdit = (holding) => {
    setEditingTicker(holding.ticker);
    setForm({
      ticker: holding.ticker,
      name: holding.name,
      shares: String(holding.shares),
      avgCost: String(holding.avgCost),
    });
  };

  const handleDelete = (ticker) => {
    const nextHoldings = holdings.filter((holding) => holding.ticker !== ticker);
    setHoldings(nextHoldings);
    savePortfolioHoldings(nextHoldings);
    if (editingTicker === ticker) {
      resetForm();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Portfolio</h1>
          <p className="text-sm text-muted-foreground">Signed in as {user?.name}. Holdings are editable and prices update from live market data.</p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-xl border bg-card p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 min-w-0 lg:min-w-[760px]">
          <input
            value={form.ticker}
            onChange={(event) => setForm((current) => ({ ...current, ticker: event.target.value.toUpperCase() }))}
            placeholder="Ticker"
            className="rounded-md border bg-background px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-primary/40"
          />
          <input
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder="Company name"
            className="rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
          />
          <input
            type="number"
            min="1"
            step="1"
            value={form.shares}
            onChange={(event) => setForm((current) => ({ ...current, shares: event.target.value }))}
            placeholder="Shares"
            className="rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
          />
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={form.avgCost}
            onChange={(event) => setForm((current) => ({ ...current, avgCost: event.target.value }))}
            placeholder="Avg cost"
            className="rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
          />
          <div className="flex gap-2">
            <button type="submit" className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
              <Plus className="h-4 w-4" />
              {editingTicker ? "Update" : "Add"}
            </button>
            {editingTicker ? (
              <button type="button" onClick={resetForm} className="rounded-md border px-4 py-2 text-sm font-medium">
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Total Value</p>
          <p className="font-mono text-2xl font-semibold mt-1">
            ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-card rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Total P/L</p>
          <p className={`font-mono text-2xl font-semibold mt-1 ${totalPL >= 0 ? "text-success" : "text-destructive"}`}>
            {totalPL >= 0 ? "+" : ""}${Math.abs(totalPL).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-card rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Return</p>
          <p className={`font-mono text-2xl font-semibold mt-1 ${totalPLPct >= 0 ? "text-success" : "text-destructive"}`}>
            {totalPLPct >= 0 ? "+" : ""}
            {totalPLPct.toFixed(2)}%
          </p>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-destructive/30 bg-card p-4 text-sm text-destructive">{error.message}</div> : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card rounded-lg border p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold">Portfolio Performance</p>
              <p className="text-xs text-muted-foreground">Recomputed from your current holdings and live prices</p>
            </div>
            {isLoading ? <span className="text-xs text-muted-foreground">Refreshing live prices...</span> : null}
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={perfData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.35} />
                  <stop offset="70%" stopColor="#2563eb" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.25} />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} />
              <Tooltip
                contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px" }}
                formatter={(val) => [`$${Number(val).toLocaleString()}`, "Portfolio"]}
              />
              <Area type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={2.5} fill="url(#perfGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card rounded-lg border p-4">
          <p className="text-sm font-semibold mb-2">Allocation</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={58} outerRadius={88} dataKey="value" paddingAngle={2}>
                {pieData.map((item, index) => (
                  <Cell key={item.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(val) => `$${Number(val).toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-2 mt-2">
            {pieData.map((item, index) => (
              <span key={item.name} className="flex items-center gap-1 text-xs">
                <span className="w-2 h-2 rounded-full inline-block" style={{ background: COLORS[index % COLORS.length] }} />
                {item.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-card rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground text-xs">
              <th className="px-4 py-3 font-medium">Ticker</th>
              <th className="px-4 py-3 font-medium hidden sm:table-cell">Name</th>
              <th className="px-4 py-3 font-medium text-right">Shares</th>
              <th className="px-4 py-3 font-medium text-right hidden sm:table-cell">Avg Cost</th>
              <th className="px-4 py-3 font-medium text-right">Live Price</th>
              <th className="px-4 py-3 font-medium text-right hidden lg:table-cell">Day</th>
              <th className="px-4 py-3 font-medium text-right">P/L</th>
              <th className="px-4 py-3 font-medium text-right">Return</th>
              <th className="px-4 py-3 font-medium text-right">Manage</th>
            </tr>
          </thead>
          <tbody>
            {enriched.map((holding) => (
              <tr key={holding.ticker} className="border-b last:border-0 hover:bg-muted/30 transition-snappy">
                <td className="px-4 py-3">
                  <Link to={`/stock/${holding.ticker}`} className="font-mono font-semibold text-primary hover:underline">
                    {holding.ticker}
                  </Link>
                </td>
                <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{holding.name}</td>
                <td className="px-4 py-3 font-mono text-right">{holding.shares}</td>
                <td className="px-4 py-3 font-mono text-right text-muted-foreground hidden sm:table-cell">${holding.avgCost.toFixed(2)}</td>
                <td className="px-4 py-3 font-mono text-right">${holding.currentPrice.toFixed(2)}</td>
                <td className={`px-4 py-3 font-mono text-right hidden lg:table-cell ${holding.dayChange >= 0 ? "text-success" : "text-destructive"}`}>
                  {holding.dayChange >= 0 ? "+" : ""}
                  {holding.dayChange.toFixed(2)}%
                </td>
                <td className={`px-4 py-3 font-mono text-right ${holding.pl >= 0 ? "text-success" : "text-destructive"}`}>
                  {holding.pl >= 0 ? "+" : ""}${Math.abs(holding.pl).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className={`px-4 py-3 font-mono text-right ${holding.plPct >= 0 ? "text-success" : "text-destructive"}`}>
                  <span className="flex items-center justify-end gap-1">
                    {holding.plPct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {holding.plPct >= 0 ? "+" : ""}
                    {holding.plPct.toFixed(2)}%
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" onClick={() => handleEdit(holding)} className="rounded-md border px-3 py-1.5 text-xs font-medium">
                      Edit
                    </button>
                    <button type="button" onClick={() => handleDelete(holding.ticker)} className="rounded-md border border-destructive/20 px-3 py-1.5 text-xs font-medium text-destructive">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Portfolio;
