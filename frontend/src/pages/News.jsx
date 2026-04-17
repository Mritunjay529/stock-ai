import { useQuery } from "@tanstack/react-query";

import { getStockNews } from "@/lib/marketApi";

const sentimentConfig = {
  Bullish: "bg-success/10 text-success",
  Bearish: "bg-destructive/10 text-destructive",
  Neutral: "bg-muted text-muted-foreground",
};

const formatTimestamp = (value) =>
  new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const News = () => {
  const { data: newsItems = [], isLoading, error } = useQuery({
    queryKey: ["stock-news"],
    queryFn: () => getStockNews(),
  });

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading stock news...</div>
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
        <h1 className="text-2xl font-semibold">News & Sentiment</h1>
        <p className="text-sm text-muted-foreground mt-1">Latest stock-only headlines and sentiment signals</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {["Bullish", "Neutral", "Bearish"].map((sentiment) => {
          const count = newsItems.filter((item) => item.sentiment === sentiment).length;
          const sentimentClass =
            sentiment === "Bullish" ? "text-success" : sentiment === "Bearish" ? "text-destructive" : "text-muted-foreground";

          return (
            <div key={sentiment} className="bg-card rounded-lg border p-4 text-center">
              <p className={`text-2xl font-bold font-mono ${sentimentClass}`}>{count}</p>
              <p className="text-xs text-muted-foreground mt-1">{sentiment}</p>
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        {newsItems.map((item) => (
          <article key={`${item.symbol}-${item.id}`} className="bg-card rounded-lg border p-4 hover:border-primary/30 transition-snappy">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <h2 className="text-sm font-semibold leading-snug">{item.headline}</h2>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{item.summary}</p>
                <div className="flex items-center gap-3 mt-3">
                  <span className="text-xs font-mono text-primary">{item.symbol}</span>
                  <span className="text-xs text-muted-foreground">{item.source}</span>
                  <span className="text-xs text-muted-foreground">|</span>
                  <span className="text-xs text-muted-foreground">{formatTimestamp(item.timestamp)}</span>
                </div>
              </div>
              <span className={`shrink-0 px-2.5 py-1 rounded text-xs font-medium ${sentimentConfig[item.sentiment]}`}>
                {item.sentiment}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default News;
