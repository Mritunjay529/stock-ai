const PORTFOLIO_STORAGE_KEY = "stockai.portfolioHoldings";

const DEFAULT_HOLDINGS = [
  { ticker: "NVDA", name: "NVIDIA Corp", shares: 100, avgCost: 720 },
  { ticker: "AAPL", name: "Apple Inc.", shares: 80, avgCost: 175 },
  { ticker: "MSFT", name: "Microsoft", shares: 160, avgCost: 380 },
  { ticker: "AMZN", name: "Amazon.com", shares: 75, avgCost: 155 },
];

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getPortfolioHoldings() {
  return readJson(PORTFOLIO_STORAGE_KEY, DEFAULT_HOLDINGS);
}

export function savePortfolioHoldings(holdings) {
  writeJson(PORTFOLIO_STORAGE_KEY, holdings);
}
