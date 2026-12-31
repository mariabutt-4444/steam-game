
"""
transform.py – Pandas-based data transformation.

Responsibilities:
  • Normalize API values, including dictionaries and lists
  • Parse owners range string → owners_min, owners_max, owners_mid
  • Derive popularity_tier
  • Parse dates → release_year, release_month
  • Split semicolon-separated fields into binary flags
  • Compute review_score with division-by-zero guard
  • Handle missing values and remove duplicate appids
"""

from __future__ import annotations

import json
import logging
from typing import Any

import numpy as np
import pandas as pd

from etl.config import POST_LAUNCH_FIELDS, TIER_LOW_MAX, TIER_MEDIUM_MAX

logger = logging.getLogger(__name__)


# ── Safe value normalization ──────────────────────────────────────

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
    """Convert API text, dictionaries and lists into safe strings."""

    if is_missing(value):
        return ""

    if isinstance(value, dict):
        return json.dumps(value, ensure_ascii=False)

    if isinstance(value, (list, tuple, set)):
        return "; ".join(str(item) for item in value)

    return str(value).strip()


# ── Owners parsing ────────────────────────────────────────────────

def parse_owners(owners_str: Any) -> tuple[int, int, float]:
    """Parse an owners range into min, max and midpoint."""

    if is_missing(owners_str):
        return 0, 0, 0.0

    text = normalize_text(owners_str)
    text = text.replace(",", "").replace(" ", "")

    parts = text.split("-")

    if len(parts) != 2:
        parts = text.split("..")

    if len(parts) != 2:
        logger.debug("Unparseable owners string: %r", owners_str)
        return 0, 0, 0.0

    try:
        lo = int(parts[0])
        hi = int(parts[1])

        if lo < 0 or hi < 0 or lo > hi:
            return 0, 0, 0.0

        return lo, hi, (lo + hi) / 2.0

    except (ValueError, TypeError):
        return 0, 0, 0.0


# ── Popularity tier ───────────────────────────────────────────────

def assign_tier(owners_max: int) -> str:
    """Map owners_max to a popularity tier."""

    if owners_max <= TIER_LOW_MAX:
        return "Low"

    if owners_max <= TIER_MEDIUM_MAX:
        return "Medium"

    return "High"


# ── Main transform function ───────────────────────────────────────

def transform(df: pd.DataFrame) -> pd.DataFrame:
    """Clean and transform raw extracted game data."""

    logger.info("Transform: starting with %d rows", len(df))

    initial_count = len(df)

    # ── 1. Normalize API object values ────────────────────────────

    # Convert unexpected dictionary/list values to safe text.
    # This prevents string operations from crashing on API objects.

    text_fields = [
        "name",
        "developer",
        "publisher",
        "platforms",
        "categories",
        "genres",
        "steamspy_tags",
        "owners",
    ]

    for field in text_fields:
        if field in df.columns:
            df[field] = df[field].apply(normalize_text)

    # ── 2. Remove duplicate appids ────────────────────────────────

    if "appid" in df.columns:
        df = df.drop_duplicates(
            subset="appid",
            keep="first",
        ).copy()

    dupes_removed = initial_count - len(df)

    if dupes_removed:
        logger.info("Removed %d duplicate appid rows", dupes_removed)

    # ── 3. Parse owners ───────────────────────────────────────────

    if "owners" in df.columns:
        parsed = df["owners"].apply(parse_owners)

        df["owners_min"] = parsed.apply(lambda t: t[0])
        df["owners_max"] = parsed.apply(lambda t: t[1])
        df["owners_mid"] = parsed.apply(lambda t: t[2])

    else:
        df["owners_min"] = 0
        df["owners_max"] = 0
        df["owners_mid"] = 0.0

    # ── 4. Popularity tier ────────────────────────────────────────

    df["popularity_tier"] = df["owners_max"].apply(assign_tier)

    tier_counts = df["popularity_tier"].value_counts()

    tier_pct = (
        df["popularity_tier"]
        .value_counts(normalize=True)
        .mul(100)
        .round(1)
    )

    logger.info(
        "Tier distribution — %s",
        ", ".join(
            f"{t}: {tier_counts[t]} ({tier_pct[t]}%)"
            for t in ["Low", "Medium", "High"]
            if t in tier_counts.index
        ),
    )

    # ── 5. Date parsing ───────────────────────────────────────────

    if "release_date" in df.columns:
        df["release_date"] = pd.to_datetime(
            df["release_date"],
            errors="coerce",
        )
    else:
        df["release_date"] = pd.NaT

    df["release_year"] = (
        df["release_date"]
        .dt.year
        .fillna(0)
        .astype(int)
    )

    df["release_month"] = (
        df["release_date"]
        .dt.month
        .fillna(0)
        .astype(int)
    )

    # ── 6. Numeric conversions ────────────────────────────────────

    numeric_defaults = {
        "price": 0.0,
        "required_age": 0,
        "achievements": 0,
        "positive_ratings": 0,
        "negative_ratings": 0,
        "average_playtime": 0,
        "median_playtime": 0,
        "english": 1,
    }

    for field, default in numeric_defaults.items():

        if field not in df.columns:
            df[field] = default

        df[field] = pd.to_numeric(
            df[field],
            errors="coerce",
        ).fillna(default)

        if field != "price":
            df[field] = df[field].astype(int)

    # ── 7. Missing text values ────────────────────────────────────

    text_defaults = {
        "name": "",
        "developer": "Unknown",
        "publisher": "Unknown",
        "platforms": "windows",
        "categories": "",
        "genres": "",
        "steamspy_tags": "",
    }

    for field, default in text_defaults.items():

        if field not in df.columns:
            df[field] = default

        df[field] = df[field].apply(normalize_text)

        df[field] = df[field].replace("", default)

    # ── 8. Platform flags ─────────────────────────────────────────

    platforms_lower = df["platforms"].str.lower()

    df["is_windows"] = (
        platforms_lower.str.contains("windows", na=False)
        .astype(int)
    )

    df["is_mac"] = (
        platforms_lower.str.contains("mac", na=False)
        .astype(int)
    )

    df["is_linux"] = (
        platforms_lower.str.contains("linux", na=False)
        .astype(int)
    )

    # ── 9. Free game flag ─────────────────────────────────────────

    df["is_free"] = (df["price"] == 0).astype(int)

    # ── 10. Category flags ────────────────────────────────────────

    categories_lower = df["categories"].str.lower()

    df["has_multiplayer"] = (
        categories_lower.str.contains(
            "multi-player",
            na=False,
        ).astype(int)
    )

    df["has_singleplayer"] = (
        categories_lower.str.contains(
            "single-player",
            na=False,
        ).astype(int)
    )

    # ── 11. Review score ──────────────────────────────────────────

    total_ratings = (
        df["positive_ratings"]
        + df["negative_ratings"]
    )

    df["review_score"] = np.where(
        total_ratings > 0,
        df["positive_ratings"] / total_ratings,
        0.0,
    )

    df["review_score"] = df["review_score"].round(4)

    # ── 12. Post-launch metadata ──────────────────────────────────

    logger.info(
        "Post-launch outcome fields (EDA only, excluded from future ML): %s",
        POST_LAUNCH_FIELDS,
    )

    # ── 13. Summary ───────────────────────────────────────────────

    logger.info(
        "Transform complete: %d rows, %d columns",
        len(df),
        len(df.columns),
    )

    return df
