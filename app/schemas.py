from datetime import date
from pydantic import BaseModel, Field


class Token(BaseModel):
    access_token: str
    token_type: str


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=6)
    permissions: list[str] = ["view"]


class UserOut(BaseModel):
    id: int
    username: str
    permissions: list[str]


class ReservationBase(BaseModel):
    name: str
    date: date
    party_size: int = Field(gt=0)
    time: str | None = None
    contact: str | None = None
    observations: str | None = None


class ReservationCreate(ReservationBase):
    pass


class ReservationUpdate(ReservationBase):
    pass


class ReservationOut(ReservationBase):
    id: int
    restaurant: str
    created_by: str

