from pydantic import BaseModel


class MarketQuote(BaseModel):
    symbol: str
    display_symbol: str
    name: str
    price: float
    change: float
    percent_change: float
    high: float | None = None
    low: float | None = None
    open: float | None = None
    previous_close: float | None = None
    market_cap: str | None = None
    sector: str | None = None
    exchange: str | None = None
    sentiment: str | None = None


class ChartPoint(BaseModel):
    date: str
    price: float
    volume: int | None = None


class StockNewsItem(BaseModel):
    id: int
    symbol: str
    headline: str
    source: str
    timestamp: str
    sentiment: str
    summary: str
    url: str | None = None


class StockDetailResponse(BaseModel):
    quote: MarketQuote
    chart: list[ChartPoint]
    stats: dict[str, str | float | int | None]
    prediction: dict[str, str | float | int]
