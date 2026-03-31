import os
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

router = APIRouter(tags=["suggestions"])


class Mood(BaseModel):
    tag: str
    text: str | None = None
    intensity: int = Field(ge=1, le=5)


class SuggestionRequest(BaseModel):
    user_id: str
    mood: Mood
    history: list[dict] = Field(default_factory=list)


class SuggestionItem(BaseModel):
    tmdb_id: int
    media_type: str
    score: float
    reasons: list[str]


class SuggestionResponse(BaseModel):
    request_id: str
    model: str
    items: list[SuggestionItem]


def get_model_name() -> str:
    return os.getenv("LLM_MODEL_NAME", "mock-model")


@router.post("/suggest", response_model=SuggestionResponse)
async def suggest(
    payload: SuggestionRequest, model_name: str = Depends(get_model_name)
):
    return SuggestionResponse(
        request_id="dev",
        model=model_name,
        items=[],
    )
