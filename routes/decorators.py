from functools import wraps
from flask import session, jsonify, request, redirect, url_for, g
from services.usuario import buscar_usuario_ativo_por_id


def carregar_usuario_logado():
    g.usuario = None
    usuario_id = session.get("usuario_id")
    if usuario_id:
        usuario = buscar_usuario_ativo_por_id(usuario_id)
        if usuario:
            g.usuario = usuario
        else:
            session.clear()


def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not getattr(g, "usuario", None):
            if request.path.startswith("/api/") or request.is_json:
                return jsonify({"erro": "Autenticação necessária."}), 401
            return redirect(url_for("auth.login_page"))
        return f(*args, **kwargs)

    return decorated_function


def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not getattr(g, "usuario", None):
            if request.path.startswith("/api/") or request.is_json:
                return jsonify({"erro": "Autenticação necessária."}), 401
            return redirect(url_for("auth.login_page"))

        if g.usuario["perfil"] != "administrador":
            if request.path.startswith("/api/") or request.is_json:
                return jsonify({"erro": "Acesso restrito a administradores."}), 403
            return "Acesso negado: área restrita a administradores.", 403

        return f(*args, **kwargs)

    return decorated_function
