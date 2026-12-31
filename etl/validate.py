
"""
validate.py – Pydantic v2 data-quality validation.

Every row is validated through the Game model.
Invalid rows are stored in rejected_games with the
original record and the specific rejection reason.

Handles dictionaries, lists, NumPy values and Pandas
missing values safely before Pydantic validation.
"""

from __future__ import annotations

import json
import logging
import math
from datetime import date, datetime
from typing import Any

import pandas as pd

from pydantic import (
    BaseModel,
    Field,
    field_validator,
    model_validator,
)

logger = logging.getLogger(__name__)


# ── Defaults ─────────────────────────────────────────────────────

INT_DEFAULTS = {
    "release_year": 0,
    "release_month": 0,
    "english": 1,
    "is_free": 0,
    "required_age": 0,
    "achievements": 0,
    "is_windows": 0,
    "is_mac": 0,
    "is_linux": 0,
    "has_singleplayer": 0,
    "has_multiplayer": 0,
    "owners_min": 0,
    "owners_max": 0,
    "positive_ratings": 0,
    "negative_ratings": 0,
    "average_playtime": 0,
    "median_playtime": 0,
}

INT_FIELDS = set(INT_DEFAULTS) | {"appid"}

FLOAT_DEFAULTS = {
    "price": 0.0,
    "owners_mid": 0.0,
    "review_score": 0.0,
}

STRING_DEFAULTS = {
    "name": "",
    "developer": "Unknown",
    "publisher": "Unknown",
    "owners": "0-0",
    "popularity_tier": "Low",
    "platforms": "windows",
    "categories": "",
    "genres": "",
    "steamspy_tags": "",
}


# ── Helpers ───────────────────────────────────────────────────────

def is_missing(value: Any) -> bool:
    """Safely check scalar missing values."""

    if value is None:
        return True

    if isinstance(value, (dict, list, tuple, set)):
        return False

    try:
        return bool(pd.isna(value))
    except (TypeError, ValueError):
        return False


def normalize_text(value: Any) -> str:
    """Convert API dictionaries and lists to safe text."""

    if is_missing(value):
        return ""

    if isinstance(value, dict):
        return json.dumps(
            value,
            ensure_ascii=False,
        )

    if isinstance(value, (list, tuple, set)):
        return "; ".join(str(item) for item in value)

    return str(value).strip()


def normalize_integer(value: Any, field: str) -> int:
    """Convert integer-like values without truncating decimals."""

    if is_missing(value):

        if field == "appid":
            raise ValueError("appid is missing")

        return INT_DEFAULTS[field]

    # Reject structured API values instead of silently
    # converting a dictionary/list into a number.

    if isinstance(value, (dict, list, tuple, set)):
        raise ValueError(
            f"{field} must be numeric, received {type(value).__name__}"
        )

    try:
        number = float(value)

    except (TypeError, ValueError, OverflowError):
        raise ValueError(
            f"{field} must be numeric, received {value!r}"
        )

    if not math.isfinite(number):
        raise ValueError(
            f"{field} must be finite, received {value!r}"
        )

    if not number.is_integer():
        raise ValueError(
            f"{field} must be an integer, received {value!r}"
        )

    return int(number)


def normalize_float(value: Any, field: str) -> float:
    """Convert numeric values into finite Python floats."""

    if is_missing(value):
        return FLOAT_DEFAULTS[field]

    if isinstance(value, (dict, list, tuple, set)):
        raise ValueError(
            f"{field} must be numeric, received {type(value).__name__}"
        )

    try:
        number = float(value)

    except (TypeError, ValueError, OverflowError):
        raise ValueError(
            f"{field} must be numeric, received {value!r}"
        )

    if not math.isfinite(number):
        raise ValueError(
            f"{field} must be finite, received {value!r}"
        )

    return number


def normalize_record(raw_dict: dict) -> dict:
    """Normalize Pandas/API values before Pydantic validation."""

    record = raw_dict.copy()

    # Normalize string fields first.

    for field in STRING_DEFAULTS:

        if field in record:

            record[field] = normalize_text(
                record[field]
            )

            if record[field] == "":
                record[field] = STRING_DEFAULTS[field]

    # Normalize integers.

    for field in INT_FIELDS:

        if field in record:

            record[field] = normalize_integer(
                record[field],
                field,
            )

    # Normalize floats.

    for field in FLOAT_DEFAULTS:

        if field in record:

            record[field] = normalize_float(
                record[field],
                field,
            )

    # Normalize dates and timestamps.

    if "release_date" in record:

        value = record["release_date"]

        if is_missing(value):
            record["release_date"] = None

        elif isinstance(value, pd.Timestamp):
            record["release_date"] = value.to_pydatetime()

    # Convert remaining NumPy scalar values.

    for key, value in record.items():

        if isinstance(value, pd.Timestamp):

            record[key] = (
                None if is_missing(value)
                else value.to_pydatetime()
            )

        elif hasattr(value, "item"):

            try:
                record[key] = value.item()

            except (ValueError, AttributeError):
                pass

    return record


# ── Game model ───────────────────────────────────────────────────

class Game(BaseModel):
    """Validated record for a single Steam game."""

    appid: int
    name: str = Field(min_length=1)

    release_date: date | None = None
    release_year: int = 0
    release_month: int = 0
    english: int = 1

    developer: str = "Unknown"
    publisher: str = "Unknown"

    # Pre-launch features

    price: float = Field(ge=0.0, default=0.0)
    is_free: int = 0
    required_age: int = Field(ge=0, default=0)
    achievements: int = Field(ge=0, default=0)

    is_windows: int = 0
    is_mac: int = 0
    is_linux: int = 0

    has_singleplayer: int = 0
    has_multiplayer: int = 0

    # Target

    owners: str = "0-0"

    owners_min: int = Field(ge=0, default=0)
    owners_max: int = Field(ge=0, default=0)
    owners_mid: float = Field(ge=0.0, default=0.0)

    popularity_tier: str = Field(
        pattern="^(Low|Medium|High)$",
        default="Low",
    )

    # Post-launch outcomes

    positive_ratings: int = Field(ge=0, default=0)
    negative_ratings: int = Field(ge=0, default=0)

    review_score: float = Field(
        ge=0.0,
        le=1.0,
        default=0.0,
    )

    average_playtime: int = Field(ge=0, default=0)
    median_playtime: int = Field(ge=0, default=0)

    # Raw text fields

    platforms: str = "windows"
    categories: str = ""
    genres: str = ""
    steamspy_tags: str = ""

    # ── Validators ────────────────────────────────────────────────

    @field_validator("name", mode="before")
    @classmethod
    def name_must_be_non_empty(cls, value: Any) -> str:

        if is_missing(value):
            raise ValueError("name must not be empty")

        value = normalize_text(value).strip()

        if not value or value.lower() == "nan":
            raise ValueError("name must not be empty")

        return value

    @field_validator("release_date", mode="before")
    @classmethod
    def parse_release_date(cls, value: Any) -> date | None:

        if value is None or is_missing(value):
            return None

        if isinstance(value, datetime):
            return value.date()

        if isinstance(value, date):
            return value

        try:
            return pd.to_datetime(
                str(value),
                errors="raise",
            ).date()

        except Exception:
            return None

    @field_validator("owners", mode="before")
    @classmethod
    def validate_owners_range(cls, value: Any) -> str:

        if is_missing(value):
            return "0-0"

        text = normalize_text(value)

        text = (
            text.replace(",", "")
            .replace(" ", "")
        )

        parts = text.split("-")

        if len(parts) != 2:
            parts = text.split("..")

        if len(parts) != 2:
            raise ValueError(
                f"Invalid owners range format: {value!r}"
            )

        try:
            low = int(parts[0])
            high = int(parts[1])

        except ValueError:
            raise ValueError(
                f"Non-integer in owners range: {value!r}"
            )

        if low < 0 or high < 0:
            raise ValueError(
                "Owners values cannot be negative"
            )

        if low > high:
            raise ValueError(
                "Owners minimum cannot exceed maximum"
            )

        return text

    @model_validator(mode="after")
    def check_owners_consistency(self) -> "Game":

        if self.owners_min > self.owners_max:
            raise ValueError(
                f"owners_min ({self.owners_min}) > "
                f"owners_max ({self.owners_max})"
            )

        return self


# ── Rejection record ──────────────────────────────────────────────

class RejectedGame(BaseModel):
    """Record a rejected row and its reason."""

    appid: int | None = None
    raw_record: str
    rejection_reason: str


# ── Batch validation ──────────────────────────────────────────────

def validate_dataframe(
    df: pd.DataFrame,
) -> tuple[list[dict], list[dict]]:
    """Validate rows and separate valid from rejected records."""

    valid: list[dict] = []
    rejected: list[dict] = []

    for idx, row in df.iterrows():

        raw_dict = row.to_dict()

        try:

            normalized = normalize_record(raw_dict)

            game = Game(**normalized)

            valid.append(
                game.model_dump()
            )

        except Exception as exc:

            appid = raw_dict.get("appid")

            try:

                if not is_missing(appid):
                    appid = int(float(appid))

                else:
                    appid = -1

            except (
                TypeError,
                ValueError,
                OverflowError,
            ):

                appid = -1

            reason = str(exc)

            logger.warning(
                "Row %s (appid=%s) rejected: %s",
                idx,
                appid,
                reason,
            )

            rejected.append(
                {
                    "appid": appid,
                    "raw_record": json.dumps(
                        raw_dict,
                        default=str,
                        ensure_ascii=False,
                    ),
                    "rejection_reason": reason,
                }
            )

    logger.info(
        "Validation complete: %d valid, %d rejected",
        len(valid),
        len(rejected),
    )

    return valid, rejected
