import os
import uuid
from flask import Blueprint, request, jsonify, g, current_app, url_for
from routes.decorators import login_required, admin_required
from services.produtos import (
    listar_produtos,
    buscar_produto_por_id,
    criar_produto,
    atualizar_produto,
    alterar_status_produto,
)

produtos_bp = Blueprint("produtos", __name__, url_prefix="/api/produtos")

EXTENSOES_PERMITIDAS = {"png", "jpg", "jpeg", "webp"}

def _salvar_imagem_upload(arquivo):
    if not arquivo or not arquivo.filename:
        return None
    ext = arquivo.filename.rsplit(".", 1)[-1].lower() if "." in arquivo.filename else ""
    if ext not in EXTENSOES_PERMITIDAS:
        raise ValueError("Formato de imagem inválido. Use PNG, JPG, JPEG ou WEBP.")

    pasta_destino = os.path.join(current_app.root_path, "static", "uploads", "produtos")
    os.makedirs(pasta_destino, exist_ok=True)

    nome_arquivo = f"{uuid.uuid4().hex}.{ext}"
    caminho_completo = os.path.join(pasta_destino, nome_arquivo)
    arquivo.save(caminho_completo)

    return url_for("static", filename=f"uploads/produtos/{nome_arquivo}")

def _serializar_produto(p):
    return {
        "id": p["id"],
        "nome": p["nome"],
        "custo_producao": f"{p['custo_producao']:.2f}",
        "preco_venda": f"{p['preco_venda']:.2f}",
        "imagem_url": p.get("imagem_url"),
        "ativo": p["ativo"],
        "criado_em": p["criado_em"].isoformat() if p.get("criado_em") else None,
        "atualizado_em": p["atualizado_em"].isoformat() if p.get("atualizado_em") else None,
        "criado_por_nome": p.get("criado_por_nome"),
    }

@produtos_bp.route("", methods=["GET"])
@login_required
def get_produtos():
    apenas_ativos = request.args.get("ativos") == "1"
    produtos = listar_produtos(apenas_ativos=apenas_ativos)
    return jsonify({"produtos": [_serializar_produto(p) for p in produtos]}), 200

@produtos_bp.route("/<int:produto_id>", methods=["GET"])
@login_required
def get_produto_detalhe(produto_id):
    produto = buscar_produto_por_id(produto_id)
    if not produto:
        return jsonify({"erro": "Produto não encontrado."}), 404
    return jsonify({"produto": _serializar_produto(produto)}), 200

@produtos_bp.route("", methods=["POST"])
@admin_required
def post_produto():
    dados = request.form if request.form else (request.get_json(silent=True) or {})
    arquivo_img = request.files.get("imagem")
    try:
        imagem_url = _salvar_imagem_upload(arquivo_img)
        novo = criar_produto(
            nome=dados.get("nome"),
            custo_producao=dados.get("custo_producao"),
            preco_venda=dados.get("preco_venda"),
            usuario_id=g.usuario["id"],
            imagem_url=imagem_url,
        )
        return jsonify({
            "mensagem": "Produto cadastrado com sucesso.",
            "produto": _serializar_produto(novo),
        }), 201
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400

@produtos_bp.route("/<int:produto_id>", methods=["PUT", "POST"])
@admin_required
def put_produto(produto_id):
    dados = request.form if request.form else (request.get_json(silent=True) or {})
    arquivo_img = request.files.get("imagem")
    remover_imagem = str(dados.get("remover_imagem", "")).lower() == "true"

    try:
        nova_imagem_url = _salvar_imagem_upload(arquivo_img)
        if remover_imagem:
            manter_imagem = False
            imagem_final = None
        elif nova_imagem_url:
            manter_imagem = False
            imagem_final = nova_imagem_url
        else:
            manter_imagem = True
            imagem_final = None

        atualizado = atualizar_produto(
            produto_id=produto_id,
            nome=dados.get("nome"),
            custo_producao=dados.get("custo_producao"),
            preco_venda=dados.get("preco_venda"),
            usuario_id=g.usuario["id"],
            imagem_url=imagem_final,
            manter_imagem=manter_imagem,
        )
        return jsonify({
            "mensagem": "Produto atualizado com sucesso.",
            "produto": _serializar_produto(atualizado),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400

@produtos_bp.route("/<int:produto_id>/status", methods=["PATCH"])
@admin_required
def patch_status_produto(produto_id):
    dados = request.get_json(silent=True) or {}
    if "ativo" not in dados:
        return jsonify({"erro": "Informe o campo 'ativo' (true ou false)."}), 400

    try:
        atualizado = alterar_status_produto(
            produto_id=produto_id,
            ativo=dados.get("ativo"),
            usuario_id=g.usuario["id"],
        )
        return jsonify({
            "mensagem": "Status do produto atualizado.",
            "produto": _serializar_produto(atualizado),
        }), 200
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
