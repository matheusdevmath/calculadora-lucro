const ProdutosModule = {
    listaCompleta: [],
    filtroStatus: "todos",
    termoBusca: "",
    modoVisualizacao: "cards",
    produtoEditandoId: null,
    arquivoSelecionado: null,
    removerImagemAtual: false,
    renderizadoBase: false,

    montarEstruturaBase() {
        const container = document.getElementById("view-produtos");
        if (!container || this.renderizadoBase) return;

        const ehAdmin = App.usuario?.perfil === "administrador";

        container.innerHTML = `
            <div class="produtos-header">
                <div class="produtos-title-group">
                    <div class="page-badge-icon" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                        </svg>
                    </div>
                    <div>
                        <h2 class="greeting-title">Produtos</h2>
                        <p class="greeting-sub">Gerencie seu catálogo de produtos, custos e preços</p>
                    </div>
                </div>

                <div class="produtos-actions-top">
                    <div class="stat-pill-box">
                        <div>
                            <span>Total de produtos</span>
                            <strong id="prod-total-contador">0</strong>
                        </div>
                    </div>
                    ${ehAdmin ? `
                        <button type="button" id="btn-novo-produto" class="btn btn-primary btn-shine">
                            <span>+ Cadastrar Produto</span>
                        </button>
                    ` : ""}
                </div>
            </div>

            <div class="produtos-toolbar">
                <div class="search-input-wrap">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input type="text" id="input-busca-produto" class="form-input" placeholder="Buscar produto por nome...">
                </div>

                <div class="toolbar-controls">
                    <div class="segmented-control" role="tablist">
                        <button type="button" class="seg-btn ativo" data-prod-filtro="todos">Todos</button>
                        <button type="button" class="seg-btn" data-prod-filtro="ativos">Ativos</button>
                        <button type="button" class="seg-btn" data-prod-filtro="inativos">Inativos</button>
                    </div>

                    <div class="segmented-control">
                        <button type="button" class="seg-btn ativo" data-prod-modo="cards" title="Visualizar em cartões">Cards</button>
                        <button type="button" class="seg-btn" data-prod-modo="lista" title="Visualizar em lista">Lista</button>
                    </div>
                </div>
            </div>

            <div id="produtos-conteudo-lista"></div>

            <!-- MODAL DE CADASTRO / EDIÇÃO DE PRODUTO -->
            <div id="modal-produto" class="modal-produto-backdrop" role="dialog" aria-modal="true">
                <div class="modal-produto-card">
                    <div class="panel-header">
                        <h3 id="modal-prod-titulo" class="panel-title">Cadastrar Produto</h3>
                        <button type="button" id="btn-fechar-modal-prod" class="btn-icon" aria-label="Fechar">✕</button>
                    </div>

                    <form id="form-produto" novalidate>
                        <input type="file" id="prod-input-imagem" accept="image/png,image/jpeg,image/webp" style="display:none;">

                        <div id="prod-dropzone" class="upload-dropzone">
                            <div id="prod-upload-placeholder">
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" style="margin-bottom:6px;">
                                    <rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline>
                                </svg>
                                <div style="font-size:0.88rem;font-weight:600;">Clique para enviar uma imagem</div>
                                <div style="font-size:0.76rem;color:var(--text-muted);margin-top:2px;">ou arraste e solte aqui (PNG, JPG ou WEBP)</div>
                            </div>

                            <div id="prod-preview-wrap" class="upload-preview-wrap">
                                <img id="prod-preview-img" class="upload-preview-img" src="" alt="Pré-visualização">
                                <div style="display:flex;gap:8px;">
                                    <button type="button" id="btn-trocar-img" class="btn btn-secondary" style="padding:5px 10px;font-size:0.78rem;">Trocar foto</button>
                                    <button type="button" id="btn-remover-img" class="btn btn-danger" style="padding:5px 10px;font-size:0.78rem;">Remover</button>
                                </div>
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="prod-nome" class="form-label">Nome do Produto</label>
                            <input type="text" id="prod-nome" class="form-input" placeholder="Ex: Hambúrguer Especial" required>
                        </div>

                        <div class="form-row-2">
                            <div class="form-group">
                                <label for="prod-custo" class="form-label">Custo de Produção (R$)</label>
                                <input type="text" id="prod-custo" class="form-input" placeholder="0,00" inputmode="decimal" required>
                            </div>
                            <div class="form-group">
                                <label for="prod-preco" class="form-label">Preço de Venda (R$)</label>
                                <input type="text" id="prod-preco" class="form-input" placeholder="0,00" inputmode="decimal" required>
                            </div>
                        </div>

                        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
                            <button type="button" id="btn-cancelar-prod" class="btn btn-secondary">Cancelar</button>
                            <button type="submit" id="btn-salvar-prod" class="btn btn-primary btn-shine">
                                <span id="btn-salvar-prod-conteudo" style="display:inline-flex;align-items:center;gap:8px;">Salvar Produto</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        this.vincularEventos();
        this.renderizadoBase = true;
    },
    vincularEventos() {
        document.getElementById("btn-novo-produto")?.addEventListener("click", () => this.abrirModalCadastro());
        document.getElementById("btn-fechar-modal-prod")?.addEventListener("click", () => this.fecharModal());
        document.getElementById("btn-cancelar-prod")?.addEventListener("click", () => this.fecharModal());

        document.getElementById("modal-produto")?.addEventListener("click", (e) => {
            if (e.target.id === "modal-produto") this.fecharModal();
        });

        let timerBusca = null;
        document.getElementById("input-busca-produto")?.addEventListener("input", (e) => {
            clearTimeout(timerBusca);
            const grid = document.querySelector(".produtos-grid");
            if (grid) grid.classList.add("atualizando");
            timerBusca = setTimeout(() => {
                this.termoBusca = e.target.value.trim().toLowerCase();
                this.renderizarListaFiltrada();
            }, 160);
        });

        document.querySelectorAll("[data-prod-filtro]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-prod-filtro]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.filtroStatus = btn.dataset.prodFiltro;
                this.renderizarListaFiltrada();
            });
        });

        document.querySelectorAll("[data-prod-modo]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-prod-modo]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.modoVisualizacao = btn.dataset.prodModo;
                this.renderizarListaFiltrada();
            });
        });

        const dropzone = document.getElementById("prod-dropzone");
        const inputImg = document.getElementById("prod-input-imagem");

        dropzone?.addEventListener("click", (e) => {
            if (e.target.id === "btn-remover-img") return;
            inputImg.click();
        });

        document.getElementById("btn-trocar-img")?.addEventListener("click", (e) => {
            e.stopPropagation();
            inputImg.click();
        });

        document.getElementById("btn-remover-img")?.addEventListener("click", (e) => {
            e.stopPropagation();
            this.arquivoSelecionado = null;
            this.removerImagemAtual = true;
            inputImg.value = "";
            this.exibirPreviewImagem(null);
        });

        inputImg?.addEventListener("change", (e) => {
            const file = e.target.files?.[0];
            if (file) this.selecionarArquivoImagem(file);
        });

        dropzone?.addEventListener("dragover", (e) => {
            e.preventDefault();
            dropzone.classList.add("dragover");
        });

        dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));

        dropzone?.addEventListener("drop", (e) => {
            e.preventDefault();
            dropzone.classList.remove("dragover");
            const file = e.dataTransfer?.files?.[0];
            if (file) this.selecionarArquivoImagem(file);
        });

        document.getElementById("form-produto")?.addEventListener("submit", (e) => this.salvarProduto(e));
    },

    selecionarArquivoImagem(file) {
        this.arquivoSelecionado = file;
        this.removerImagemAtual = false;
        const urlTemporaria = URL.createObjectURL(file);
        this.exibirPreviewImagem(urlTemporaria);
    },

    exibirPreviewImagem(src) {
        const placeholder = document.getElementById("prod-upload-placeholder");
        const previewWrap = document.getElementById("prod-preview-wrap");
        const previewImg = document.getElementById("prod-preview-img");

        if (src) {
            placeholder.style.display = "none";
            previewImg.src = src;
            previewWrap.classList.remove("visivel");
            void previewWrap.offsetWidth;
            previewWrap.classList.add("visivel");
        } else {
            previewWrap.classList.remove("visivel");
            previewImg.src = "";
            placeholder.style.display = "block";
        }
    },

    abrirModalCadastro() {
        this.produtoEditandoId = null;
        this.arquivoSelecionado = null;
        this.removerImagemAtual = false;

        document.getElementById("modal-prod-titulo").textContent = "Cadastrar Produto";
        document.getElementById("prod-nome").value = "";
        document.getElementById("prod-custo").value = "";
        document.getElementById("prod-preco").value = "";
        document.getElementById("prod-input-imagem").value = "";
        this.exibirPreviewImagem(null);

        const modal = document.getElementById("modal-produto");
        modal.classList.add("aberto");
        setTimeout(() => document.getElementById("prod-nome").focus(), 100);
    },

    abrirModalEdicao(produtoId) {
        const prod = this.listaCompleta.find((p) => p.id === produtoId);
        if (!prod) return;

        this.produtoEditandoId = prod.id;
        this.arquivoSelecionado = null;
        this.removerImagemAtual = false;

        document.getElementById("modal-prod-titulo").textContent = "Editar Produto";
        const campoNome = document.getElementById("prod-nome");
        const campoCusto = document.getElementById("prod-custo");
        const campoPreco = document.getElementById("prod-preco");

        campoNome.value = prod.nome;
        campoCusto.value = prod.custo_producao.replace(".", ",");
        campoPreco.value = prod.preco_venda.replace(".", ",");
        document.getElementById("prod-input-imagem").value = "";

        this.exibirPreviewImagem(prod.imagem_url || null);

        const modal = document.getElementById("modal-produto");
        modal.classList.add("aberto");

        [campoNome, campoCusto, campoPreco].forEach((el) => {
            el.classList.remove("preenchido-pulse");
            void el.offsetWidth;
            el.classList.add("preenchido-pulse");
        });
    },

    fecharModal() {
        document.getElementById("modal-produto")?.classList.remove("aberto");
    },
    async salvarProduto(e) {
        e.preventDefault();
        const btn = document.getElementById("btn-salvar-prod");
        const btnConteudo = document.getElementById("btn-salvar-prod-conteudo");

        const nome = document.getElementById("prod-nome").value.trim();
        const custo = document.getElementById("prod-custo").value.trim();
        const preco = document.getElementById("prod-preco").value.trim();

        if (!nome || !custo || !preco) {
            App.mostrarToast("Preencha nome, custo de produção e preço de venda.", "alerta");
            return;
        }

        const formData = new FormData();
        formData.append("nome", nome);
        formData.append("custo_producao", custo);
        formData.append("preco_venda", preco);
        if (this.arquivoSelecionado) {
            formData.append("imagem", this.arquivoSelecionado);
        }
        if (this.removerImagemAtual) {
            formData.append("remover_imagem", "true");
        }

        btn.disabled = true;
        btnConteudo.innerHTML = '<span class="spinner"></span> <span>Salvando...</span>';

        try {
            const url = this.produtoEditandoId
                ? `/api/produtos/${this.produtoEditandoId}`
                : "/api/produtos";

            const resp = await fetch(url, { method: "POST", body: formData });
            const dados = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(dados.erro || "Erro ao salvar produto.");

            btnConteudo.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
                <span>Concluído!</span>
            `;
            App.mostrarToast(dados.mensagem || "Produto salvo com sucesso!");

            await this.carregarProdutos();
            setTimeout(() => {
                this.fecharModal();
                btn.disabled = false;
                btnConteudo.textContent = "Salvar Produto";
            }, 420);
        } catch (err) {
            App.mostrarToast(err.message, "erro");
            btn.disabled = false;
            btnConteudo.textContent = "Salvar Produto";
        }
    },

    async alternarStatus(produtoId, novoAtivo) {
        try {
            const resp = await App.apiFetch(`/api/produtos/${produtoId}/status`, {
                method: "PATCH",
                body: JSON.stringify({ ativo: novoAtivo })
            });
            App.mostrarToast(resp.mensagem || "Status atualizado.");
            await this.carregarProdutos();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    async carregarProdutos() {
        this.montarEstruturaBase();
        const container = document.getElementById("produtos-conteudo-lista");
        if (container && this.listaCompleta.length === 0) {
            container.innerHTML = `
                <div class="produtos-grid">
                    <div class="skeleton" style="height:250px;"></div>
                    <div class="skeleton" style="height:250px;"></div>
                    <div class="skeleton" style="height:250px;"></div>
                    <div class="skeleton" style="height:250px;"></div>
                </div>
            `;
        }

        try {
            const resp = await App.apiFetch("/api/produtos");
            this.listaCompleta = resp.produtos || [];
            document.getElementById("prod-total-contador").textContent = this.listaCompleta.length;
            this.renderizarListaFiltrada();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    renderizarListaFiltrada() {
        const container = document.getElementById("produtos-conteudo-lista");
        if (!container) return;

        const filtrados = this.listaCompleta.filter((p) => {
            if (this.filtroStatus === "ativos" && !p.ativo) return false;
            if (this.filtroStatus === "inativos" && p.ativo) return false;
            if (this.termoBusca && !p.nome.toLowerCase().includes(this.termoBusca)) return false;
            return true;
        });

        if (filtrados.length === 0) {
            container.innerHTML = `
                <div class="empty-state-box">
                    <strong style="font-size:1rem;margin-bottom:4px;">Nenhum produto encontrado</strong>
                    <p style="font-size:0.85rem;color:var(--text-secondary);">Cadastre um produto ou ajuste os filtros de busca.</p>
                </div>
            `;
            return;
        }

        const ehAdmin = App.usuario?.perfil === "administrador";

        if (this.modoVisualizacao === "lista") {
            container.innerHTML = `
                <div class="produtos-table-wrap">
                    <table class="produtos-table">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Custo</th>
                                <th>Preço de Venda</th>
                                <th>Lucro Unit.</th>
                                <th>Status</th>
                                ${ehAdmin ? "<th>Ações</th>" : ""}
                            </tr>
                        </thead>
                        <tbody>
                            ${filtrados.map((p) => {
                                const lucroUnit = Number(p.preco_venda) - Number(p.custo_producao);
                                return `
                                    <tr class="${p.ativo ? "" : "linha-inativa"}">
                                        <td><strong>${p.nome}</strong></td>
                                        <td>${App.formatarMoeda(p.custo_producao)}</td>
                                        <td style="color:var(--accent);font-weight:600;">${App.formatarMoeda(p.preco_venda)}</td>
                                        <td>${App.formatarMoeda(lucroUnit)}</td>
                                        <td><span class="produto-status-badge ${p.ativo ? "ativo" : "inativo"}" style="position:static;">${p.ativo ? "Ativo" : "Inativo"}</span></td>
                                        ${ehAdmin ? `
                                            <td>
                                                <div style="display:flex;gap:8px;">
                                                    <button type="button" class="btn btn-secondary" style="padding:6px 10px;font-size:0.8rem;" onclick="ProdutosModule.abrirModalEdicao(${p.id})">Editar</button>
                                                    <button type="button" class="btn ${p.ativo ? "btn-danger" : "btn-primary"}" style="padding:6px 10px;font-size:0.8rem;" onclick="ProdutosModule.alternarStatus(${p.id}, ${!p.ativo})">
                                                        ${p.ativo ? "Desativar" : "Ativar"}
                                                    </button>
                                                </div>
                                            </td>
                                        ` : ""}
                                    </tr>
                                `;
                            }).join("")}
                        </tbody>
                    </table>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="produtos-grid">
                ${filtrados.map((p, idx) => {
                    const thumbHtml = p.imagem_url
                        ? `<img src="${p.imagem_url}" alt="${p.nome}">`
                        : `<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.6"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>`;

                    return `
                        <article class="produto-card ${p.ativo ? "" : "inativo"}" style="animation-delay:${idx * 45}ms;">
                            <span class="produto-status-badge ${p.ativo ? "ativo" : "inativo"}">${p.ativo ? "Ativo" : "Inativo"}</span>
                            <div class="produto-thumb">${thumbHtml}</div>
                            <h3 class="produto-nome">${p.nome}</h3>
                            <div class="produto-preco">${App.formatarMoeda(p.preco_venda)}</div>
                            <div class="produto-custo-info">Custo: ${App.formatarMoeda(p.custo_producao)}</div>
                            ${ehAdmin ? `
                                <div class="produto-card-actions">
                                    <button type="button" class="btn btn-secondary" onclick="ProdutosModule.abrirModalEdicao(${p.id})">Editar</button>
                                    <button type="button" class="btn ${p.ativo ? "btn-danger" : "btn-primary"}" onclick="ProdutosModule.alternarStatus(${p.id}, ${!p.ativo})">
                                        ${p.ativo ? "Desativar" : "Ativar"}
                                    </button>
                                </div>
                            ` : ""}
                        </article>
                    `;
                }).join("")}
            </div>
        `;
    }
};

window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "produtos") ProdutosModule.carregarProdutos();
});
