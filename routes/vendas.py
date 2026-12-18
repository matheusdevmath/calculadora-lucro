from flask import Blueprint, request, jsonify, g
import psycopg
from routes.decorators import login_required, admin_required
from services.vendas import (
    listar_dias_do_periodo,
    obter_detalhe_dia,
    abrir_ou_obter_dia,
    lancar_ou_somar_item,
    definir_quantidade_item,
    fechar_dia,
    reabrir_dia_administrativo,
)

vendas_bp = Blueprint("vendas", __name__, url_prefix="/api/vendas")


def _serializar_dia_lista(d):
    return {
        "id": d["id"],
        "periodo_id": d["periodo_id"],
        "data_venda": str(d["data_venda"]),
        "status": d["status"],
        "fechado_em": d["fechado_em"].isoformat() if d.get("fechado_em") else None,
        "reaberto_em": d["reaberto_em"].isoformat() if d.get("reaberto_em") else None,
        "criado_por_nome": d.get("criado_por_nome"),
        "fechado_por_nome": d.get("fechado_por_nome"),
        "reaberto_por_nome": d.get("reaberto_por_nome"),
        "itens_vendidos": int(d["itens_vendidos"]),
        "custo_total": f"{d['custo_total']:.2f}",
        "receita_total": f"{d['receita_total']:.2f}",
        "lucro_bruto": f"{d['lucro_bruto']:.2f}",
    }


def _serializar_detalhe(detalhe):
    v = detalhe["venda"]
    return {
        "venda": {
            "id": v["id"],
            "periodo_id": v["periodo_id"],
            "data_venda": str(v["data_venda"]),
            "status": v["status"],
            "periodo_status": v["periodo_status"],
            "periodo_inicio": str(v["periodo_inicio"]),
            "periodo_fim": str(v["periodo_fim"]) if v.get("periodo_fim") else None,
            "criado_em": v["criado_em"].isoformat() if v.get("criado_em") else None,
            "fechado_em": v["fechado_em"].isoformat() if v.get("fechado_em") else None,
            "reaberto_em": v["reaberto_em"].isoformat() if v.get("reaberto_em") else None,
            "criado_por_nome": v.get("criado_por_nome"),
            "fechado_por_nome": v.get("fechado_por_nome"),
            "reaberto_por_nome": v.get("reaberto_por_nome"),
        },
        "itens": detalhe["itens"],
        "resumo": detalhe["resumo"],
    }


@vendas_bp.route("/periodo/<int:periodo_id>", methods=["GET"])
@login_required
def get_dias_periodo(periodo_id):
    dias = listar_dias_do_periodo(periodo_id)
    return jsonify({"dias": [_serializar_dia_lista(d) for d in dias]}), 200


@vendas_bp.route("/dia", methods=["POST"])
@login_required
def post_abrir_dia():
    dados = request.get_json(silent=True) or {}
    try:
        venda_id, criado = abrir_ou_obter_dia(
            data_venda_str=dados.get("data_venda"),
            usuario_id=g.usuario["id"],
        )
        detalhe = obter_detalhe_dia(venda_id)
        return jsonify({
            "mensagem": "Dia iniciado com sucesso." if criado else "Dia carregado.",
            "detalhe": _serializar_detalhe(detalhe),
        }), 201 if criado else 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400


@vendas_bp.route("/<int:venda_id>", methods=["GET"])
@login_required
def get_detalhe_dia(venda_id):
    detalhe = obter_detalhe_dia(venda_id)
    if not detalhe:
        return jsonify({"erro": "Registro de dia não encontrado."}), 404
    return jsonify({"detalhe": _serializar_detalhe(detalhe)}), 200


@vendas_bp.route("/<int:venda_id>/itens", methods=["POST"])
@login_required
def post_item_venda(venda_id):
    dados = request.get_json(silent=True) or {}
    try:
        lancar_ou_somar_item(
            venda_id=venda_id,
            produto_id=dados.get("produto_id"),
            quantidade=dados.get("quantidade"),
            usuario_id=g.usuario["id"],
        )
        detalhe = obter_detalhe_dia(venda_id)
        return jsonify({
            "mensagem": "Lançamento registrado com sucesso.",
            "detalhe": _serializar_detalhe(detalhe),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400


@vendas_bp.route("/<int:venda_id>/itens/<int:item_id>", methods=["PUT"])
@login_required
def put_item_venda(venda_id, item_id):
    dados = request.get_json(silent=True) or {}
    if "quantidade" not in dados:
        return jsonify({"erro": "Informe a nova quantidade."}), 400

    try:
        definir_quantidade_item(
            venda_id=venda_id,
            item_id=item_id,
            nova_quantidade=dados.get("quantidade"),
            usuario_id=g.usuario["id"],
        )
        detalhe = obter_detalhe_dia(venda_id)
        return jsonify({
            "mensagem": "Quantidade atualizada.",
            "detalhe": _serializar_detalhe(detalhe),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400


@vendas_bp.route("/<int:venda_id>/fechar", methods=["POST"])
@login_required
def post_fechar_dia(venda_id):
    try:
        fechar_dia(venda_id=venda_id, usuario_id=g.usuario["id"])
        detalhe = obter_detalhe_dia(venda_id)
        return jsonify({
            "mensagem": "Dia fechado com sucesso.",
            "detalhe": _serializar_detalhe(detalhe),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400


@vendas_bp.route("/<int:venda_id>/reabrir", methods=["POST"])
@admin_required
def post_reabrir_dia(venda_id):
    dados = request.get_json(silent=True) or {}
    try:
        reabrir_dia_administrativo(
            venda_id=venda_id,
            admin_id=g.usuario["id"],
            senha_admin=dados.get("senha"),
        )
        detalhe = obter_detalhe_dia(venda_id)
        return jsonify({
            "mensagem": "Dia reaberto temporariamente para edição administrativa.",
            "detalhe": _serializar_detalhe(detalhe),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400
