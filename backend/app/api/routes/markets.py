from fastapi import APIRouter, Query

from app.schemas.market import StockDetailResponse, StockNewsItem
from app.services.market_service import MarketService

router = APIRouter(prefix="/markets", tags=["markets"])


@router.get("/overview")
async def market_overview():
    return await MarketService().get_dashboard_overview()


@router.get("/stocks")
async def market_stocks(symbols: str | None = Query(default=None)):
    parsed_symbols = [item.strip().upper() for item in symbols.split(",")] if symbols else None
    return await MarketService().get_market_list(parsed_symbols)


@router.get("/stocks/{symbol}", response_model=StockDetailResponse)
async def stock_detail(symbol: str):
    return await MarketService().get_stock_detail(symbol.upper())


@router.get("/news", response_model=list[StockNewsItem])
async def stock_news(symbols: str | None = Query(default=None)):
    parsed_symbols = [item.strip().upper() for item in symbols.split(",")] if symbols else None
    return await MarketService().get_stock_news(parsed_symbols)


@router.get("/predictions/assets")
async def prediction_assets():
    return await MarketService().get_prediction_assets()
