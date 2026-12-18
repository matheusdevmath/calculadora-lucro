from decimal import Decimal
from database import get_db_cursor


def _formatar_moeda(valor):
    if valor is None:
        return "0.00"
    return f"{Decimal(str(valor)):.2f}"


def _extrair_destaques_produtos(produtos_agregados):
    if not produtos_agregados:
        return {
            "mais_vendido": None,
            "mais_lucrativo": None,
            "maior_faturamento": None,
        }

    mais_vendido = max(produtos_agregados, key=lambda x: x["quantidade"])
    mais_lucrativo = max(produtos_agregados, key=lambda x: Decimal(x["lucro_bruto"]))
    maior_faturamento = max(produtos_agregados, key=lambda x: Decimal(x["receita_total"]))

    return {
        "mais_vendido": {
            "produto_id": mais_vendido["produto_id"],
            "nome": mais_vendido["produto_nome"],
            "quantidade": mais_vendido["quantidade"],
        },
        "mais_lucrativo": {
            "produto_id": mais_lucrativo["produto_id"],
            "nome": mais_lucrativo["produto_nome"],
            "lucro_bruto": mais_lucrativo["lucro_bruto"],
        },
        "maior_faturamento": {
            "produto_id": maior_faturamento["produto_id"],
            "nome": maior_faturamento["produto_nome"],
            "receita_total": maior_faturamento["receita_total"],
        },
    }


def obter_dashboard_diario(venda_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT v.id, v.periodo_id, v.data_venda, v.status,
                   p.status AS periodo_status, p.data_inicio AS periodo_inicio, p.data_fim AS periodo_fim
            FROM vendas v
            JOIN periodos p ON p.id = v.periodo_id
            WHERE v.id = %s
            """,
            (venda_id,),
        )
        venda = cur.fetchone()
        if not venda:
            return None

        cur.execute(
            """
            SELECT pr.id AS produto_id,
                   pr.nome AS produto_nome,
                   pr.ativo AS produto_ativo,
                   SUM(iv.quantidade) AS quantidade,
                   SUM(iv.quantidade * iv.custo_unitario_historico) AS custo_total,
                   SUM(iv.quantidade * iv.preco_unitario_historico) AS receita_total,
                   SUM(iv.quantidade * (iv.preco_unitario_historico - iv.custo_unitario_historico)) AS lucro_bruto
            FROM itens_vendidos iv
            JOIN produtos pr ON pr.id = iv.produto_id
            WHERE iv.venda_id = %s
            GROUP BY pr.id, pr.nome, pr.ativo
            ORDER BY quantidade DESC, pr.nome ASC
            """,
            (venda_id,),
        )
        linhas = cur.fetchall()

        total_qtd = 0
        total_custo = Decimal("0.00")
        total_receita = Decimal("0.00")
        total_lucro = Decimal("0.00")
        produtos_lista = []

        for r in linhas:
            qtd = int(r["quantidade"])
            custo = Decimal(str(r["custo_total"]))
            receita = Decimal(str(r["receita_total"]))
            lucro = Decimal(str(r["lucro_bruto"]))

            total_qtd += qtd
            total_custo += custo
            total_receita += receita
            total_lucro += lucro

            produtos_lista.append({
                "produto_id": r["produto_id"],
                "produto_nome": r["produto_nome"],
                "produto_ativo": r["produto_ativo"],
                "quantidade": qtd,
                "custo_total": f"{custo:.2f}",
                "receita_total": f"{receita:.2f}",
                "lucro_bruto": f"{lucro:.2f}",
            })

        return {
            "contexto": {
                "venda_id": venda["id"],
                "periodo_id": venda["periodo_id"],
                "data_venda": str(venda["data_venda"]),
                "status": venda["status"],
                "periodo_status": venda["periodo_status"],
            },
            "resumo": {
                "itens_vendidos": total_qtd,
                "custo_total": f"{total_custo:.2f}",
                "receita_total": f"{total_receita:.2f}",
                "lucro_bruto": f"{total_lucro:.2f}",
            },
            "destaques": _extrair_destaques_produtos(produtos_lista),
            "produtos": produtos_lista,
        }

def obter_dashboard_periodo(periodo_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT id, data_inicio, data_fim, status
            FROM periodos
            WHERE id = %s
            """,
            (periodo_id,),
        )
        periodo = cur.fetchone()
        if not periodo:
            return None

        # 1. Evolução diária dentro do período
        cur.execute(
            """
            SELECT v.id AS venda_id,
                   v.data_venda,
                   v.status,
                   COALESCE(SUM(iv.quantidade), 0) AS itens_vendidos,
                   COALESCE(SUM(iv.quantidade * iv.custo_unitario_historico), 0.00) AS custo_total,
                   COALESCE(SUM(iv.quantidade * iv.preco_unitario_historico), 0.00) AS receita_total,
                   COALESCE(SUM(iv.quantidade * (iv.preco_unitario_historico - iv.custo_unitario_historico)), 0.00) AS lucro_bruto
            FROM vendas v
            LEFT JOIN itens_vendidos iv ON iv.venda_id = v.id
            WHERE v.periodo_id = %s
            GROUP BY v.id, v.data_venda, v.status
            ORDER BY v.data_venda ASC
            """,
            (periodo_id,),
        )
        dias_raw = cur.fetchall()

        evolucao_diaria = []
        melhor_dia = None
        maior_receita_dia = Decimal("-1.00")

        for d in dias_raw:
            receita_d = Decimal(str(d["receita_total"]))
            custo_d = Decimal(str(d["custo_total"]))
            lucro_d = Decimal(str(d["lucro_bruto"]))
            qtd_d = int(d["itens_vendidos"])

            item_dia = {
                "venda_id": d["venda_id"],
                "data_venda": str(d["data_venda"]),
                "status": d["status"],
                "itens_vendidos": qtd_d,
                "custo_total": f"{custo_d:.2f}",
                "receita_total": f"{receita_d:.2f}",
                "lucro_bruto": f"{lucro_d:.2f}",
            }
            evolucao_diaria.append(item_dia)

            if qtd_d > 0 and receita_d > maior_receita_dia:
                maior_receita_dia = receita_d
                melhor_dia = {
                    "venda_id": d["venda_id"],
                    "data_venda": str(d["data_venda"]),
                    "receita_total": f"{receita_d:.2f}",
                    "lucro_bruto": f"{lucro_d:.2f}",
                    "itens_vendidos": qtd_d,
                }

        # 2. Desempenho acumulado por produto no período
        cur.execute(
            """
            SELECT pr.id AS produto_id,
                   pr.nome AS produto_nome,
                   pr.ativo AS produto_ativo,
                   SUM(iv.quantidade) AS quantidade,
                   SUM(iv.quantidade * iv.custo_unitario_historico) AS custo_total,
                   SUM(iv.quantidade * iv.preco_unitario_historico) AS receita_total,
                   SUM(iv.quantidade * (iv.preco_unitario_historico - iv.custo_unitario_historico)) AS lucro_bruto
            FROM itens_vendidos iv
            JOIN vendas v ON v.id = iv.venda_id
            JOIN produtos pr ON pr.id = iv.produto_id
            WHERE v.periodo_id = %s
            GROUP BY pr.id, pr.nome, pr.ativo
            ORDER BY quantidade DESC, pr.nome ASC
            """,
            (periodo_id,),
        )
        produtos_raw = cur.fetchall()

        total_qtd = 0
        total_custo = Decimal("0.00")
        total_receita = Decimal("0.00")
        total_lucro = Decimal("0.00")
        produtos_lista = []

        for r in produtos_raw:
            qtd = int(r["quantidade"])
            custo = Decimal(str(r["custo_total"]))
            receita = Decimal(str(r["receita_total"]))
            lucro = Decimal(str(r["lucro_bruto"]))

            total_qtd += qtd
            total_custo += custo
            total_receita += receita
            total_lucro += lucro

            produtos_lista.append({
                "produto_id": r["produto_id"],
                "produto_nome": r["produto_nome"],
                "produto_ativo": r["produto_ativo"],
                "quantidade": qtd,
                "custo_total": f"{custo:.2f}",
                "receita_total": f"{receita:.2f}",
                "lucro_bruto": f"{lucro:.2f}",
            })

        # Calcula participação percentual de quantidade por produto para gráficos
        for p in produtos_lista:
            if total_qtd > 0:
                pct = (Decimal(p["quantidade"]) / Decimal(total_qtd)) * Decimal("100")
                p["participacao_vendas_pct"] = f"{pct:.1f}"
            else:
                p["participacao_vendas_pct"] = "0.0"

        destaques = _extrair_destaques_produtos(produtos_lista)
        destaques["melhor_dia"] = melhor_dia

        return {
            "contexto": {
                "periodo_id": periodo["id"],
                "data_inicio": str(periodo["data_inicio"]),
                "data_fim": str(periodo["data_fim"]) if periodo["data_fim"] else None,
                "status": periodo["status"],
                "dias_registrados": len(evolucao_diaria),
            },
            "resumo": {
                "itens_vendidos": total_qtd,
                "custo_total": f"{total_custo:.2f}",
                "receita_total": f"{total_receita:.2f}",
                "lucro_bruto": f"{total_lucro:.2f}",
            },
            "destaques": destaques,
            "evolucao_diaria": evolucao_diaria,
            "produtos": produtos_lista,
        }


def listar_auditoria(limite=100, entidade=None):
    limite_seguro = max(1, min(int(limite or 100), 500))
    with get_db_cursor() as cur:
        if entidade and entidade.strip():
            cur.execute(
                """
                SELECT a.id, a.acao, a.entidade, a.registro_id, a.origem,
                       a.descricao, a.dados_anteriores, a.dados_novos, a.criado_em,
                       u.nome AS usuario_nome, u.email AS usuario_email
                FROM auditoria a
                LEFT JOIN usuarios u ON u.id = a.usuario_id
                WHERE a.entidade = %s
                ORDER BY a.criado_em DESC, a.id DESC
                LIMIT %s
                """,
                (entidade.strip(), limite_seguro),
            )
        else:
            cur.execute(
                """
                SELECT a.id, a.acao, a.entidade, a.registro_id, a.origem,
                       a.descricao, a.dados_anteriores, a.dados_novos, a.criado_em,
                       u.nome AS usuario_nome, u.email AS usuario_email
                FROM auditoria a
                LEFT JOIN usuarios u ON u.id = a.usuario_id
                ORDER BY a.criado_em DESC, a.id DESC
                LIMIT %s
                """,
                (limite_seguro,),
            )
        return cur.fetchall()

