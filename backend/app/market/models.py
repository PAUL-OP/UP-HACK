"""What the marketplace accepts. The tables check the same limits again."""

import re
from datetime import date
from typing import Annotated, Literal, Optional
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator


def _no_phone(text: str) -> str:
    """Public texts must not carry a phone number. "15000 20000" is caught too, and that is fine."""
    if re.search(r"(?:\d[\s.-]?){10}", text):
        raise ValueError("phone number")
    return text


def _text(most: int, least: int = 0):
    return Annotated[str, Field(min_length=least, max_length=most), AfterValidator(_no_phone)]


Name, Long, Short = _text(80, 1), _text(1000), _text(300)
Craft = Literal["knotted", "tufted", "durrie", "other"]
Price = Annotated[int, Field(ge=1, le=10_000_000)]
Days = Annotated[int, Field(ge=1, le=1000)]


class Body(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Account(Body):
    name: Name
    city: Name


class NewAccount(Account):
    role: Literal["customer", "artisan"]


class Shop(Body):
    name: Name
    place: _text(80)
    district: _text(80)
    experience_years: Optional[int] = Field(default=None, ge=0, le=80)
    craft: Craft
    story: Long = ""
    skills: Short = ""
    photo_id: Optional[UUID] = None
    custom: bool = False
    workshop: bool = False
    apprentice: bool = False
    published: bool = False

    @model_validator(mode="after")
    def complete(self):
        if self.published and not (self.place and self.district and self.experience_years is not None):
            raise ValueError("place, district and experience are needed to publish")
        return self


class Product(Body):
    name: Name
    description: Long = ""
    craft: Craft
    material: Literal["wool", "cotton", "silk", "mixed", "other"]
    width_ft: Optional[int] = Field(default=None, ge=1, le=50)
    length_ft: Optional[int] = Field(default=None, ge=1, le=50)
    kind: Literal["ready", "made_to_order", "past_work"]
    price_inr: Optional[Price] = None
    completion_days: Optional[Days] = None
    stock: Optional[int] = Field(default=None, ge=0, le=1000)
    custom: bool = False
    featured: bool = False
    status: Literal["draft", "published", "archived"] = "draft"

    @model_validator(mode="after")
    def fits(self):
        if (self.width_ft is None) != (self.length_ft is None):
            raise ValueError("width and length belong together")
        if self.kind != "past_work" and self.price_inr is None:
            raise ValueError("price is needed")
        if (self.kind == "ready") != (self.stock is not None):
            raise ValueError("stock belongs to ready-made products")
        if self.kind == "made_to_order" and self.completion_days is None:
            raise ValueError("completion days are needed")
        return self


class Workshop(Body):
    kind: Literal["visit", "demo", "course", "apprenticeship"]
    title: Name
    description: Long = ""
    craft: Craft
    place: Name
    starts_on: date
    ends_on: date
    duration: Name
    capacity: int = Field(ge=1, le=500)
    fee_inr: int = Field(default=0, ge=0, le=1_000_000)
    requirements: Short = ""
    status: Literal["draft", "published", "closed"] = "draft"

    @model_validator(mode="after")
    def fits(self):
        if self.ends_on < self.starts_on:
            raise ValueError("the end is before the start")
        return self


class NewOrder(Body):
    """One of: a product, an artisan with a chart or a wish, or an earlier order."""
    client_key: UUID
    artisan_id: Optional[UUID] = None
    product_id: Optional[UUID] = None
    chart_id: Optional[str] = Field(default=None, pattern=r"^[a-f0-9]{32}$")
    reorder_of: Optional[str] = Field(default=None, pattern=r"^[a-f0-9]{32}$")
    quantity: int = Field(default=1, ge=1, le=100)
    note: str = Field(default="", max_length=1000)
    budget_inr: Optional[Price] = None
    deadline_days: Optional[Days] = None


class NewQuote(Body):
    price_inr: Price
    days: Days
    reason: str = Field(default="", max_length=300)
    seen_version: int = Field(ge=0)


class Accept(Body):
    version: int = Field(ge=1)


class End(Body):
    note: str = Field(default="", max_length=300)


Step = Literal["accepted", "materials", "weaving", "finishing", "ready", "completed"]


class Progress(Body):
    seen_status: Step
    status: Step
    note: str = Field(default="", max_length=300)
    photo_id: Optional[UUID] = None


class Message(Body):
    client_key: UUID
    body: str = Field(min_length=1, max_length=1000)
    kind: Literal["text", "change"] = "text"
    price_inr: Optional[Price] = None
    days: Optional[Days] = None


class Review(Body):
    rating: int = Field(ge=1, le=5)
    body: Long = ""


class Booking(Body):
    seats: int = Field(ge=1, le=20)
    note: str = Field(default="", max_length=300)
