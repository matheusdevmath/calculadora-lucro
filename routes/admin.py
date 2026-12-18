from flask import Blueprint, request, jsonify, g
import psycopg
from routes.decorators import admin_required
from services.usuario import (
    listar_usuarios,
    criar_usuario,
    alterar_status_ou_perfil_usuario,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.route("/usuarios", methods=["GET"])
@admin_required
def get_usuarios():
    usuarios = listar_usuarios()
    return jsonify({"usuarios": usuarios}), 200


@admin_bp.route("/usuarios", methods=["POST"])
@admin_required
def post_usuario():
    dados = request.get_json(silent=True) or {}
    try:
        novo = criar_usuario(
            nome=dados.get("nome"),
            email=dados.get("email"),
            senha=dados.get("senha"),
            perfil=dados.get("perfil"),
            criado_por_id=g.usuario["id"],
            origem="api_admin",
        )
        return jsonify({"mensagem": "Usuário criado com sucesso.", "usuario": novo}), 201
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400


@admin_bp.route("/usuarios/<int:usuario_id>", methods=["PATCH"])
@admin_required
def patch_usuario(usuario_id):
    dados = request.get_json(silent=True) or {}
    novo_perfil = dados.get("perfil")
    novo_ativo = dados.get("ativo")

    if novo_perfil is None or novo_ativo is None:
        return jsonify({"erro": "Informe 'perfil' e 'ativo'."}), 400

    try:
        atualizado = alterar_status_ou_perfil_usuario(
            usuario_alvo_id=usuario_id,
            novo_perfil=novo_perfil,
            novo_ativo=novo_ativo,
            admin_id=g.usuario["id"],
        )
        return jsonify({"mensagem": "Usuário atualizado.", "usuario": atualizado}), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except psycopg.Error as exc:
        # Captura mensagens das triggers (ex: proteção do último admin)
        msg = exc.diag.message_primary if getattr(exc, "diag", None) else str(exc)
        return jsonify({"erro": msg}), 400
