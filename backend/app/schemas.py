"""Request and response models. These must match the API contract in AGENTS.md.

Do not rename or remove fields without telling the whole team.
"""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------- Motif ----------
class MotifResponse(BaseModel):
    design_id: str
    motif_name: str
    motif_url: str
    confidence: float
    source: Literal["live", "saved", "photo"]
    box_2d: Optional[list[int]] = None


# ---------- Chart ----------
class ChartRequest(BaseModel):
    design_id: str
    width_ft: float
    length_ft: float
    knots_per_inch: int
    max_colours: int
    background_colour: Optional[str] = None  # "#RRGGBB"; None keeps the motif's own
    border: bool = True


class ColourInfo(BaseModel):
    hex: str
    name: str
    knots: int
    percent: float
    wool_kg: float


class ChartResponse(BaseModel):
    chart_id: str
    preview_url: str
    chart_url: str
    width_ft: float
    length_ft: float
    grid_width: int
    grid_height: int
    total_knots: int
    colours: list[ColourInfo]
    wool_kg_per_sqm: float
    is_estimate: bool


# ---------- Orders ----------
class CustomerInfo(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)
    city: str = Field(min_length=1, max_length=80)


class ArtisanInfo(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=80)
    place: str = Field(min_length=1, max_length=80)
    experience_years: int = Field(ge=0, le=80)


class OrderCreate(BaseModel):
    chart_id: str
    budget_inr: int
    deadline_days: int
    customer: Optional[CustomerInfo] = None


class Quote(BaseModel):
    price_inr: int
    days: int
    artisan: Optional[ArtisanInfo] = None


class Order(BaseModel):
    id: str
    chart_id: str
    chart: Optional[ChartResponse] = None
    budget_inr: int
    deadline_days: int
    customer: Optional[CustomerInfo] = None
    status: Literal["requested", "quoted", "accepted"]
    quote: Optional[Quote] = None
    created_at: datetime


# ---------- Voice ----------
class SpeakRequest(BaseModel):
    text: str
    language: Literal["hi", "en"]


class VoiceQuoteResponse(BaseModel):
    transcript: str
    price_inr: Optional[int] = None
    days: Optional[int] = None
