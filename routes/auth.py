from flask import Blueprint, request, session, jsonify, redirect, url_for, g, render_template
from services.usuario import autenticar_usuario
from services.auditoria import registrar_auditoria
from database import get_db_cursor
from routes.decorators import login_required

auth_bp = Blueprint("auth", __name__)

@auth_bp.route("/login", methods=["GET"])
def login_page():
    if getattr(g, "usuario", None):
        return redirect(url_for("dashboard_placeholder"))
    return render_template("login.html")

@auth_bp.route("/api/auth/login", methods=["POST"])
def api_login():
    dados = request.get_json(silent=True) or request.form
    email = dados.get("email")
    senha = dados.get("senha")

    usuario = autenticar_usuario(email, senha)
    if not usuario:
        return jsonify({"erro": "E-mail ou senha inválidos, ou conta desativada."}), 401

    session.clear()
    session["usuario_id"] = usuario["id"]
    session.permanent = True

    return jsonify({"mensagem": "Login realizado com sucesso.", "usuario": usuario}), 200

@auth_bp.route("/api/auth/logout", methods=["POST"])
@login_required
def api_logout():
    usuario_id = g.usuario["id"]
    with get_db_cursor(commit=True) as cur:
        registrar_auditoria(
            cur=cur,
            usuario_id=usuario_id,
            acao="LOGOUT",
            entidade="usuarios",
            registro_id=usuario_id,
            descricao="Logout realizado pelo usuário.",
        )
    session.clear()
    return jsonify({"mensagem": "Sessão encerrada com sucesso."}), 200

@auth_bp.route("/api/auth/me", methods=["GET"])
@login_required
def api_me():
    return jsonify({"usuario": g.usuario}), 200
