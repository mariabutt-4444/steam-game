
"""
run_pipeline.py -- CLI entry-point for the ETL pipeline.

Usage:
    python -m etl.run_pipeline --source csv
    python -m etl.run_pipeline --source api

Pipeline:
    Extract -> Transform -> Validate -> Export CSV -> Load SQLite
"""

from __future__ import annotations

import argparse
import logging
import sys
import time
from pathlib import Path

import pandas as pd

from etl.extract import extract
from etl.transform import transform
from etl.validate import validate_dataframe
from etl.load import load_games, load_rejected, init_db


# Project root directory
PROJECT_ROOT = Path(__file__).resolve().parent.parent

# CSV output directory
OUTPUT_DIR = PROJECT_ROOT / "data" / "processed"


def _configure_logging(verbose: bool = False) -> None:
    level = logging.DEBUG if verbose else logging.INFO

    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
        datefmt="%H:%M:%S",
        handlers=[logging.StreamHandler(sys.stdout)],
    )


def run(source: str = "csv", verbose: bool = False) -> dict:
    """Execute the full ETL pipeline."""

    _configure_logging(verbose)

    logger = logging.getLogger("etl.pipeline")

    logger.info("===================================================")
    logger.info(" Steam Game Popularity Predictor -- ETL Pipeline")
    logger.info(" Requested Source: %s", source.upper())
    logger.info("===================================================")

    t0 = time.time()

    metrics: dict[str, int] = {}

    # Stage 1: Extract
    logger.info("[STAGE 1] Extract")

    df_raw = extract(source=source)

    metrics["extracted"] = len(df_raw)

    logger.info(" -> Extracted: %d rows", metrics["extracted"])

    # Stage 2: Transform
    logger.info("[STAGE 2] Transform")

    df_clean = transform(df_raw)

    metrics["transformed"] = len(df_clean)

    logger.info(" -> Transformed: %d rows", metrics["transformed"])

    # Stage 3: Validate
    logger.info("[STAGE 3] Validate (Pydantic v2)")

    valid_records, rejected_records = validate_dataframe(df_clean)

    metrics["valid"] = len(valid_records)
    metrics["rejected"] = len(rejected_records)

    logger.info(
        " -> Valid: %d | Rejected: %d",
        metrics["valid"],
        metrics["rejected"],
    )

    # Stage 4: Export validated data to CSV
    logger.info("[STAGE 4] Export CSV")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    valid_df = pd.DataFrame(valid_records)

    valid_csv = OUTPUT_DIR / "validated_games.csv"

    valid_df.to_csv(valid_csv, index=False, encoding="utf-8")

    logger.info(
        " -> Exported %d valid records to %s",
        len(valid_df),
        valid_csv.relative_to(PROJECT_ROOT),
    )

    metrics["csv_exported"] = len(valid_df)

    # Export rejected records for audit
    if rejected_records:
        rejected_df = pd.DataFrame(rejected_records)

        rejected_csv = OUTPUT_DIR / "rejected_games.csv"

        rejected_df.to_csv(
            rejected_csv,
            index=False,
            encoding="utf-8",
        )

        logger.info(
            " -> Exported %d rejected records to %s",
            len(rejected_df),
            rejected_csv.relative_to(PROJECT_ROOT),
        )

    # Stage 5: Load into SQLite
    logger.info("[STAGE 5] Load (SQLite)")

    init_db()

    loaded = load_games(valid_records)

    rejected_loaded = load_rejected(rejected_records)

    metrics["loaded"] = loaded
    metrics["rejected_loaded"] = rejected_loaded

    logger.info(
        " -> Loaded: %d games | %d rejected rows",
        loaded,
        rejected_loaded,
    )

    # Summary
    elapsed = time.time() - t0

    logger.info("===================================================")
    logger.info(" Pipeline complete in %.1f seconds", elapsed)
    logger.info(" Extracted:   %d", metrics["extracted"])
    logger.info(" Transformed: %d", metrics["transformed"])
    logger.info(" Valid:       %d", metrics["valid"])
    logger.info(" Rejected:    %d", metrics["rejected"])
    logger.info(" CSV Export:  %d", metrics["csv_exported"])
    logger.info(" Loaded:      %d", metrics["loaded"])
    logger.info("===================================================")

    return metrics


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Steam Game Popularity Predictor -- ETL Pipeline",
    )

    parser.add_argument(
        "--source",
        choices=["api", "csv"],
        default="csv",
        help="Data source: API or local CSV",
    )

    parser.add_argument(
        "--verbose",
        "-v",
        action="store_true",
        help="Enable DEBUG-level logging",
    )

    args = parser.parse_args()

    run(source=args.source, verbose=args.verbose)


if __name__ == "__main__":
    main()
