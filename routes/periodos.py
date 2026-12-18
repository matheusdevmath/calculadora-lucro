from flask import Blueprint, request, jsonify, g
import psycopg
from routes.decorators import login_required, admin_required
from services.periodos import (
    obter_periodo_aberto,
    listar_periodos,
    buscar_periodo_por_id,
    iniciar_periodo,
    encerrar_periodo,
)

periodos_bp = Blueprint("periodos", __name__, url_prefix="/api/periodos")

def _serializar_periodo(p):
    if not p:
        return None
    return {
        "id": p["id"],
        "data_inicio": str(p["data_inicio"]),
        "data_fim": str(p["data_fim"]) if p.get("data_fim") else None,
        "status": p["status"],
        "criado_em": p["criado_em"].isoformat() if p.get("criado_em") else None,
        "encerrado_em": p["encerrado_em"].isoformat() if p.get("encerrado_em") else None,
        "criado_por_nome": p.get("criado_por_nome"),
        "encerrado_por_nome": p.get("encerrado_por_nome"),
    }

@periodos_bp.route("", methods=["GET"])
@login_required
def get_periodos():
    periodos = listar_periodos()
    return jsonify({"periodos": [_serializar_periodo(p) for p in periodos]}), 200

@periodos_bp.route("/ativo", methods=["GET"])
@login_required
def get_periodo_ativo():
    periodo = obter_periodo_aberto()
    return jsonify({"periodo": _serializar_periodo(periodo)}), 200

@periodos_bp.route("/<int:periodo_id>", methods=["GET"])
@login_required
def get_periodo_detalhe(periodo_id):
    periodo = buscar_periodo_por_id(periodo_id)
    if not periodo:
        return jsonify({"erro": "Período não encontrado."}), 404
    return jsonify({"periodo": _serializar_periodo(periodo)}), 200

@periodos_bp.route("", methods=["POST"])
@admin_required
def post_iniciar_periodo():
    dados = request.get_json(silent=True) or {}
    try:
        novo = iniciar_periodo(
            data_inicio_str=dados.get("data_inicio"),
            admin_id=g.usuario["id"],
        )
        return jsonify({
            "mensagem": "Período iniciado com sucesso.",
            "periodo": _serializar_periodo(novo),
        }), 201
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400

@periodos_bp.route("/<int:periodo_id>/encerrar", methods=["POST"])
@admin_required
def post_encerrar_periodo(periodo_id):
    dados = request.get_json(silent=True) or {}
    try:
        encerrado = encerrar_periodo(
            periodo_id=periodo_id,
            data_fim_str=dados.get("data_fim"),
            admin_id=g.usuario["id"],
        )
        return jsonify({
            "mensagem": "Período encerrado definitivamente.",
            "periodo": _serializar_periodo(encerrado),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400
