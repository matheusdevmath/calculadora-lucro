from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from database import get_db_cursor
from services.auditoria import registrar_auditoria

def _converter_valor_monetario(valor, nome_campo):
    if valor is None or str(valor).strip() == "":
        raise ValueError(f"O campo '{nome_campo}' é obrigatório.")

    texto = str(valor).strip().replace("R$", "").strip()
    if "," in texto and "." in texto:
        texto = texto.replace(".", "").replace(",", ".")
    elif "," in texto:
        texto = texto.replace(",", ".")

    try:
        numero = Decimal(texto)
    except InvalidOperation:
        raise ValueError(f"Valor inválido informado para '{nome_campo}'.")

    if not numero.is_finite() or numero < Decimal("0.00"):
        raise ValueError(f"O campo '{nome_campo}' não pode ser negativo.")

    return numero.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def listar_produtos(apenas_ativos=False):
    with get_db_cursor() as cur:
        if apenas_ativos:
            cur.execute(
                """
                SELECT id, nome, custo_producao, preco_venda, imagem_url, ativo, criado_em, atualizado_em
                FROM produtos
                WHERE ativo = TRUE
                ORDER BY nome ASC
                """
            )
        else:
            cur.execute(
                """
                SELECT p.id, p.nome, p.custo_producao, p.preco_venda, p.imagem_url, p.ativo,
                       p.criado_em, p.atualizado_em, u.nome AS criado_por_nome
                FROM produtos p
                LEFT JOIN usuarios u ON u.id = p.criado_por
                ORDER BY p.ativo DESC, p.nome ASC
                """
            )
        return cur.fetchall()

def buscar_produto_por_id(produto_id):
    with get_db_cursor() as cur:
        cur.execute(
            """
            SELECT id, nome, custo_producao, preco_venda, imagem_url, ativo, criado_em, atualizado_em
            FROM produtos
            WHERE id = %s
            """,
            (produto_id,),
        )
        return cur.fetchone()

def criar_produto(nome, custo_producao, preco_venda, usuario_id, imagem_url=None):
    nome_limpo = (nome or "").strip()
    if not nome_limpo:
        raise ValueError("O nome do produto é obrigatório.")

    custo = _converter_valor_monetario(custo_producao, "custo de produção")
    preco = _converter_valor_monetario(preco_venda, "preço de venda")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            INSERT INTO produtos (nome, custo_producao, preco_venda, imagem_url, ativo, criado_por)
            VALUES (%s, %s, %s, %s, TRUE, %s)
            RETURNING id, nome, custo_producao, preco_venda, imagem_url, ativo, criado_em, atualizado_em
            """,
            (nome_limpo, custo, preco, imagem_url, usuario_id),
        )
        novo = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=usuario_id,
            acao="CRIAR_PRODUTO",
            entidade="produtos",
            registro_id=novo["id"],
            descricao=f"Produto '{novo['nome']}' cadastrado.",
            dados_novos={
                "nome": novo["nome"],
                "custo_producao": str(novo["custo_producao"]),
                "preco_venda": str(novo["preco_venda"]),
                "imagem_url": novo["imagem_url"],
                "ativo": novo["ativo"],
            },
        )
        return novo

def atualizar_produto(produto_id, nome, custo_producao, preco_venda, usuario_id, imagem_url=None, manter_imagem=True):
    nome_limpo = (nome or "").strip()
    if not nome_limpo:
        raise ValueError("O nome do produto é obrigatório.")

    custo = _converter_valor_monetario(custo_producao, "custo de produção")
    preco = _converter_valor_monetario(preco_venda, "preço de venda")

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            """
            SELECT id, nome, custo_producao, preco_venda, imagem_url, ativo
            FROM produtos
            WHERE id = %s
            FOR UPDATE
            """,
            (produto_id,),
        )
        atual = cur.fetchone()
        if not atual:
            raise ValueError("Produto não encontrado.")

        imagem_final = atual["imagem_url"] if (manter_imagem and imagem_url is None) else imagem_url

        cur.execute(
            """
            UPDATE produtos
            SET nome = %s, custo_producao = %s, preco_venda = %s, imagem_url = %s
            WHERE id = %s
            RETURNING id, nome, custo_producao, preco_venda, imagem_url, ativo, criado_em, atualizado_em
            """,
            (nome_limpo, custo, preco, imagem_final, produto_id),
        )
        atualizado = cur.fetchone()

        registrar_auditoria(
            cur=cur,
            usuario_id=usuario_id,
            acao="EDITAR_PRODUTO",
            entidade="produtos",
            registro_id=produto_id,
            descricao=f"Produto '{atual['nome']}' atualizado.",
            dados_anteriores={
                "nome": atual["nome"],
                "custo_producao": str(atual["custo_producao"]),
                "preco_venda": str(atual["preco_venda"]),
                "imagem_url": atual["imagem_url"],
            },
            dados_novos={
                "nome": atualizado["nome"],
                "custo_producao": str(atualizado["custo_producao"]),
                "preco_venda": str(atualizado["preco_venda"]),
                "imagem_url": atualizado["imagem_url"],
            },
        )
        return atualizado

def alterar_status_produto(produto_id, ativo, usuario_id):
    novo_status = bool(ativo)

    with get_db_cursor(commit=True) as cur:
        cur.execute(
            "SELECT id, nome, ativo FROM produtos WHERE id = %s FOR UPDATE",
            (produto_id,),
        )
        atual = cur.fetchone()
        if not atual:
            raise ValueError("Produto não encontrado.")

        if atual["ativo"] == novo_status:
            return buscar_produto_por_id(produto_id)

        cur.execute(
            """
            UPDATE produtos
            SET ativo = %s
            WHERE id = %s
            RETURNING id, nome, custo_producao, preco_venda, imagem_url, ativo, criado_em, atualizado_em
            """,
            (novo_status, produto_id),
        )
        atualizado = cur.fetchone()

        acao = "ATIVAR_PRODUTO" if novo_status else "DESATIVAR_PRODUTO"
        estado_txt = "ativado" if novo_status else "desativado"

        registrar_auditoria(
            cur=cur,
            usuario_id=usuario_id,
            acao=acao,
            entidade="produtos",
            registro_id=produto_id,
            descricao=f"Produto '{atual['nome']}' {estado_txt}.",
            dados_anteriores={"ativo": atual["ativo"]},
            dados_novos={"ativo": atualizado["ativo"]},
        )
        return atualizado
