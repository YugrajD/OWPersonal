from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.db import get_session
from app.models.schemas import Match, MatchCreate, MatchRead, PlayerStat

router = APIRouter()


@router.post("/", response_model=MatchRead)
def create_match(data: MatchCreate, session: Session = Depends(get_session)):
    match = Match(
        played_at=data.played_at,
        map=data.map,
        mode=data.mode,
        result=data.result,
        sr_before=data.sr_before,
        sr_after=data.sr_after,
        role=data.role,
        screenshot=data.screenshot,
    )
    session.add(match)
    session.commit()
    session.refresh(match)

    for stat in data.player_stats:
        ps = PlayerStat(match_id=match.id, **stat.model_dump())
        session.add(ps)
    session.commit()
    session.refresh(match)

    return match


@router.get("/", response_model=list[MatchRead])
def list_matches(
    limit: int = 50,
    offset: int = 0,
    role: str | None = None,
    result: str | None = None,
    session: Session = Depends(get_session),
):
    query = select(Match).order_by(Match.played_at.desc())
    if role:
        query = query.where(Match.role == role)
    if result:
        query = query.where(Match.result == result)
    query = query.offset(offset).limit(limit)
    matches = session.exec(query).all()
    return matches


@router.get("/{match_id}", response_model=MatchRead)
def get_match(match_id: int, session: Session = Depends(get_session)):
    match = session.get(Match, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    return match


@router.delete("/{match_id}")
def delete_match(match_id: int, session: Session = Depends(get_session)):
    match = session.get(Match, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    for stat in match.player_stats:
        session.delete(stat)
    session.delete(match)
    session.commit()
    return {"deleted": match_id}
