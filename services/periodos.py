from datetime import date, datetime
from database import get_db_cursor
from services.auditoria import registrar_auditoria


def _parse_data(valor, nome_campo):
    if isinstance(valor, date):
        return valor
    if not valor or not str(valor).strip():
        raise ValueError(f"O campo '{nome_campo}' é obrigatório.")
    try:
        return datetime.strptime(str(valor).strip(), "%Y-%m-%d").date()
    except ValueError:
        raise ValueError(f"Data inválida para '{nome_campo}'. Use o formato AAAA-MM-DD.")


def obter_periodo_aberto():
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT p.id, p.data_inicio, p.data_fim, p.status, p.criado_em,
                   u.nome AS criado_por_nome
            FROM periodos p
            LEFT JOIN usuarios u ON u.id = p.criado_por
            WHERE p.status = 'aberto'
            LIMIT 1
            """
        )
        return cur.fetchone()


def listar_periodos():
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT p.id, p.data_inicio, p.data_fim, p.status,
                   p.criado_em, p.encerrado_em,
                   uc.nome AS criado_por_nome,
                   ue.nome AS encerrado_por_nome
            FROM periodos p
            LEFT JOIN usuarios uc ON uc.id = p.criado_por
            LEFT JOIN usuarios ue ON ue.id = p.encerrado_por
            ORDER BY (p.status = 'aberto') DESC, p.data_inicio DESC, p.id DESC
            """
        )
        return cur.fetchall()


def buscar_periodo_por_id(periodo_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT p.id, p.data_inicio, p.data_fim, p.status,
                   p.criado_em, p.encerrado_em,
                   uc.nome AS criado_por_nome,
                   ue.nome AS encerrado_por_nome
            FROM periodos p
            LEFT JOIN usuarios uc ON uc.id = p.criado_por
            LEFT JOIN usuarios ue ON ue.id = p.encerrado_por
            WHERE p.id = %s
            """,
            (periodo_id,),
        )
        return cur.fetchone()


def iniciar_periodo(data_inicio_str, admin_id):
    data_inicio = _parse_data(data_inicio_str, "data de início")

    with get_db_cursor(commit=True) as cur:
        cur.execute("SELECT id FROM periodos WHERE status = 'aberto' FOR UPDATE")
        if cur.fetchone():
            raise ValueError("Já existe um período aberto. Encerre-o antes de iniciar um novo.")

        cur.execute(
            """
            INSERT INTO periodos (data_inicio, status, criado_por)
            VALUES (%s, 'aberto', %s)
            RETURNING id, data_inicio, data_fim, status, criado_em
            """,
            (data_inicio, admin_id),
        )
        novo = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=admin_id,
            acao="INICIAR_PERIODO",
            entidade="periodos",
            registro_id=novo["id"],
            descricao=f"Novo período de apuração iniciado em {novo['data_inicio']}.",
            dados_novos={"data_inicio": str(novo["data_inicio"]), "status": "aberto"},
        )
        return novo


def encerrar_periodo(periodo_id, data_fim_str, admin_id):
    data_fim = _parse_data(data_fim_str, "data final")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT id, data_inicio, status
            FROM periodos
            WHERE id = %s
            FOR UPDATE
            """,
            (periodo_id,),
        )
        periodo = cur.fetchone()
        if not periodo:
            raise ValueError("Período não encontrado.")
        if periodo["status"] == "encerrado":
            raise ValueError("Este período já está encerrado.")
        if data_fim < periodo["data_inicio"]:
            raise ValueError("A data final não pode ser anterior à data de início do período.")

        # Verifica dias abertos ou em sessão administrativa ativa
        cur.execute(
            """
            SELECT COUNT(*) AS pendentes
            FROM vendas
            WHERE periodo_id = %s AND status <> 'fechado'
            """,
            (periodo_id,),
        )
        if cur.fetchone()["pendentes"] > 0:
            raise ValueError(
                "Não é possível encerrar: existem dias abertos ou em edição administrativa neste período."
            )

        # Verifica última data de venda registrada
        cur.execute(
            "SELECT MAX(data_venda) AS ultima FROM vendas WHERE periodo_id = %s",
            (periodo_id,),
        )
        ultima_venda = cur.fetchone()["ultima"]
        if ultima_venda and data_fim < ultima_venda:
            raise ValueError(
                f"A data final não pode ser anterior à última venda registrada ({ultima_venda})."
            )

        cur.execute(
            """
            UPDATE periodos
            SET status = 'encerrado',
                data_fim = %s,
                encerrado_por = %s,
                encerrado_em = NOW()
            WHERE id = %s
            RETURNING id, data_inicio, data_fim, status, criado_em, encerrado_em
            """,
            (data_fim, admin_id, periodo_id),
        )
        encerrado = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=admin_id,
            acao="ENCERRAR_PERIODO",
            entidade="periodos",
            registro_id=periodo_id,
            descricao=f"Período #{periodo_id} encerrado definitivamente em {data_fim}.",
            dados_anteriores={"status": "aberto"},
            dados_novos={"status": "encerrado", "data_fim": str(data_fim)},
        )
        return encerrado
