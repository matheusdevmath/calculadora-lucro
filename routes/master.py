import os
import hmac
from functools import wraps
from flask import Blueprint, request, session, jsonify, render_template
from services.master import (
    gerar_codigo_ativacao,
    listar_codigos_e_empresas,
    revogar_codigo_ativacao,
    alternar_status_empresa,
)

master_bp = Blueprint("master", __name__)

def master_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get("is_master_owner"):
            return jsonify({"erro": "Acesso restrito ao proprietário do sistema."}), 401
        return f(*args, **kwargs)
    return decorated

@master_bp.route("/master", methods=["GET"])
def master_page():
    return render_template("master.html")

@master_bp.route("/api/master/login", methods=["POST"])
def api_master_login():
    dados = request.get_json(silent=True) or {}
    senha_informada = str(dados.get("senha") or "")
    senha_mestra = os.getenv("MASTER_PASSWORD") or ""

    if not senha_mestra or not hmac.compare_digest(senha_informada, senha_mestra):
        return jsonify({"erro": "Senha mestra incorreta."}), 401

    session["is_master_owner"] = True
    session.permanent = True
    return jsonify({"mensagem": "Acesso master liberado."}), 200

@master_bp.route("/api/master/logout", methods=["POST"])
def api_master_logout():
    session.pop("is_master_owner", None)
    return jsonify({"mensagem": "Sessão master encerrada."}), 200

@master_bp.route("/api/master/dados", methods=["GET"])
@master_required
def api_master_dados():
    dados = listar_codigos_e_empresas()
    for c in dados["codigos"]:
        c["criado_em"] = c["criado_em"].isoformat() if c.get("criado_em") else None
        c["usado_em"] = c["usado_em"].isoformat() if c.get("usado_em") else None
    for e in dados["empresas"]:
        e["criado_em"] = e["criado_em"].isoformat() if e.get("criado_em") else None
    return jsonify(dados), 200

@master_bp.route("/api/master/codigos", methods=["POST"])
@master_required
def api_master_gerar_codigo():
    dados = request.get_json(silent=True) or {}
    novo = gerar_codigo_ativacao(observacao=dados.get("observacao"))
    novo["criado_em"] = novo["criado_em"].isoformat() if novo.get("criado_em") else None
    return jsonify({"mensagem": "Código de ativação gerado!", "codigo": novo}), 201

@master_bp.route("/api/master/codigos/<int:codigo_id>/revogar", methods=["PATCH"])
@master_required
def api_master_revogar_codigo(codigo_id):
    try:
        reg = revogar_codigo_ativacao(codigo_id)
        return jsonify({"mensagem": f"Código {reg['codigo']} revogado."}), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400

@master_bp.route("/api/master/empresas/<int:empresa_id>/status", methods=["PATCH"])
@master_required
def api_master_status_empresa(empresa_id):
    dados = request.get_json(silent=True) or {}
    if "ativo" not in dados:
        return jsonify({"erro": "Informe o campo 'ativo'."}), 400
    try:
        emp = alternar_status_empresa(empresa_id, dados.get("ativo"))
        estado = "reativada" if emp["ativo"] else "suspensa"
        return jsonify({"mensagem": f"Empresa '{emp['nome_empresa']}' {estado}."}), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
