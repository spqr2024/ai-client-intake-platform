from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def _make_engine():
    url = get_settings().resolved_database_url
    kwargs: dict = {"pool_pre_ping": True}
    if url.startswith("postgresql"):
        kwargs.update(pool_size=3, max_overflow=2, connect_args={"prepare_threshold": None})
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    engine = create_engine(url, **kwargs)
    if url.startswith("postgresql") and (
        get_settings().private_schema
        or (make_url(url).host or "").endswith((".supabase.co", ".supabase.com"))
    ):
        if make_url(url).port == 6543:
            raise RuntimeError("Use the Supabase session pooler on 5432 for schema isolation.")

        @event.listens_for(engine, "connect", insert=True)
        def private_search_path(conn, _record):
            previous = conn.autocommit
            conn.autocommit = True
            try:
                with conn.cursor() as cursor:
                    cursor.execute("SET search_path TO intake")
                    cursor.execute("SELECT current_schema()")
                    if cursor.fetchone()[0] != "intake":
                        raise RuntimeError("Create and grant the private intake schema before startup")
            finally:
                conn.autocommit = previous

    return engine


engine = _make_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
