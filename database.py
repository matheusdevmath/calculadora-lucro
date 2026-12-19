import os
from contextlib import contextmanager
from flask import session, has_request_context
import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv

load_dotenv()

MASTER_DATABASE_URL = os.getenv("MASTER_DATABASE_URL") or os.getenv("DATABASE_URL")
TENANT_ADMIN_URL = os.getenv("TENANT_ADMIN_URL")
TENANT_DB_TEMPLATE_URL = os.getenv("TENANT_DB_TEMPLATE_URL")

def get_master_connection():
    if not MASTER_DATABASE_URL:
        raise RuntimeError("MASTER_DATABASE_URL não configurada no .env.")
    return psycopg.connect(MASTER_DATABASE_URL, row_factory=dict_row)

@contextmanager
def get_master_cursor(commit=False):
    conn = get_master_connection()
    try:
        with conn.cursor() as cur:
            yield cur
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def get_connection(custom_db_url=None):
    db_url = custom_db_url
    if not db_url and has_request_context():
        db_url = session.get("tenant_db_url")
    if not db_url:
        db_url = os.getenv("DATABASE_URL")
    if not db_url:
        raise RuntimeError("Nenhuma conexão de banco de dados ativa para esta sessão.")
    return psycopg.connect(db_url, row_factory=dict_row)

@contextmanager
def get_db_cursor(commit=False, custom_db_url=None):
    conn = get_connection(custom_db_url=custom_db_url)
    try:
        with conn.cursor() as cur:
            yield cur
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
