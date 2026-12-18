from flask import Blueprint, request, jsonify
from routes.decorators import login_required, admin_required
from services.relatorios import (
    obter_dashboard_diario,
    obter_dashboard_periodo,
    listar_auditoria,
)

relatorios_bp = Blueprint("relatorios", __name__, url_prefix="/api")


@relatorios_bp.route("/relatorios/dia/<int:venda_id>", methods=["GET"])
@login_required
def get_dashboard_dia(venda_id):
    dados = obter_dashboard_diario(venda_id)
    if not dados:
        return jsonify({"erro": "Dia de venda não encontrado."}), 404
    return jsonify({"dashboard": dados}), 200


@relatorios_bp.route("/relatorios/periodo/<int:periodo_id>", methods=["GET"])
@login_required
def get_dashboard_periodo(periodo_id):
    dados = obter_dashboard_periodo(periodo_id)
    if not dados:
        return jsonify({"erro": "Período não encontrado."}), 404
    return jsonify({"dashboard": dados}), 200


@relatorios_bp.route("/admin/auditoria", methods=["GET"])
@admin_required
def get_auditoria():
    limite = request.args.get("limite", 100)
    entidade = request.args.get("entidade")
    registros = listar_auditoria(limite=limite, entidade=entidade)

    saida = []
    for r in registros:
        saida.append({
            "id": r["id"],
            "acao": r["acao"],
            "entidade": r["entidade"],
            "registro_id": r["registro_id"],
            "origem": r["origem"],
            "descricao": r["descricao"],
            "dados_anteriores": r["dados_anteriores"],
            "dados_novos": r["dados_novos"],
            "criado_em": r["criado_em"].isoformat() if r.get("criado_em") else None,
            "usuario_nome": r["usuario_nome"] or "Sistema / CLI",
            "usuario_email": r["usuario_email"],
        })

    return jsonify({"auditoria": saida}), 200

