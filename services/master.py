import os
import re
import secrets
from flask import current_app
import psycopg
from psycopg import sql
from database import (
    get_master_cursor,
    TENANT_ADMIN_URL,
    TENANT_DB_TEMPLATE_URL,
)
from services.usuario import criar_usuario

def gerar_codigo_ativacao(observacao=""):
    parte1 = secrets.token_hex(2).upper()
    parte2 = secrets.token_hex(2).upper()
    codigo = f"CALC-{parte1}-{parte2}"
    obs_limpa = (observacao or "").strip()[:180] or None

    with get_master_cursor(commit=True) as cur:
        cur.execute(
            """
            INSERT INTO codigos_ativacao (codigo, observacao, status)
            VALUES (%s, %s, 'disponivel')
            RETURNING id, codigo, observacao, status, criado_em
            """,
            (codigo, obs_limpa),
        )
        return cur.fetchone()

def listar_codigos_e_empresas():
    with get_master_cursor() as cur:
        cur.execute(
            """
            SELECT c.id, c.codigo, c.observacao, c.status, c.usado_por_email,
                   c.criado_em, c.usado_em, e.nome_empresa
            FROM codigos_ativacao c
            LEFT JOIN empresas e ON e.id = c.empresa_id
            ORDER BY (c.status = 'disponivel') DESC, c.criado_em DESC
            """
        )
        codigos = cur.fetchall()

        cur.execute(
            """
            SELECT e.id, e.nome_empresa, e.slug, e.nome_banco, e.ativo, e.criado_em,
                   (SELECT COUNT(*) FROM diretorio_usuarios d WHERE d.empresa_id = e.id AND d.ativo = TRUE) AS total_usuarios
            FROM empresas e
            ORDER BY e.criado_em DESC
            """
        )
        empresas = cur.fetchall()

        return {"codigos": codigos, "empresas": empresas}

def revogar_codigo_ativacao(codigo_id):
    with get_master_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE codigos_ativacao
            SET status = 'revogado'
            WHERE id = %s AND status = 'disponivel'
            RETURNING id, codigo
            """,
            (codigo_id,),
        )
        reg = cur.fetchone()
        if not reg:
            raise ValueError("Código não encontrado ou já utilizado/revogado.")
        return reg

def alternar_status_empresa(empresa_id, ativo):
    novo_ativo = bool(ativo)
    with get_master_cursor(commit=True) as cur:
        cur.execute(
            """
            UPDATE empresas
            SET ativo = %s
            WHERE id = %s
            RETURNING id, nome_empresa, ativo
            """,
            (novo_ativo, empresa_id),
        )
        emp = cur.fetchone()
        if not emp:
            raise ValueError("Empresa não encontrada.")
        return emp
def _gerar_slug_e_nome_banco(nome_empresa):
    base = re.sub(r"[^a-z0-9]+", "_", nome_empresa.lower()).strip("_")[:24] or "cliente"
    sufixo = secrets.token_hex(3)
    slug = f"{base}_{sufixo}"
    nome_banco = f"calc_tenant_{slug}"[:60]
    return slug, nome_banco

def _provisionar_banco_tenant(nome_banco):
    if not TENANT_ADMIN_URL or not TENANT_DB_TEMPLATE_URL:
        raise RuntimeError("Variáveis TENANT_ADMIN_URL e TENANT_DB_TEMPLATE_URL não configuradas.")

    usuario_dono = TENANT_ADMIN_URL.split("://")[1].split(":")[0]
    # 1. Cria o banco exclusivo (CREATE DATABASE exige autocommit=True)
    with psycopg.connect(TENANT_ADMIN_URL, autocommit=True) as conn_admin:
        with conn_admin.cursor() as cur:
            cur.execute(sql.SQL("CREATE DATABASE {} owner {}").format(sql.Identifier(nome_banco), sql.Identifier(usuario_dono)))

    # 2. Aplica o schema.sql consolidado no novo banco
    caminho_schema = os.path.join(current_app.root_path, "schema.sql")
    with open(caminho_schema, "r", encoding="utf-8") as f:
        sql_schema = f.read()

    # Preserva parâmetros da URL (ex: ?sslmode=require) ao trocar o nome do banco
    base_url, sep, query = TENANT_ADMIN_URL.partition("?")
    tenant_admin_db_url = base_url.rsplit("/", 1)[0] + f"/{nome_banco}" + (sep + query if sep else "")

    with psycopg.connect(tenant_admin_db_url, autocommit=True) as conn_tenant:
        with conn_tenant.cursor() as cur:
            cur.execute(sql_schema)
            # Aplica permissões restritas caso a role calc_app exista no servidor
            cur.execute("SELECT 1 FROM pg_roles WHERE rolname = 'calc_app'")
            if cur.fetchone():
                cur.execute(
                    """
                    GRANT USAGE ON SCHEMA public TO calc_app;
                    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO calc_app;
                    GRANT DELETE ON TABLE itens_vendidos TO calc_app;
                    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE auditoria FROM calc_app;
                    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO calc_app;
                    """
                )

    return TENANT_DB_TEMPLATE_URL.format(db_name=nome_banco)

def registrar_empresa_com_codigo(codigo_str, nome_empresa, nome_admin, email_admin, senha_admin):
    codigo_limpo = (codigo_str or "").strip().upper()
    empresa_limpa = (nome_empresa or "").strip()
    nome_limpo = (nome_admin or "").strip()
    email_limpo = (email_admin or "").strip().lower()

    if not codigo_limpo or not empresa_limpa or not nome_limpo or not email_limpo or not senha_admin:
        raise ValueError("Todos os campos são obrigatórios.")
    if len(senha_admin) < 6:
        raise ValueError("A senha deve ter pelo menos 6 caracteres.")

    with get_master_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, status FROM codigos_ativacao WHERE UPPER(codigo) = %s FOR UPDATE",
            (codigo_limpo,),
        )
        cod = cur.fetchone()
        if not cod:
            raise ValueError("Código de ativação inválido.")
        if cod["status"] != "disponivel":
            raise ValueError("Este código de ativação já foi utilizado ou revogado.")

        cur.execute("SELECT id FROM diretorio_usuarios WHERE LOWER(email) = %s", (email_limpo,))
        if cur.fetchone():
            raise ValueError("Este e-mail já está vinculado a uma empresa cadastrada.")

        slug, nome_banco = _gerar_slug_e_nome_banco(empresa_limpa)
        tenant_db_url = _provisionar_banco_tenant(nome_banco)

        cur.execute(
            """
            INSERT INTO empresas (nome_empresa, slug, nome_banco, database_url, ativo)
            VALUES (%s, %s, %s, %s, TRUE)
            RETURNING id, nome_empresa, slug, database_url
            """,
            (empresa_limpa, slug, nome_banco, tenant_db_url),
        )
        empresa = cur.fetchone()

        cur.execute(
            """
            UPDATE codigos_ativacao
            SET status = 'usado', empresa_id = %s, usado_por_email = %s, usado_em = NOW()
            WHERE id = %s
            """,
            (empresa["id"], email_limpo, cod["id"]),
        )

    admin = criar_usuario(
        nome=nome_limpo,
        email=email_limpo,
        senha=senha_admin,
        perfil="administrador",
        criado_por_id=None,
        origem="ativacao_empresa",
        custom_db_url=tenant_db_url,
        empresa_id=empresa["id"],
    )

    return {"empresa": empresa, "usuario": admin}
