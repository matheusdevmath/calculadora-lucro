import json


def registrar_auditoria(
    cur,
    usuario_id,
    acao,
    entidade,
    registro_id=None,
    origem="backend",
    descricao="",
    dados_anteriores=None,
    dados_novos=None,
):
    cur.execute(
        """
        INSERT INTO auditoria (
            usuario_id, acao, entidade, registro_id,
            origem, descricao, dados_anteriores, dados_novos
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb)
        """,
        (
            usuario_id,
            acao,
            entidade,
            str(registro_id) if registro_id is not None else None,
            origem,
            descricao,
            json.dumps(dados_anteriores, default=str) if dados_anteriores is not None else None,
            json.dumps(dados_novos, default=str) if dados_novos is not None else None,
        ),
    )