"""One-way import from a frozen v2.5 snapshot to an empty private PostgreSQL schema."""

import argparse
import os
from pathlib import Path

from sqlalchemy import create_engine, func, inspect, select, text

from app.core.config import Settings
from app.db import Base, engine
from app.models import Attachment
from app.services.supabase import object_request


def copy_snapshot(source_url: str, apply: bool = False):
    source = create_engine(Settings._normalize_db_url(source_url), hide_parameters=True)
    if engine.dialect.name != "postgresql":
        raise RuntimeError("Expected PostgreSQL target")
    with source.connect() as src, engine.begin() as dst:
        if dst.scalar(text("select current_schema()")) != "intake":
            raise RuntimeError("Target must be the private intake schema")
        if src.dialect.name == "postgresql":
            src.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"))
        existing = set(inspect(src).get_table_names())
        tables = [
            t for t in Base.metadata.sorted_tables if not t.name.startswith("telegram_") or t.name in existing
        ]
        missing = {t.name for t in tables} - existing
        if missing:
            raise RuntimeError("Incomplete v2.5 snapshot: " + ", ".join(sorted(missing)))
        if set(inspect(dst).get_table_names()) & set(Base.metadata.tables):
            raise RuntimeError("Target must be empty. Existing application tables detected.")
        if apply:
            Base.metadata.create_all(dst)
        counts = {}
        for table in tables:
            n = 0
            for batch in src.execute(select(table)).mappings().partitions(250):
                rows = [dict(row) for row in batch]
                n += len(rows)
                if table.name == Attachment.__tablename__:
                    for row in rows:
                        name = row["stored_name"]
                        if (
                            name.startswith("sb:")
                            or Path(name).name != name
                            or not os.getenv("SOURCE_UPLOADS")
                        ):
                            raise RuntimeError("Requires local v2.5 uploads in SOURCE_UPLOADS")
                        root = Path(os.environ["SOURCE_UPLOADS"]).resolve()
                        file = (root / name).resolve()
                        if file.parent != root or file.stat().st_size != row["size"]:
                            raise RuntimeError("Invalid attachment snapshot")
                        if apply:
                            content = file.read_bytes()
                            object_request("POST", name, content)
                            if object_request("GET", name) != content:
                                raise RuntimeError("Storage verification failed")
                            row["stored_name"] = "sb:" + name
                if apply:
                    dst.execute(table.insert(), rows)
            if apply:
                if n != dst.scalar(select(func.count()).select_from(table)):
                    raise RuntimeError("Count mismatch")
                if table.autoincrement_column is not None:
                    col = table.autoincrement_column.name
                    seq = dst.scalar(
                        text("select pg_get_serial_sequence(:tab,:col)"), {"tab": table.name, "col": col}
                    )
                    if seq and n:
                        high = dst.scalar(select(func.max(table.c[col])))
                        dst.execute(
                            text("select setval(cast(:seq as regclass),:n,true)"),
                            {"seq": seq, "n": max(high, 1)},
                        )
            counts[table.name] = n
        return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    try:
        print(copy_snapshot(os.environ["SOURCE_DATABASE_URL"], args.apply))
    except Exception as exc:
        print("Import stopped:", type(exc).__name__, "Check the snapshot, schema and private storage.")
        raise SystemExit(1) from None
