from __future__ import annotations
from typing import Any, Iterable

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from .config import Settings


def connect(settings: Settings):
    return psycopg.connect(settings.database_url, row_factory=dict_row)


def one(settings: Settings, query: str, params: Iterable[Any] = ()):
    with connect(settings) as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            return cur.fetchone()


def many(settings: Settings, query: str, params: Iterable[Any] = ()):
    with connect(settings) as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            return cur.fetchall()


def execute(settings: Settings, query: str, params: Iterable[Any] = ()):
    with connect(settings) as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            try:
                return cur.fetchone()
            except psycopg.ProgrammingError:
                return None


def to_json(value: Any) -> Jsonb:
    return Jsonb(value)
