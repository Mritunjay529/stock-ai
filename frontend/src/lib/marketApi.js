const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function apiRequest(path) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`);
  } catch {
    throw new Error(`Cannot reach backend API at ${API_BASE_URL}. Start the backend server and try again.`);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "Request failed.");
  }

  return data;
}

export async function getMarketOverview() {
  return apiRequest("/api/v1/markets/overview");
}

export async function getMarketStocks(symbols) {
  const query = symbols?.length ? `?symbols=${encodeURIComponent(symbols.join(","))}` : "";
  return apiRequest(`/api/v1/markets/stocks${query}`);
}

export async function getStockDetails(symbol) {
  return apiRequest(`/api/v1/markets/stocks/${encodeURIComponent(symbol)}`);
}

export async function getStockNews(symbols) {
  const query = symbols?.length ? `?symbols=${encodeURIComponent(symbols.join(","))}` : "";
  return apiRequest(`/api/v1/markets/news${query}`);
}

export async function getPredictionAssets() {
  return apiRequest("/api/v1/markets/predictions/assets");
}
