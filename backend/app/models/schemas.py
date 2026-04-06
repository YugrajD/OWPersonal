from datetime import datetime
from typing import Optional

from sqlmodel import Field, Relationship, SQLModel


# --- Database Models ---

class Match(SQLModel, table=True):
    __tablename__ = "matches"

    id: Optional[int] = Field(default=None, primary_key=True)
    played_at: datetime
    map: str
    mode: str  # competitive, qp
    result: str  # win, loss, draw
    sr_before: Optional[int] = None
    sr_after: Optional[int] = None
    role: str  # tank, damage, support
    screenshot: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    player_stats: list["PlayerStat"] = Relationship(back_populates="match")


class PlayerStat(SQLModel, table=True):
    __tablename__ = "player_stats"

    id: Optional[int] = Field(default=None, primary_key=True)
    match_id: int = Field(foreign_key="matches.id")
    hero: str
    eliminations: int = 0
    deaths: int = 0
    damage: int = 0
    healing: int = 0
    assists: int = 0
    time_played: int = 0  # seconds

    match: Optional[Match] = Relationship(back_populates="player_stats")


# --- API Schemas (non-table) ---

class PlayerStatCreate(SQLModel):
    hero: str
    eliminations: int = 0
    deaths: int = 0
    damage: int = 0
    healing: int = 0
    assists: int = 0
    time_played: int = 0


class MatchCreate(SQLModel):
    played_at: datetime
    map: str
    mode: str
    result: str
    sr_before: Optional[int] = None
    sr_after: Optional[int] = None
    role: str
    screenshot: Optional[str] = None
    player_stats: list[PlayerStatCreate] = []


class MatchRead(SQLModel):
    id: int
    played_at: datetime
    map: str
    mode: str
    result: str
    sr_before: Optional[int] = None
    sr_after: Optional[int] = None
    role: str
    screenshot: Optional[str] = None
    created_at: datetime
    player_stats: list[PlayerStatCreate] = []


class CoachingRequest(SQLModel):
    question: str
    num_recent_matches: int = 20


class CoachingResponse(SQLModel):
    answer: str
    context_matches: int
