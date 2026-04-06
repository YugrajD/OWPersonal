from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.db import get_session
from app.models.schemas import CoachingRequest, CoachingResponse
from app.services.ml_service import get_coaching_response

router = APIRouter()


@router.post("/ask", response_model=CoachingResponse)
async def ask_coach(
    request: CoachingRequest,
    session: Session = Depends(get_session),
):
    result = await get_coaching_response(
        session, request.question, request.num_recent_matches
    )
    return result
