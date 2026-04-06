from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.db import get_session
from app.services.analysis_service import (
    get_comp_stats,
    get_hero_stats,
    get_map_stats,
    get_trends,
    get_winrate,
)

router = APIRouter()


@router.get("/winrate")
def winrate(
    hero: str | None = None,
    role: str | None = None,
    session: Session = Depends(get_session),
):
    return get_winrate(session, hero=hero, role=role)


@router.get("/hero-stats")
def hero_stats(session: Session = Depends(get_session)):
    return get_hero_stats(session)


@router.get("/comps")
def comps(session: Session = Depends(get_session)):
    return get_comp_stats(session)


@router.get("/trends")
def trends(limit: int = 50, session: Session = Depends(get_session)):
    return get_trends(session, limit=limit)


@router.get("/maps")
def maps(session: Session = Depends(get_session)):
    return get_map_stats(session)
