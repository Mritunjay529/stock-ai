import asyncio
import random
from datetime import UTC, date, datetime, timedelta
from math import isnan
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings

INDEX_SYMBOLS = [
    {"symbol": "BINANCE:BTCUSDT", "display_symbol": "BTC", "name": "Bitcoin"},
    {"symbol": "BINANCE:ETHUSDT", "display_symbol": "ETH", "name": "Ethereum"},
    {"symbol": "OANDA:XAU_USD", "display_symbol": "GOLD", "name": "Gold"},
]

DEFAULT_MARKET_SYMBOLS = [
    "AAPL",
    "MSFT",
    "NVDA",
    "GOOGL",
    "AMZN",
    "META",
    "TSLA",
    "AMD",
]

DEFAULT_NEWS_SYMBOLS = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "AMD"]
PREDICTION_ASSETS = [
    {"symbol": "BINANCE:BTCUSDT", "display_symbol": "BTC", "name": "Bitcoin"},
    {"symbol": "BINANCE:ETHUSDT", "display_symbol": "ETH", "name": "Ethereum"},
    {"symbol": "OANDA:XAU_USD", "display_symbol": "GOLD", "name": "Gold"},
]
SYMBOL_ALIASES = {
    "BTC": {"symbol": "BINANCE:BTCUSDT", "display_symbol": "BTC", "name": "Bitcoin"},
    "BTCUSDT": {"symbol": "BINANCE:BTCUSDT", "display_symbol": "BTC", "name": "Bitcoin"},
    "ETH": {"symbol": "BINANCE:ETHUSDT", "display_symbol": "ETH", "name": "Ethereum"},
    "ETHUSDT": {"symbol": "BINANCE:ETHUSDT", "display_symbol": "ETH", "name": "Ethereum"},
    "GOLD": {"symbol": "OANDA:XAU_USD", "display_symbol": "GOLD", "name": "Gold"},
    "XAUUSD": {"symbol": "OANDA:XAU_USD", "display_symbol": "GOLD", "name": "Gold"},
}
FALLBACK_QUOTES = {
    "AAPL": {"name": "Apple Inc.", "price": 212.45, "percent_change": 1.24, "market_cap": "3.2T", "sector": "Technology"},
    "MSFT": {"name": "Microsoft Corporation", "price": 468.1, "percent_change": 0.88, "market_cap": "3.5T", "sector": "Technology"},
    "NVDA": {"name": "NVIDIA Corporation", "price": 934.2, "percent_change": 2.46, "market_cap": "2.9T", "sector": "Technology"},
    "GOOGL": {"name": "Alphabet Inc.", "price": 178.3, "percent_change": -0.42, "market_cap": "2.1T", "sector": "Technology"},
    "AMZN": {"name": "Amazon.com, Inc.", "price": 201.15, "percent_change": 0.64, "market_cap": "2.1T", "sector": "Consumer Cyclical"},
    "META": {"name": "Meta Platforms, Inc.", "price": 588.35, "percent_change": 1.11, "market_cap": "1.5T", "sector": "Technology"},
    "TSLA": {"name": "Tesla, Inc.", "price": 233.4, "percent_change": -1.37, "market_cap": "760B", "sector": "Automotive"},
    "AMD": {"name": "Advanced Micro Devices, Inc.", "price": 182.75, "percent_change": 1.93, "market_cap": "295B", "sector": "Technology"},
    "BTC": {"name": "Bitcoin", "price": 82150.0, "percent_change": 1.82, "market_cap": "1.6T", "sector": "Crypto"},
    "ETH": {"name": "Ethereum", "price": 4180.0, "percent_change": 1.26, "market_cap": "500B", "sector": "Crypto"},
    "GOLD": {"name": "Gold", "price": 2328.4, "percent_change": 0.54, "market_cap": None, "sector": "Commodity"},
}


class MarketService:
    _http_client: httpx.AsyncClient | None = None
    _cache: dict[tuple[str, tuple[tuple[str, str], ...]], tuple[float, Any]] = {}
    _ttl_by_path = {
        "/quote": 15,
        "/stock/profile2": 3600,
        "/stock/candle": 300,
        "/company-news": 180,
    }

    def __init__(self) -> None:
        self.settings = get_settings()
        self.base_url = "https://finnhub.io/api/v1"

    @classmethod
    def _get_http_client(cls) -> httpx.AsyncClient:
        if cls._http_client is None:
            cls._http_client = httpx.AsyncClient(timeout=12.0)
        return cls._http_client

    @classmethod
    def _get_cache_key(cls, path: str, params: dict[str, Any]) -> tuple[str, tuple[tuple[str, str], ...]]:
        return path, tuple(sorted((key, str(value)) for key, value in params.items()))

    @classmethod
    def _get_cached_response(cls, key: tuple[str, tuple[tuple[str, str], ...]]) -> Any | None:
        cached = cls._cache.get(key)
        if not cached:
            return None
        expires_at, value = cached
        if expires_at < datetime.now(UTC).timestamp():
            cls._cache.pop(key, None)
            return None
        return value

    @classmethod
    def _store_cached_response(
        cls,
        key: tuple[str, tuple[tuple[str, str], ...]],
        path: str,
        value: Any,
    ) -> None:
        ttl = cls._ttl_by_path.get(path)
        if not ttl:
            return
        cls._cache[key] = (datetime.now(UTC).timestamp() + ttl, value)

    def _require_api_key(self) -> str:
        if not self.settings.finnhub_api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="FINNHUB_API_KEY is not configured on the backend.",
            )
        return self.settings.finnhub_api_key

    async def _request(self, path: str, params: dict[str, Any]) -> Any:
        token = self._require_api_key()
        query = {**params, "token": token}
        cache_key = self._get_cache_key(path, query)
        cached = self._get_cached_response(cache_key)
        if cached is not None:
            return cached

        client = self._get_http_client()
        try:
            response = await client.get(f"{self.base_url}{path}", params=query)
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == status.HTTP_401_UNAUTHORIZED:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Finnhub rejected the configured API key. Update FINNHUB_API_KEY and try again.",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to fetch live market data from Finnhub.",
            ) from exc
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Network error while contacting Finnhub.",
            ) from exc

        data = response.json()
        self._store_cached_response(cache_key, path, data)
        return data

    async def _get_quote(self, symbol: str) -> dict[str, Any]:
        return await self._request("/quote", {"symbol": symbol})

    async def _get_profile(self, symbol: str) -> dict[str, Any]:
        return await self._request("/stock/profile2", {"symbol": symbol})

    async def _get_candles(self, symbol: str, resolution: str = "D", days: int = 90) -> dict[str, Any]:
        now = datetime.now(UTC)
        start = now - timedelta(days=days)
        return await self._request(
            "/stock/candle",
            {
                "symbol": symbol,
                "resolution": resolution,
                "from": int(start.timestamp()),
                "to": int(now.timestamp()),
            },
        )

    async def _get_company_news(self, symbol: str, from_date: date, to_date: date) -> list[dict[str, Any]]:
        response = await self._request(
            "/company-news",
            {
                "symbol": symbol,
                "from": from_date.isoformat(),
                "to": to_date.isoformat(),
            },
        )
        return response if isinstance(response, list) else []

    def _safe_float(self, value: Any) -> float | None:
        if value is None:
            return None
        try:
            number = float(value)
        except (TypeError, ValueError):
            return None
        return None if isnan(number) else number

    def _build_sentiment(self, percent_change: float) -> str:
        if percent_change >= 1.5:
            return "Bullish"
        if percent_change <= -1.5:
            return "Bearish"
        return "Neutral"

    def _compact_market_cap(self, market_cap_millions: Any) -> str | None:
        value = self._safe_float(market_cap_millions)
        if not value:
            return None
        actual = value * 1_000_000
        if actual >= 1_000_000_000_000:
            return f"{actual / 1_000_000_000_000:.1f}T"
        if actual >= 1_000_000_000:
            return f"{actual / 1_000_000_000:.1f}B"
        return f"{actual / 1_000_000:.1f}M"

    def _infer_news_sentiment(self, text: str) -> str:
        lowered = text.lower()
        bullish_terms = ["beat", "surge", "growth", "upgrade", "record", "strong", "gain", "rally"]
        bearish_terms = ["miss", "drop", "fall", "cut", "downgrade", "weak", "lawsuit", "risk", "decline"]
        bullish_hits = sum(term in lowered for term in bullish_terms)
        bearish_hits = sum(term in lowered for term in bearish_terms)
        if bullish_hits > bearish_hits:
            return "Bullish"
        if bearish_hits > bullish_hits:
            return "Bearish"
        return "Neutral"

    def _build_prediction_from_quote(self, quote: dict[str, Any]) -> dict[str, str | float | int]:
        sentiment = quote["sentiment"] or "Neutral"
        low = quote["low"] or quote["price"]
        high = quote["high"] or quote["price"]
        if sentiment == "Bullish":
            move_pct = random.uniform(1.4, 6.8)
        elif sentiment == "Bearish":
            move_pct = random.uniform(-6.8, -1.4)
        else:
            move_pct = random.uniform(-1.8, 1.8)

        target_price = round(quote["price"] * (1 + move_pct / 100), 2)
        confidence = min(92, max(55, int(abs(move_pct) * 7) + int(abs(quote["percent_change"]) * 3) + 54))

        if sentiment == "Bullish":
            support_level = round(min(low * 0.997, quote["price"] * 0.992), 2)
            resistance_level = round(max(high * 1.01, target_price * 1.003), 2)
        elif sentiment == "Bearish":
            support_level = round(min(low * 0.99, target_price * 0.997), 2)
            resistance_level = round(max(high * 1.003, quote["price"] * 1.008), 2)
        else:
            support_level = round(min(low * 0.995, quote["price"] * 0.996), 2)
            resistance_level = round(max(high * 1.005, quote["price"] * 1.004), 2)

        return {
            "sentiment": sentiment,
            "confidence": confidence,
            "target_price": target_price,
            "support_level": support_level,
            "resistance_level": resistance_level,
        }

    def _get_fallback_seed(self, display_symbol: str) -> int:
        return sum(ord(char) for char in display_symbol)

    def _build_fallback_quote(
        self,
        *,
        symbol: str,
        display_symbol: str,
        default_name: str | None = None,
    ) -> dict[str, Any]:
        base = FALLBACK_QUOTES.get(display_symbol) or FALLBACK_QUOTES.get(symbol) or {}
        price = float(base.get("price", 100 + (self._get_fallback_seed(display_symbol) % 250)))
        percent_change = float(base.get("percent_change", ((self._get_fallback_seed(display_symbol) % 700) - 350) / 100))
        change = round(price * percent_change / 100, 2)
        return {
            "symbol": symbol,
            "display_symbol": display_symbol,
            "name": str(base.get("name") or default_name or display_symbol),
            "price": price,
            "change": change,
            "percent_change": percent_change,
            "high": round(price * 1.015, 2),
            "low": round(price * 0.985, 2),
            "open": round(price - change / 2, 2),
            "previous_close": round(price - change, 2),
            "market_cap": base.get("market_cap"),
            "sector": base.get("sector"),
            "exchange": "Fallback Feed",
            "sentiment": self._build_sentiment(percent_change),
            "is_fallback": True,
        }

    def _build_fallback_chart(self, display_symbol: str, price: float, days: int = 90) -> list[dict[str, Any]]:
        seed = self._get_fallback_seed(display_symbol)
        data: list[dict[str, Any]] = []
        current = price * 0.92
        start_date = datetime.now(UTC) - timedelta(days=days)
        for index in range(days):
            wave = ((seed + index * 7) % 9 - 4) * 0.003
            drift = 0.0012
            current = round(current * (1 + drift + wave), 2)
            data.append(
                {
                    "date": (start_date + timedelta(days=index)).strftime("%b %d"),
                    "price": current,
                    "volume": int(1_000_000 + ((seed * (index + 3)) % 4_000_000)),
                }
            )
        return data

    def _resolve_symbol(
        self,
        symbol: str,
        display_symbol: str | None = None,
        default_name: str | None = None,
    ) -> dict[str, str | None]:
        normalized = symbol.strip().upper()
        alias = SYMBOL_ALIASES.get(normalized)
        if alias:
            return {
                "symbol": alias["symbol"],
                "display_symbol": display_symbol or alias["display_symbol"],
                "name": default_name or alias["name"],
            }

        return {
            "symbol": normalized,
            "display_symbol": display_symbol or normalized,
            "name": default_name,
        }

    async def get_market_quote(
        self,
        *,
        symbol: str,
        display_symbol: str | None = None,
        default_name: str | None = None,
    ) -> dict[str, Any]:
        resolved = self._resolve_symbol(symbol, display_symbol, default_name)
        provider_symbol = str(resolved["symbol"])
        final_display_symbol = str(resolved["display_symbol"] or provider_symbol)
        try:
            quote = await self._get_quote(provider_symbol)
        except HTTPException:
            return self._build_fallback_quote(
                symbol=provider_symbol,
                display_symbol=final_display_symbol,
                default_name=resolved["name"],
            )
        profile: dict[str, Any] = {}
        if ":" not in provider_symbol and not provider_symbol.startswith("^"):
            try:
                profile = await self._get_profile(provider_symbol)
            except HTTPException:
                profile = {}

        current_price = self._safe_float(quote.get("c")) or 0.0
        percent_change = self._safe_float(quote.get("dp")) or 0.0
        price_change = self._safe_float(quote.get("d")) or 0.0

        return {
            "symbol": provider_symbol,
            "display_symbol": final_display_symbol or profile.get("ticker") or provider_symbol,
            "name": profile.get("name") or resolved["name"] or final_display_symbol or provider_symbol,
            "price": current_price,
            "change": price_change,
            "percent_change": percent_change,
            "high": self._safe_float(quote.get("h")),
            "low": self._safe_float(quote.get("l")),
            "open": self._safe_float(quote.get("o")),
            "previous_close": self._safe_float(quote.get("pc")),
            "market_cap": self._compact_market_cap(profile.get("marketCapitalization")),
            "sector": profile.get("finnhubIndustry"),
            "exchange": profile.get("exchange"),
            "sentiment": self._build_sentiment(percent_change),
            "is_fallback": False,
        }

    async def get_dashboard_overview(self) -> dict[str, Any]:
        indices = await asyncio.gather(
            *[
                self.get_market_quote(
                    symbol=item["symbol"],
                    display_symbol=item["display_symbol"],
                    default_name=item["name"],
                )
                for item in INDEX_SYMBOLS
            ]
        )

        movers = await asyncio.gather(
            *[self.get_market_quote(symbol=symbol) for symbol in DEFAULT_MARKET_SYMBOLS[:6]]
        )
        movers.sort(key=lambda item: item["percent_change"], reverse=True)

        watchlist_quotes = await asyncio.gather(
            *[self.get_market_quote(symbol=symbol) for symbol in ["MSFT", "AMD", "INTC", "CRM"]]
        )
        watchlist = [{**quote, "prediction": quote["sentiment"]} for quote in watchlist_quotes]

        return {
            "indices": indices,
            "top_movers": movers,
            "watchlist": watchlist,
        }

    async def get_market_list(self, symbols: list[str] | None = None) -> list[dict[str, Any]]:
        target_symbols = symbols or DEFAULT_MARKET_SYMBOLS
        return await asyncio.gather(*[self.get_market_quote(symbol=symbol) for symbol in target_symbols])

    async def get_stock_detail(self, symbol: str) -> dict[str, Any]:
        resolved = self._resolve_symbol(symbol)
        provider_symbol = str(resolved["symbol"])
        quote = await self.get_market_quote(
            symbol=provider_symbol,
            display_symbol=str(resolved["display_symbol"]),
            default_name=resolved["name"],
        )
        try:
            candles = await self._get_candles(provider_symbol)
        except HTTPException:
            candles = None

        chart = []
        if candles:
            closes = candles.get("c") or []
            timestamps = candles.get("t") or []
            volumes = candles.get("v") or []
            for index, close_price in enumerate(closes):
                timestamp = timestamps[index]
                volume = volumes[index] if index < len(volumes) else None
                chart.append(
                    {
                        "date": datetime.fromtimestamp(timestamp, UTC).strftime("%b %d"),
                        "price": round(float(close_price), 2),
                        "volume": int(volume) if volume is not None else None,
                    }
                )
        if not chart:
            chart = self._build_fallback_chart(str(resolved["display_symbol"]), quote["price"])

        prediction = self._build_prediction_from_quote(quote)

        stats = {
            "market_cap": quote["market_cap"],
            "sector": quote["sector"],
            "exchange": quote["exchange"],
            "high": quote["high"],
            "low": quote["low"],
            "open": quote["open"],
            "previous_close": quote["previous_close"],
            "data_source": "Fallback" if quote.get("is_fallback") else "Finnhub",
        }

        return {
            "quote": quote,
            "chart": chart,
            "stats": stats,
            "prediction": prediction,
        }

    async def get_stock_news(self, symbols: list[str] | None = None) -> list[dict[str, Any]]:
        target_symbols = symbols or DEFAULT_NEWS_SYMBOLS
        today = datetime.now(UTC).date()
        from_date = today - timedelta(days=7)

        items: list[dict[str, Any]] = []
        seen_urls: set[str] = set()

        news_batches = await asyncio.gather(
            *[self._get_company_news(symbol, from_date, today) for symbol in target_symbols]
        )

        for symbol, articles in zip(target_symbols, news_batches):
            for article in articles:
                article_url = article.get("url") or f"{symbol}-{article.get('id')}"
                if article_url in seen_urls:
                    continue
                seen_urls.add(article_url)

                text = f"{article.get('headline', '')} {article.get('summary', '')}"
                items.append(
                    {
                        "id": article.get("id") or len(items) + 1,
                        "symbol": symbol,
                        "headline": article.get("headline", ""),
                        "source": article.get("source", "Unknown"),
                        "timestamp": datetime.fromtimestamp(article.get("datetime", 0), UTC).isoformat(),
                        "sentiment": self._infer_news_sentiment(text),
                        "summary": article.get("summary", ""),
                        "url": article.get("url"),
                    }
                )

        items.sort(key=lambda item: item["timestamp"], reverse=True)
        return items[:18]

    async def get_prediction_assets(self) -> list[dict[str, Any]]:
        quotes = await asyncio.gather(
            *[
                self.get_market_quote(
                    symbol=item["symbol"],
                    display_symbol=item["display_symbol"],
                    default_name=item["name"],
                )
                for item in PREDICTION_ASSETS
            ]
        )
        return [{**quote, "prediction": self._build_prediction_from_quote(quote)} for quote in quotes]
