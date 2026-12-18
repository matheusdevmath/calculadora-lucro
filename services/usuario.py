from werkzeug.security import generate_password_hash, check_password_hash
from database import get_db_cursor
from services.auditoria import registrar_auditoria


def autenticar_usuario(email, senha):
    email_limpo = (email or "").strip().lower()
    if not email_limpo or not senha:
        return None

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT id, nome, email, senha_hash, perfil, ativo
            FROM usuarios
            WHERE LOWER(email) = %s
            """,
            (email_limpo,),
        )
        usuario = cur.fetchone()

        if not usuario or not usuario["ativo"]:
            return None

        if not check_password_hash(usuario["senha_hash"], senha):
            return None

        registrar_auditoria(
            cur=cur,
            usuario_id=usuario["id"],
            acao="LOGIN",
            entidade="usuarios",
            registro_id=usuario["id"],
            descricao=f"Login realizado por {usuario['email']}.",
        )

        return {
            "id": usuario["id"],
            "nome": usuario["nome"],
            "email": usuario["email"],
            "perfil": usuario["perfil"],
            "ativo": usuario["ativo"],
        }


def buscar_usuario_ativo_por_id(usuario_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT id, nome, email, perfil, ativo
            FROM usuarios
            WHERE id = %s AND ativo = TRUE
            """,
            (usuario_id,),
        )
        return cur.fetchone()


def verificar_senha_admin(usuario_id, senha):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT senha_hash, perfil, ativo
            FROM usuarios
            WHERE id = %s
            """,
            (usuario_id,),
        )
        usuario = cur.fetchone()
        if not usuario or not usuario["ativo"] or usuario["perfil"] != "administrador":
            return False
        return check_password_hash(usuario["senha_hash"], senha)


def listar_usuarios():
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT u.id, u.nome, u.email, u.perfil, u.ativo, u.criado_em,
                   c.nome AS criado_por_nome
            FROM usuarios u
            LEFT JOIN usuarios c ON c.id = u.criado_por
            ORDER BY u.ativo DESC, u.nome ASC
            """
        )
        return cur.fetchall()


def criar_usuario(nome, email, senha, perfil, criado_por_id=None, origem="backend"):
    nome_limpo = (nome or "").strip()
    email_limpo = (email or "").strip().lower()

    if not nome_limpo or not email_limpo or not senha:
        raise ValueError("Nome, e-mail e senha são obrigatórios.")
    if len(senha) < 6:
        raise ValueError("A senha deve ter pelo menos 6 caracteres.")
    if perfil not in ("administrador", "operador"):
        raise ValueError("Perfil inválido. Escolha 'administrador' ou 'operador'.")

    senha_hash = generate_password_hash(senha)

    with get_db_cursor(commit=True) as cur:
        cur.execute("SELECT id FROM usuarios WHERE LOWER(email) = %s", (email_limpo,))
        if cur.fetchone():
            raise ValueError("Já existe um usuário cadastrado com este e-mail.")

        cur.execute(
            """
            INSERT INTO usuarios (nome, email, senha_hash, perfil, ativo, criado_por)
            VALUES (%s, %s, %s, %s, TRUE, %s)
            RETURNING id, nome, email, perfil, ativo, criado_em
            """,
            (nome_limpo, email_limpo, senha_hash, perfil, criado_por_id),
        )
        novo_usuario = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=criado_por_id,
            acao="CRIAR_USUARIO",
            entidade="usuarios",
            registro_id=novo_usuario["id"],
            origem=origem,
            descricao=f"Usuário '{novo_usuario['nome']}' ({novo_usuario['perfil']}) criado.",
            dados_novos={
                "nome": novo_usuario["nome"],
                "email": novo_usuario["email"],
                "perfil": novo_usuario["perfil"],
                "ativo": novo_usuario["ativo"],
            },
        )
        return novo_usuario


def alterar_status_ou_perfil_usuario(usuario_alvo_id, novo_perfil, novo_ativo, admin_id):
    if novo_perfil not in ("administrador", "operador"):
        raise ValueError("Perfil inválido.")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, nome, email, perfil, ativo FROM usuarios WHERE id = %s FOR UPDATE",
            (usuario_alvo_id,),
        )
        atual = cur.fetchone()
        if not atual:
            raise ValueError("Usuário não encontrado.")

        # A trigger trg_proteger_ultimo_admin também valida no banco
        cur.execute(
            """
            UPDATE usuarios
            SET perfil = %s, ativo = %s
            WHERE id = %s
            RETURNING id, nome, email, perfil, ativo
            """,
            (novo_perfil, bool(novo_ativo), usuario_alvo_id),
        )
        atualizado = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=admin_id,
            acao="ATUALIZAR_USUARIO",
            entidade="usuarios",
            registro_id=usuario_alvo_id,
            descricao=f"Usuário '{atual['nome']}' atualizado.",
            dados_anteriores={"perfil": atual["perfil"], "ativo": atual["ativo"]},
            dados_novos={"perfil": atualizado["perfil"], "ativo": atualizado["ativo"]},
        )
        return atualizado
