from functools import wraps
from flask import session, g, jsonify, redirect, url_for, request
from services.usuario import buscar_usuario_ativo_por_id

def carregar_usuario_logado():
    g.usuario = None
    usuario_id = session.get("usuario_id")
    empresa_id = session.get("empresa_id")
    tenant_db_url = session.get("tenant_db_url")

    if usuario_id and empresa_id and tenant_db_url:
        usuario = buscar_usuario_ativo_por_id(
            usuario_id=usuario_id,
            empresa_id=empresa_id,
            tenant_db_url=tenant_db_url,
        )
        if usuario:
            usuario["empresa_id"] = empresa_id
            usuario["nome_empresa"] = session.get("nome_empresa")
            g.usuario = usuario
        else:
            session.clear()

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if getattr(g, "usuario", None) is None:
            if request.path.startswith("/api/"):
                return jsonify({"erro": "Autenticação necessária."}), 401
            return redirect(url_for("auth.login_page"))
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if getattr(g, "usuario", None) is None:
            return jsonify({"erro": "Autenticação necessária."}), 401
        if g.usuario.get("perfil") != "administrador":
            return jsonify({"erro": "Acesso restrito a administradores."}), 403
        return f(*args, **kwargs)
    return decorated
