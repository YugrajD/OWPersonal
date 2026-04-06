import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile
from sqlmodel import Session

from app.db import get_session
from app.models.schemas import Match, MatchRead, PlayerStat
from app.services.ocr_service import parse_screenshot

router = APIRouter()

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


@router.post("/upload", response_model=MatchRead)
async def upload_screenshot(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
):
    """Upload a post-match screenshot, OCR parse it, and store the match."""
    # Save uploaded file
    ext = Path(file.filename).suffix if file.filename else ".png"
    filename = f"{uuid.uuid4()}{ext}"
    filepath = UPLOAD_DIR / filename

    with open(filepath, "wb") as f:
        shutil.copyfileobj(file.file, f)

    # Parse with OCR
    parsed = parse_screenshot(str(filepath))

    # Create match record
    match_data = parsed["match"]
    match = Match(**match_data, screenshot=str(filepath))
    session.add(match)
    session.commit()
    session.refresh(match)

    # Create player stat records
    for stat_data in parsed["player_stats"]:
        stat = PlayerStat(match_id=match.id, **stat_data)
        session.add(stat)
    session.commit()
    session.refresh(match)

    return match


@router.post("/parse")
async def parse_only(file: UploadFile = File(...)):
    """Parse a screenshot without saving to database. Useful for preview/correction."""
    ext = Path(file.filename).suffix if file.filename else ".png"
    filename = f"tmp_{uuid.uuid4()}{ext}"
    filepath = UPLOAD_DIR / filename

    with open(filepath, "wb") as f:
        shutil.copyfileobj(file.file, f)

    parsed = parse_screenshot(str(filepath))

    # Clean up temp file
    filepath.unlink(missing_ok=True)

    return parsed
