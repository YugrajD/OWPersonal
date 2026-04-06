from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db import init_db
from app.routers import analysis, coaching, matches, ocr


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Overwatch Match Analytics", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(matches.router, prefix="/matches", tags=["matches"])
app.include_router(ocr.router, prefix="/ocr", tags=["ocr"])
app.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
app.include_router(coaching.router, prefix="/coaching", tags=["coaching"])


@app.get("/health")
def health():
    return {"status": "ok"}
