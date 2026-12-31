
"""
extract.py – Data extraction layer.

Data sources:
    1. SteamSpy bulk + detail API
    2. Steam Store API
    3. CSV fallback reader

Features:
    - Persistent API response cache
    - Exponential backoff for temporary failures
    - JSON response validation
    - Clear API error logging
    - Preserves successfully retrieved bulk data if a later page fails
    - CSV fallback when API data is unavailable
"""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from typing import Any

import pandas as pd
import requests

from etl.config import (
    API_CACHE_DIR,
    BACKOFF_FACTOR,
    CSV_PATH,
    MAX_RETRIES,
    MAX_SAMPLE_SIZE,
    STEAMSPY_BASE_URL,
    STEAMSPY_BULK_DELAY,
    STEAMSPY_DETAIL_DELAY,
    STORE_API_DELAY,
    STORE_BASE_URL,
    TARGET_SAMPLE_SIZE,
)

logger = logging.getLogger(__name__)

# Reuse connections instead of creating a new one for every request.
SESSION = requests.Session()

SESSION.headers.update({
    "Accept": "application/json",
    "User-Agent": "SteamGamePopularityPredictor/1.0",
})


# ── Cache helpers ──────────────────────────────────────────────────────────


def _cache_path(source: str, key: str) -> Path:
    """Return a deterministic path for a cached API response."""

    safe_key = str(key).replace("/", "_").replace("\\", "_")

    return API_CACHE_DIR / f"{source}_{safe_key}.json"


def _read_cache(source: str, key: str) -> dict | None:
    """Read cached JSON data. Return None if unavailable or invalid."""

    path = _cache_path(source, key)

    if not path.exists():
        return None

    try:
        data = json.loads(path.read_text(encoding="utf-8"))

        if isinstance(data, dict):
            return data

        logger.warning("Invalid cache format in %s", path)

    except (json.JSONDecodeError, OSError) as exc:
        logger.warning("Could not read cache %s: %s", path, exc)

    return None


def _write_cache(source: str, key: str, data: dict) -> None:
    """Save API response to disk."""

    path = _cache_path(source, key)

    try:
        path.parent.mkdir(parents=True, exist_ok=True)

        path.write_text(
            json.dumps(data, ensure_ascii=False),
            encoding="utf-8",
        )

    except OSError as exc:
        logger.warning(
            "Cache write failed for %s/%s: %s",
            source,
            key,
            exc,
        )


# ── API request helper ────────────────────────────────────────────────────


def _request_with_retry(
    url: str,
    params: dict[str, Any] | None = None,
    max_retries: int = MAX_RETRIES,
    backoff: float = BACKOFF_FACTOR,
    timeout: int = 30,
) -> dict | None:
    """
    GET an API endpoint with retry handling.

    Returns:
        Parsed JSON dictionary, or None if request fails.

    Handles:
        - HTTP errors
        - Connection errors
        - Invalid JSON
        - Empty responses
        - SteamSpy connection-limit messages
    """

    for attempt in range(1, max_retries + 1):

        try:
            resp = SESSION.get(
                url,
                params=params,
                timeout=timeout,
            )

            logger.debug(
                "API response: URL=%s Status=%s",
                resp.url,
                resp.status_code,
            )

            resp.raise_for_status()

            # Check if response contains the SteamSpy
            # connection-limit error.
            response_text = resp.text.strip()

            if "too many connections" in response_text.lower():
                logger.error(
                    "API connection limit reached: %s | Response: %s",
                    resp.url,
                    response_text[:200],
                )

                # This is not a JSON parsing problem.
                # Repeated immediate retries won't help.
                return None

            # Detect an empty response.
            if not response_text:
                logger.warning(
                    "Empty API response from %s",
                    resp.url,
                )

                if attempt < max_retries:
                    wait = backoff ** attempt

                    logger.warning(
                        "Retrying in %.1f seconds",
                        wait,
                    )

                    time.sleep(wait)

                continue

            # Try parsing JSON even if Content-Type is not JSON.
            # Some APIs incorrectly label JSON responses.
            try:
                data = resp.json()

            except ValueError as exc:
                content_type = resp.headers.get(
                    "Content-Type",
                    "unknown",
                )

                logger.error(
                    "Invalid JSON from %s | Status=%s "
                    "| Content-Type=%s | Body=%s | Error=%s",
                    resp.url,
                    resp.status_code,
                    content_type,
                    response_text[:200],
                    exc,
                )

                # SteamSpy may return a temporary HTML/text
                # error page. Retry other invalid responses
                # cautiously, but stop for connection-limit
                # errors already detected above.
                if attempt < max_retries:
                    wait = backoff ** attempt

                    logger.warning(
                        "Invalid JSON. Retrying in %.1f seconds",
                        wait,
                    )

                    time.sleep(wait)

                continue

            # Validate expected JSON structure.
            if not isinstance(data, dict):
                logger.error(
                    "Unexpected API response type from %s: %s",
                    resp.url,
                    type(data).__name__,
                )

                return None

            return data

        except requests.RequestException as exc:

            if attempt < max_retries:
                wait = backoff ** attempt

                logger.warning(
                    "Request %s attempt %d/%d failed (%s) "
                    "– retrying in %.1f seconds",
                    url,
                    attempt,
                    max_retries,
                    exc,
                    wait,
                )

                time.sleep(wait)

            else:
                logger.error(
                    "All %d retries exhausted for %s: %s",
                    max_retries,
                    url,
                    exc,
                )

    logger.error(
        "API request failed after %d attempts: %s",
        max_retries,
        url,
    )

    return None


# ── SteamSpy bulk API ────────────────────────────────────────────────────


def _fetch_steamspy_bulk(pages: int = 5) -> dict[int, dict]:
    """
    Fetch SteamSpy bulk listings.

    Endpoint:
        request=all&page=N

    Uses cache when available.

    If a later page fails, successfully retrieved records
    from previous pages are preserved.
    """

    all_games: dict[int, dict] = {}

    for page in range(pages):

        cache_key = f"bulk_page_{page}"

        cached = _read_cache(
            "steamspy",
            cache_key,
        )

        if cached is not None:

            logger.info(
                "SteamSpy bulk page %d: loaded from cache (%d items)",
                page,
                len(cached),
            )

            for appid_str, record in cached.items():

                try:
                    all_games[int(appid_str)] = record

                except (ValueError, TypeError):
                    logger.warning(
                        "Invalid app ID in cache: %s",
                        appid_str,
                    )

            continue

        logger.info(
            "SteamSpy bulk page %d: fetching from API",
            page,
        )

        data = _request_with_retry(
            STEAMSPY_BASE_URL,
            params={
                "request": "all",
                "page": str(page),
            },
        )

        if data is None:

            logger.error(
                "SteamSpy bulk page %d failed. "
                "Keeping records from earlier pages.",
                page,
            )

            break

        # Cache only valid responses.
        _write_cache(
            "steamspy",
            cache_key,
            data,
        )

        for appid_str, record in data.items():

            try:
                all_games[int(appid_str)] = record

            except (ValueError, TypeError):
                logger.warning(
                    "Invalid app ID returned by SteamSpy: %s",
                    appid_str,
                )

        logger.info(
            "SteamSpy bulk page %d: received %d items "
            "(total %d)",
            page,
            len(data),
            len(all_games),
        )

        time.sleep(STEAMSPY_BULK_DELAY)

    logger.info(
        "SteamSpy bulk extraction finished: %d records",
        len(all_games),
    )

    return all_games


# ── SteamSpy detail API ──────────────────────────────────────────────────


def _fetch_steamspy_details(
    appids: list[int],
) -> dict[int, dict]:
    """Fetch individual SteamSpy game details."""

    details: dict[int, dict] = {}

    for i, appid in enumerate(appids):

        cache_key = f"detail_{appid}"

        cached = _read_cache(
            "steamspy",
            cache_key,
        )

        if cached is not None:

            details[appid] = cached

            continue

        data = _request_with_retry(
            STEAMSPY_BASE_URL,
            params={
                "request": "appdetails",
                "appid": str(appid),
            },
        )

        if data:

            _write_cache(
                "steamspy",
                cache_key,
                data,
            )

            details[appid] = data

        if (i + 1) % 100 == 0:

            logger.info(
                "SteamSpy details: %d / %d fetched",
                i + 1,
                len(appids),
            )

        time.sleep(STEAMSPY_DETAIL_DELAY)

    logger.info(
        "SteamSpy details completed: %d records",
        len(details),
    )

    return details


# ── Steam Store API ──────────────────────────────────────────────────────


def _fetch_store_details(
    appids: list[int],
) -> dict[int, dict]:
    """Fetch individual Steam Store game details."""

    details: dict[int, dict] = {}

    for i, appid in enumerate(appids):

        cache_key = f"store_{appid}"

        cached = _read_cache(
            "store",
            cache_key,
        )

        if cached is not None:

            details[appid] = cached

            continue

        data = _request_with_retry(
            STORE_BASE_URL,
            params={
                "appids": str(appid),
            },
        )

        if data and str(appid) in data:

            entry = data[str(appid)]

            if entry.get("success"):

                store_data = entry.get("data", {})

                if isinstance(store_data, dict):

                    _write_cache(
                        "store",
                        cache_key,
                        store_data,
                    )

                    details[appid] = store_data

        if (i + 1) % 50 == 0:

            logger.info(
                "Store API details: %d / %d fetched",
                i + 1,
                len(appids),
            )

        time.sleep(STORE_API_DELAY)

    logger.info(
        "Steam Store details completed: %d records",
        len(details),
    )

    return details


# ── CSV fallback ─────────────────────────────────────────────────────────


def extract_csv(
    csv_path: Path | None = None,
) -> pd.DataFrame:
    """Read the local Steam CSV dataset."""

    path = csv_path or CSV_PATH

    logger.info(
        "Reading CSV fallback from %s",
        path,
    )

    df = pd.read_csv(
        path,
        encoding="utf-8",
    )

    logger.info(
        "CSV loaded: %d rows, %d columns",
        len(df),
        len(df.columns),
    )

    return df


# ── Main API extraction ──────────────────────────────────────────────────


def extract_api() -> pd.DataFrame:
    """
    Run full API extraction.

    1. Fetch SteamSpy bulk records.
    2. Select game IDs.
    3. Fetch SteamSpy details.
    4. Fetch Steam Store details.
    5. Merge all sources.

    Falls back to CSV if no bulk data is available.
    """

    bulk = _fetch_steamspy_bulk(
        pages=5,
    )

    if not bulk:

        logger.warning(
            "SteamSpy bulk returned zero records. "
            "Falling back to CSV.",
        )

        return extract_csv()

    # Select app IDs.
    appids = list(bulk.keys())[:MAX_SAMPLE_SIZE]

    if len(appids) > TARGET_SAMPLE_SIZE:

        appids = appids[:TARGET_SAMPLE_SIZE]

    logger.info(
        "Selected %d appids for detail fetch",
        len(appids),
    )

    # Fetch additional details.
    spy_details = _fetch_steamspy_details(
        appids,
    )

    store_details = _fetch_store_details(
        appids,
    )

    # Merge all source records.
    rows: list[dict] = []

    for appid in appids:

        spy_bulk = bulk.get(
            appid,
            {},
        )

        spy_det = spy_details.get(
            appid,
            {},
        )

        store = store_details.get(
            appid,
            {},
        )

        # Prefer detailed SteamSpy data.
        merged = {
            **spy_bulk,
            **spy_det,
        }

        price_overview = store.get(
            "price_overview",
            {},
        )

        platforms_store = store.get(
            "platforms",
            {},
        )

        genres_store = store.get(
            "genres",
            [],
        )

        categories_store = store.get(
            "categories",
            [],
        )

        # Platforms.
        platforms_parts: list[str] = []

        if platforms_store.get("windows"):
            platforms_parts.append("windows")

        if platforms_store.get("mac"):
            platforms_parts.append("mac")

        if platforms_store.get("linux"):
            platforms_parts.append("linux")

        # Genres.
        genre_names = (
            [
                g.get("description", "")
                for g in genres_store
            ]
            if isinstance(genres_store, list)
            else []
        )

        # Categories.
        cat_names = (
            [
                c.get("description", "")
                for c in categories_store
            ]
            if isinstance(categories_store, list)
            else []
        )

        # Final merged row.
        row = {
            "appid": appid,

            "name": merged.get(
                "name",
                store.get("name", ""),
            ),

            "release_date": store.get(
                "release_date",
                {},
            ).get("date", ""),

            "english": 1,

            "developer": (
                ";".join(store.get("developers", []))
                if isinstance(store.get("developers"), list)
                else merged.get("developer", "")
            ),

            "publisher": (
                ";".join(store.get("publishers", []))
                if isinstance(store.get("publishers"), list)
                else merged.get("publisher", "")
            ),

            "platforms": (
                ";".join(platforms_parts)
                if platforms_parts
                else merged.get("platforms", "windows")
            ),

            "required_age": store.get(
                "required_age",
                0,
            ),

            "categories": ";".join(cat_names),

            "genres": (
                ";".join(genre_names)
                if genre_names
                else merged.get("genre", "")
            ),

            "steamspy_tags": merged.get(
                "tags",
                "",
            ),

            "achievements": (
                store.get("achievements", {}).get("total", 0)
                if isinstance(store.get("achievements"), dict)
                else merged.get("achievements", 0)
            ),

            "positive_ratings": merged.get(
                "positive",
                0,
            ),

            "negative_ratings": merged.get(
                "negative",
                0,
            ),

            "average_playtime": merged.get(
                "average_forever",
                0,
            ),

            "median_playtime": merged.get(
                "median_forever",
                0,
            ),

            "owners": merged.get(
                "owners",
                "0-0",
            ),

            "price": (
                price_overview.get("initial", 0) / 100.0
                if price_overview
                else merged.get("price", 0)
            ),
        }

        rows.append(row)

    df = pd.DataFrame(rows)

    logger.info(
        "API extraction complete: %d rows",
        len(df),
    )

    return df


# ── Public entry point ───────────────────────────────────────────────────


def extract(
    source: str = "csv",
) -> pd.DataFrame:
    """
    Main extraction dispatcher.

    source='api':
        SteamSpy + Steam Store APIs with CSV fallback.

    source='csv':
        Read local CSV directly.
    """

    if source == "api":

        try:

            return extract_api()

        except Exception:

            logger.exception(
                "API extraction failed – falling back to CSV",
            )

            return extract_csv()

    return extract_csv()
