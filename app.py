import os
from datetime import timedelta
import click
from flask import Flask, jsonify, render_template, send_from_directory
from dotenv import load_dotenv
from database import get_db_cursor
from routes.decorators import carregar_usuario_logado, login_required
from routes.auth import auth_bp
from routes.admin import admin_bp
from routes.produtos import produtos_bp
from routes.periodos import periodos_bp
from routes.vendas import vendas_bp
from routes.relatorios import relatorios_bp
from services.usuario import criar_usuario
from routes.master import master_bp
from flask_cors import CORS

load_dotenv()

def create_app():
    app = Flask(__name__)
    is_prod = os.getenv("FLASK_ENV") == "production"

    app.config["SECRET_KEY"] = os.getenv("SECRET_KEY")
    if not app.config["SECRET_KEY"] and is_prod:
        raise RuntimeError("SECRET_KEY obrigatória em produção.")

    app.register_blueprint(master_bp)

    app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(hours=12)
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.config["SESSION_COOKIE_SECURE"] = is_prod

    CORS(
        app,
        supports_credentials=True,
        origins=[
            "http://localhost",
            "https://localhost",
            "capacitor://localhost",
            "http://127.0.0.1:5000",
            "http://localhost:5000",
            os.getenv("FRONTEND_ORIGIN", ""),
        ],
    )

    app.before_request(carregar_usuario_logado)

    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(produtos_bp)
    app.register_blueprint(periodos_bp)
    app.register_blueprint(vendas_bp)
    app.register_blueprint(relatorios_bp)

    @app.route("/health")
    def health_check():
        try:
            with get_db_cursor() as cur:
                cur.execute("SELECT current_user AS usuario, current_database() AS banco;")
                info = cur.fetchone()
            return jsonify({
                "status": "ok",
                "usuario_banco": info["usuario"],
                "banco": info["banco"],
            }), 200
        except Exception as exc:
            return jsonify({"status": "erro", "detalhe": str(exc)}), 500

    @app.route("/")
    @login_required
    def dashboard_placeholder():
        return render_template("index.html")

    @app.cli.command("criar-admin")
    @click.option("--nome", prompt="Nome do administrador", help="Nome completo")
    @click.option("--email", prompt="E-mail", help="E-mail de login")
    @click.option("--senha", prompt=True, hide_input=True, confirmation_prompt=True, help="Senha (mín. 6 caracteres)")
    def comando_criar_admin(nome, email, senha):
        """Cria o primeiro usuário administrador pelo terminal."""
        try:
            admin = criar_usuario(
                nome=nome,
                email=email,
                senha=senha,
                perfil="administrador",
                criado_por_id=None,
                origem="cli",
            )
            click.echo(f"Administrador '{admin['nome']}' ({admin['email']}) criado com sucesso! ID: {admin['id']}")
        except Exception as exc:
            click.echo(f"Erro ao criar administrador: {exc}", err=True)

    @app.route("/sw.js")
    def service_worker():
        resp = send_from_directory(app.static_folder, "sw.js")
        resp.headers["Content-Type"] = "application/javascript"
        resp.headers["Service-Worker-Allowed"] = "/"
        return resp
            

    return app

    @app.route("/manifest.json")
    def manifest_file():
        resp = send_from_directory(app.static_folder, "manifest.json")
        resp.headers["Content-Type"] = "application/manifest+json"
        return resp


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
