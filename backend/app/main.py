"""KALASetu backend entry point.

Run from the backend folder:
    uvicorn app.main:app --reload
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.chart.router import router as chart_router
from app.config import settings
from app.market.router import router as market_router
from app.motif.router import router as motif_router
from app.orders.router import router as orders_router
from app.voice.router import router as voice_router

app = FastAPI(title="KALASetu API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


app.include_router(motif_router, prefix="/api")
app.include_router(chart_router, prefix="/api")
app.include_router(orders_router, prefix="/api")
app.include_router(voice_router, prefix="/api")
app.include_router(market_router, prefix="/api/market")
