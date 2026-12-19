from flask import Blueprint, request, session, jsonify, redirect, url_for, g, render_template
from services.usuario import autenticar_usuario
from services.master import registrar_empresa_com_codigo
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
        return jsonify({"erro": "E-mail ou senha inválidos, conta desativada ou empresa suspensa."}), 401

    session.clear()
    session["usuario_id"] = usuario["id"]
    session["empresa_id"] = usuario["empresa_id"]
    session["nome_empresa"] = usuario["nome_empresa"]
    session["tenant_db_url"] = usuario["tenant_db_url"]
    session.permanent = True

    dados_seguros = {k: v for k, v in usuario.items() if k != "tenant_db_url"}
    return jsonify({"mensagem": "Login realizado com sucesso.", "usuario": dados_seguros}), 200

@auth_bp.route("/api/auth/ativar-empresa", methods=["POST"])
def api_ativar_empresa():
    dados = request.get_json(silent=True) or {}
    try:
        resultado = registrar_empresa_com_codigo(
            codigo_str=dados.get("codigo"),
            nome_empresa=dados.get("nome_empresa"),
            nome_admin=dados.get("nome"),
            email_admin=dados.get("email"),
            senha_admin=dados.get("senha"),
        )
        empresa = resultado["empresa"]
        usuario = resultado["usuario"]

        session.clear()
        session["usuario_id"] = usuario["id"]
        session["empresa_id"] = empresa["id"]
        session["nome_empresa"] = empresa["nome_empresa"]
        session["tenant_db_url"] = empresa["database_url"]
        session.permanent = True

        return jsonify({
            "mensagem": f"Empresa '{empresa['nome_empresa']}' ativada com sucesso!",
            "usuario": {
                "id": usuario["id"],
                "nome": usuario["nome"],
                "email": usuario["email"],
                "perfil": usuario["perfil"],
                "empresa_id": empresa["id"],
                "nome_empresa": empresa["nome_empresa"],
            },
        }), 201
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except Exception as exc:
        return jsonify({"erro": f"Falha ao provisionar ambiente da empresa: {str(exc)}"}), 500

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
