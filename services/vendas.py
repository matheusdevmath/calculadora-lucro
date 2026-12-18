from datetime import date, datetime
from decimal import Decimal
from database import get_db_cursor
from services.auditoria import registrar_auditoria
from services.usuario import verificar_senha_admin


def _parse_data_venda(valor):
    if isinstance(valor, date):
        return valor
    if not valor or not str(valor).strip():
        raise ValueError("A data da venda é obrigatória.")
    try:
        return datetime.strptime(str(valor).strip(), "%Y-%m-%d").date()
    except ValueError:
        raise ValueError("Data de venda inválida. Use o formato AAAA-MM-DD.")


def _calcular_resumo_itens(itens):
    custo_total = Decimal("0.00")
    receita_total = Decimal("0.00")
    qtd_total = 0

    itens_formatados = []
    for item in itens:
        qtd = int(item["quantidade"])
        custo_unit = Decimal(str(item["custo_unitario_historico"]))
        preco_unit = Decimal(str(item["preco_unitario_historico"]))

        custo_item = custo_unit * qtd
        receita_item = preco_unit * qtd
        lucro_item = receita_item - custo_item

        custo_total += custo_item
        receita_total += receita_item
        qtd_total += qtd

        itens_formatados.append({
            "id": item["id"],
            "produto_id": item["produto_id"],
            "produto_nome": item["produto_nome"],
            "produto_ativo": item["produto_ativo"],
            "quantidade": qtd,
            "custo_unitario_historico": f"{custo_unit:.2f}",
            "preco_unitario_historico": f"{preco_unit:.2f}",
            "custo_total": f"{custo_item:.2f}",
            "receita_total": f"{receita_item:.2f}",
            "lucro_bruto": f"{lucro_item:.2f}",
        })

    lucro_total = receita_total - custo_total
    return {
        "itens": itens_formatados,
        "resumo": {
            "itens_vendidos": qtd_total,
            "custo_total": f"{custo_total:.2f}",
            "receita_total": f"{receita_total:.2f}",
            "lucro_bruto": f"{lucro_total:.2f}",
        },
    }


def listar_dias_do_periodo(periodo_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT v.id, v.periodo_id, v.data_venda, v.status,
                   v.fechado_em, v.reaberto_em,
                   uc.nome AS criado_por_nome,
                   uf.nome AS fechado_por_nome,
                   ur.nome AS reaberto_por_nome,
                   COALESCE(SUM(iv.quantidade), 0) AS itens_vendidos,
                   COALESCE(SUM(iv.quantidade * iv.custo_unitario_historico), 0.00) AS custo_total,
                   COALESCE(SUM(iv.quantidade * iv.preco_unitario_historico), 0.00) AS receita_total,
                   COALESCE(SUM(iv.quantidade * (iv.preco_unitario_historico - iv.custo_unitario_historico)), 0.00) AS lucro_bruto
            FROM vendas v
            LEFT JOIN usuarios uc ON uc.id = v.criado_por
            LEFT JOIN usuarios uf ON uf.id = v.fechado_por
            LEFT JOIN usuarios ur ON ur.id = v.reaberto_por
            LEFT JOIN itens_vendidos iv ON iv.venda_id = v.id
            WHERE v.periodo_id = %s
            GROUP BY v.id, uc.nome, uf.nome, ur.nome
            ORDER BY v.data_venda DESC
            """,
            (periodo_id,),
        )
        return cur.fetchall()


def obter_detalhe_dia(venda_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT v.id, v.periodo_id, v.data_venda, v.status,
                   v.criado_em, v.fechado_em, v.reaberto_em,
                   p.status AS periodo_status, p.data_inicio AS periodo_inicio, p.data_fim AS periodo_fim,
                   uc.nome AS criado_por_nome,
                   uf.nome AS fechado_por_nome,
                   ur.nome AS reaberto_por_nome
            FROM vendas v
            JOIN periodos p ON p.id = v.periodo_id
            LEFT JOIN usuarios uc ON uc.id = v.criado_por
            LEFT JOIN usuarios uf ON uf.id = v.fechado_por
            LEFT JOIN usuarios ur ON ur.id = v.reaberto_por
            WHERE v.id = %s
            """,
            (venda_id,),
        )
        venda = cur.fetchone()
        if not venda:
            return None

        cur.execute(
            """
            SELECT iv.id, iv.produto_id, pr.nome AS produto_nome, pr.ativo AS produto_ativo,
                   iv.quantidade, iv.custo_unitario_historico, iv.preco_unitario_historico
            FROM itens_vendidos iv
            JOIN produtos pr ON pr.id = iv.produto_id
            WHERE iv.venda_id = %s
            ORDER BY pr.nome ASC
            """,
            (venda_id,),
        )
        itens = cur.fetchall()
        calculado = _calcular_resumo_itens(itens)

        return {
            "venda": venda,
            "itens": calculado["itens"],
            "resumo": calculado["resumo"],
        }


def abrir_ou_obter_dia(data_venda_str, usuario_id):
    data_venda = _parse_data_venda(data_venda_str)

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, data_inicio FROM periodos WHERE status = 'aberto' FOR UPDATE"
        )
        periodo = cur.fetchone()
        if not periodo:
            raise ValueError("Não há nenhum período aberto. Solicite ao administrador iniciar um período.")

        if data_venda < periodo["data_inicio"]:
            raise ValueError(
                f"A data da venda ({data_venda}) não pode ser anterior ao início do período ({periodo['data_inicio']})."
            )

        cur.execute(
            "SELECT id, status FROM vendas WHERE periodo_id = %s AND data_venda = %s",
            (periodo["id"], data_venda),
        )
        existente = cur.fetchone()
        if existente:
            return existente["id"], False

        cur.execute(
            """
            INSERT INTO vendas (periodo_id, data_venda, status, criado_por)
            VALUES (%s, %s, 'aberto', %s)
            RETURNING id
            """,
            (periodo["id"], data_venda, usuario_id),
        )
        nova_venda = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=usuario_id,
            acao="ABRIR_DIA",
            entidade="vendas",
            registro_id=nova_venda["id"],
            descricao=f"Dia de funcionamento {data_venda} iniciado no período #{periodo['id']}.",
            dados_novos={"periodo_id": periodo["id"], "data_venda": str(data_venda), "status": "aberto"},
        )
        return nova_venda["id"], True
def lancar_ou_somar_item(venda_id, produto_id, quantidade, usuario_id):
    try:
        qtd = int(quantidade)
    except (TypeError, ValueError):
        raise ValueError("A quantidade deve ser um número inteiro positivo.")

    if qtd <= 0:
        raise ValueError("A quantidade deve ser maior que zero.")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT v.id, v.data_venda, v.status, p.status AS periodo_status
            FROM vendas v
            JOIN periodos p ON p.id = v.periodo_id
            WHERE v.id = %s
            FOR UPDATE OF v
            """,
            (venda_id,),
        )
        venda = cur.fetchone()
        if not venda:
            raise ValueError("Registro de dia não encontrado.")
        if venda["periodo_status"] == "encerrado":
            raise ValueError("Operação bloqueada: o período está encerrado.")
        if venda["status"] == "fechado":
            raise ValueError("Operação bloqueada: este dia está fechado.")

        cur.execute(
            "SELECT id, nome, custo_producao, preco_venda, ativo FROM produtos WHERE id = %s",
            (produto_id,),
        )
        produto = cur.fetchone()
        if not produto:
            raise ValueError("Produto não encontrado.")
        if not produto["ativo"]:
            raise ValueError("Este produto está inativo e não pode ser lançado.")

        cur.execute(
            """
            SELECT id, quantidade, custo_unitario_historico, preco_unitario_historico
            FROM itens_vendidos
            WHERE venda_id = %s AND produto_id = %s
            FOR UPDATE
            """,
            (venda_id, produto_id),
        )
        item_existente = cur.fetchone()

        if item_existente:
            qtd_anterior = item_existente["quantidade"]
            nova_qtd = qtd_anterior + qtd
            cur.execute(
                """
                UPDATE itens_vendidos
                SET quantidade = %s
                WHERE id = %s
                """,
                (nova_qtd, item_existente["id"]),
            )
            registrar_auditoria(
                cur=cur,
                usuario_id=usuario_id,
                acao="SOMAR_ITEM_VENDA",
                entidade="itens_vendidos",
                registro_id=item_existente["id"],
                descricao=f"Adicionadas +{qtd} un. de '{produto['nome']}' no dia {venda['data_venda']}.",
                dados_anteriores={"quantidade": qtd_anterior},
                dados_novos={"quantidade": nova_qtd},
            )
        else:
            cur.execute(
                """
                INSERT INTO itens_vendidos (
                    venda_id, produto_id, quantidade,
                    custo_unitario_historico, preco_unitario_historico, criado_por
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (
                    venda_id,
                    produto_id,
                    qtd,
                    produto["custo_producao"],
                    produto["preco_venda"],
                    usuario_id,
                ),
            )
            novo_item = cur.fetchone()
            registrar_auditoria(
                cur=cur,
                usuario_id=usuario_id,
                acao="LANCAR_ITEM_VENDA",
                entidade="itens_vendidos",
                registro_id=novo_item["id"],
                descricao=f"Lançadas {qtd} un. de '{produto['nome']}' no dia {venda['data_venda']}.",
                dados_novos={
                    "produto_id": produto_id,
                    "quantidade": qtd,
                    "custo_unitario_historico": str(produto["custo_producao"]),
                    "preco_unitario_historico": str(produto["preco_venda"]),
                },
            )


def definir_quantidade_item(venda_id, item_id, nova_quantidade, usuario_id):
    try:
        qtd = int(nova_quantidade)
    except (TypeError, ValueError):
        raise ValueError("A quantidade deve ser um número inteiro.")

    if qtd < 0:
        raise ValueError("A quantidade não pode ser negativa.")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT v.id, v.data_venda, v.status, p.status AS periodo_status
            FROM vendas v
            JOIN periodos p ON p.id = v.periodo_id
            WHERE v.id = %s
            FOR UPDATE OF v
            """,
            (venda_id,),
        )
        venda = cur.fetchone()
        if not venda:
            raise ValueError("Dia não encontrado.")
        if venda["periodo_status"] == "encerrado" or venda["status"] == "fechado":
            raise ValueError("Operação bloqueada: o dia ou período está fechado.")

        cur.execute(
            """
            SELECT iv.id, iv.quantidade, pr.nome AS produto_nome
            FROM itens_vendidos iv
            JOIN produtos pr ON pr.id = iv.produto_id
            WHERE iv.id = %s AND iv.venda_id = %s
            FOR UPDATE OF iv
            """,
            (item_id, venda_id),
        )
        item = cur.fetchone()
        if not item:
            raise ValueError("Item não encontrado neste dia.")

        if qtd == 0:
            cur.execute("DELETE FROM itens_vendidos WHERE id = %s", (item_id,))
            registrar_auditoria(
                cur=cur,
                usuario_id=usuario_id,
                acao="REMOVER_ITEM_VENDA",
                entidade="itens_vendidos",
                registro_id=item_id,
                descricao=f"Item '{item['produto_nome']}' removido (quantidade zerada) no dia {venda['data_venda']}.",
                dados_anteriores={"quantidade": item["quantidade"]},
                dados_novos={"quantidade": 0},
            )
        else:
            cur.execute(
                "UPDATE itens_vendidos SET quantidade = %s WHERE id = %s",
                (qtd, item_id),
            )
            registrar_auditoria(
                cur=cur,
                usuario_id=usuario_id,
                acao="AJUSTAR_QUANTIDADE_ITEM",
                entidade="itens_vendidos",
                registro_id=item_id,
                descricao=f"Quantidade de '{item['produto_nome']}' ajustada no dia {venda['data_venda']}.",
                dados_anteriores={"quantidade": item["quantidade"]},
                dados_novos={"quantidade": qtd},
            )


def fechar_dia(venda_id, usuario_id):
    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT v.id, v.data_venda, v.status, p.status AS periodo_status
            FROM vendas v
            JOIN periodos p ON p.id = v.periodo_id
            WHERE v.id = %s
            FOR UPDATE OF v
            """,
            (venda_id,),
        )
        venda = cur.fetchone()
        if not venda:
            raise ValueError("Dia não encontrado.")
        if venda["periodo_status"] == "encerrado":
            raise ValueError("O período já está encerrado.")
        if venda["status"] == "fechado":
            raise ValueError("Este dia já está fechado.")

        status_anterior = venda["status"]
        cur.execute(
            """
            UPDATE vendas
            SET status = 'fechado',
                fechado_por = %s,
                fechado_em = NOW(),
                reaberto_por = NULL,
                reaberto_em = NULL
            WHERE id = %s
            """,
            (usuario_id, venda_id),
        )

        registrar_auditoria(
            cur=cur,
            usuario_id=usuario_id,
            acao="FECHAR_DIA",
            entidade="vendas",
            registro_id=venda_id,
            descricao=f"Dia {venda['data_venda']} fechado.",
            dados_anteriores={"status": status_anterior},
            dados_novos={"status": "fechado"},
        )


def reabrir_dia_administrativo(venda_id, admin_id, senha_admin):
    if not senha_admin:
        raise ValueError("Informe sua senha de administrador para reabrir o dia.")

    if not verificar_senha_admin(admin_id, senha_admin):
        raise ValueError("Senha de administrador incorreta.")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT v.id, v.data_venda, v.status, p.status AS periodo_status
            FROM vendas v
            JOIN periodos p ON p.id = v.periodo_id
            WHERE v.id = %s
            FOR UPDATE OF v
            """,
            (venda_id,),
        )
        venda = cur.fetchone()
        if not venda:
            raise ValueError("Dia não encontrado.")
        if venda["periodo_status"] == "encerrado":
            raise ValueError("Operação bloqueada: períodos encerrados não permitem reabertura de dias.")
        if venda["status"] != "fechado":
            raise ValueError("Apenas dias fechados podem ser reabertos.")

        cur.execute(
            """
            UPDATE vendas
            SET status = 'reaberto_admin',
                reaberto_por = %s,
                reaberto_em = NOW()
            WHERE id = %s
            """,
            (admin_id, venda_id),
        )

        registrar_auditoria(
            cur=cur,
            usuario_id=admin_id,
            acao="REABRIR_DIA_ADMIN",
            entidade="vendas",
            registro_id=venda_id,
            descricao=f"Dia {venda['data_venda']} reaberto temporariamente por administrador.",
            dados_anteriores={"status": "fechado"},
            dados_novos={"status": "reaberto_admin"},
        )
