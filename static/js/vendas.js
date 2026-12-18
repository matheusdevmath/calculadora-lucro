const VendasModule = {
    produtosAtivos: [],
    diasPeriodo: [],
    detalheAtual: null,
    termoBusca: "",
    ultimoItemAdicionadoId: null,
    ultimoItemAlteradoId: null,
    renderizadoBase: false,

    montarEstruturaBase() {
        const container = document.getElementById("view-vendas");
        if (!container || this.renderizadoBase) return;

        const hojeIso = new Date().toISOString().split("T")[0];

        container.innerHTML = `
            <div class="vendas-header">
                <div class="vendas-title-group">
                    <div class="page-badge-icon" aria-hidden="true">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                    </div>
                    <div>
                        <h2 class="greeting-title">Lançamento de Vendas</h2>
                        <p class="greeting-sub">Selecione o dia de funcionamento e clique nos produtos vendidos</p>
                    </div>
                </div>

                <div class="vendas-controles-dia">
                    <div id="vendas-dia-pill" class="dia-status-pill aberto" style="display:none;">
                        <span class="dia-pulse-dot"></span>
                        <span id="vendas-dia-status-texto">Dia Aberto</span>
                    </div>

                    <select id="vendas-select-dia" class="form-input" style="padding:8px 12px;width:auto;min-width:190px;">
                        <option value="">Carregando dias...</option>
                    </select>

                    <div style="display:inline-flex;align-items:center;gap:6px;">
                        <input type="date" id="vendas-nova-data" class="form-input" value="${hojeIso}" style="padding:7px 10px;width:auto;">
                        <button type="button" id="btn-abrir-novo-dia" class="btn btn-secondary" style="padding:8px 12px;">
                            Abrir Dia
                        </button>
                    </div>
                </div>
            </div>

            <div id="vendas-area-principal"></div>
        `;

        this.vincularEventosBase();
        this.renderizadoBase = true;
    },

    vincularEventosBase() {
        document.getElementById("vendas-select-dia")?.addEventListener("change", async (e) => {
            const vendaId = e.target.value;
            if (vendaId) await this.carregarDetalheDia(Number(vendaId));
        });

        document.getElementById("btn-abrir-novo-dia")?.addEventListener("click", async () => {
            const dataVal = document.getElementById("vendas-nova-data")?.value;
            if (!dataVal) {
                App.mostrarToast("Selecione uma data válida.", "alerta");
                return;
            }
            try {
                const resp = await App.apiFetch("/api/vendas/dia", {
                    method: "POST",
                    body: JSON.stringify({ data_venda: dataVal })
                });
                App.mostrarToast(resp.mensagem || "Dia carregado!");
                this.detalheAtual = resp.detalhe;
                await this.atualizarSelectDias(resp.detalhe.venda.id);
                this.renderizarAreaPrincipal();
            } catch (err) {
                App.mostrarToast(err.message, "erro");
            }
        });
    },

    async inicializarTela() {
        this.montarEstruturaBase();

        if (!App.periodoAtivo) {
            document.getElementById("vendas-dia-pill").style.display = "none";
            document.getElementById("vendas-area-principal").innerHTML = `
                <div class="empty-state-box" style="min-height:260px;">
                    <strong style="font-size:1.05rem;margin-bottom:6px;">Nenhum período aberto no momento</strong>
                    <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:16px;">
                        Para lançar vendas diárias, primeiro é necessário iniciar um ciclo de apuração na aba Períodos.
                    </p>
                    <button type="button" class="btn btn-primary btn-shine" onclick="App.navegarPara('periodos')">
                        Ir para Períodos
                    </button>
                </div>
            `;
            return;
        }

        try {
            const resProd = await App.apiFetch("/api/produtos?ativos=1");
            this.produtosAtivos = resProd.produtos || [];

            await this.atualizarSelectDias(this.detalheAtual?.venda?.id || null);

            if (this.diasPeriodo.length > 0) {
                const idAlvo = this.detalheAtual?.venda?.id || this.diasPeriodo[0].id;
                await this.carregarDetalheDia(idAlvo);
            } else {
                this.detalheAtual = null;
                this.renderizarAreaPrincipal();
            }
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    async atualizarSelectDias(selecionarId = null) {
        if (!App.periodoAtivo) return;
        const resDias = await App.apiFetch(`/api/vendas/periodo/${App.periodoAtivo.id}`);
        this.diasPeriodo = resDias.dias || [];

        const select = document.getElementById("vendas-select-dia");
        if (!select) return;
        select.innerHTML = "";

        if (this.diasPeriodo.length === 0) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "Nenhum dia aberto ainda";
            select.appendChild(opt);
            return;
        }

        this.diasPeriodo.forEach((d) => {
            const opt = document.createElement("option");
            opt.value = d.id;
            const rotuloStatus = d.status === "fechado" ? "Fechado" : (d.status === "reaberto_admin" ? "Edição Admin" : "Aberto");
            opt.textContent = `${App.formatarDataBR(d.data_venda)} • ${rotuloStatus}`;
            select.appendChild(opt);
        });

        if (selecionarId) select.value = String(selecionarId);
    },

    async carregarDetalheDia(vendaId) {
        try {
            const resp = await App.apiFetch(`/api/vendas/${vendaId}`);
            this.detalheAtual = resp.detalhe;
            this.renderizarAreaPrincipal();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },
    renderizarAreaPrincipal() {
        const area = document.getElementById("vendas-area-principal");
        const pill = document.getElementById("vendas-dia-pill");
        const pillTxt = document.getElementById("vendas-dia-status-texto");
        if (!area) return;

        if (!this.detalheAtual) {
            pill.style.display = "none";
            area.innerHTML = [
                '<div class="empty-state-box" style="min-height:250px;">',
                '  <strong style="font-size:1rem;margin-bottom:6px;">Selecione uma data acima e clique em "Abrir Dia"</strong>',
                '  <p style="font-size:0.85rem;color:var(--text-secondary);">Você poderá lançar as quantidades vendidas de cada produto ativo ao longo do dia.</p>',
                '</div>'
            ].join("");
            return;
        }

        const venda = this.detalheAtual.venda;
        const itens = this.detalheAtual.itens || [];
        const resumo = this.detalheAtual.resumo;
        const bloqueado = venda.status === "fechado" || venda.periodo_status === "encerrado";
        const ehAdmin = App.usuario?.perfil === "administrador";

        pill.style.display = "inline-flex";
        pill.className = `dia-status-pill ${venda.status}`;
        if (venda.status === "aberto") {
            pillTxt.textContent = `${App.formatarDataBR(venda.data_venda)} • Dia Aberto`;
        } else if (venda.status === "reaberto_admin") {
            pillTxt.textContent = `${App.formatarDataBR(venda.data_venda)} • Edição Administrativa`;
        } else {
            pillTxt.textContent = `${App.formatarDataBR(venda.data_venda)} • Dia Fechado`;
        }

        const produtosFiltrados = this.produtosAtivos.filter((p) =>
            !this.termoBusca || p.nome.toLowerCase().includes(this.termoBusca)
        );

        const cardsHtml = produtosFiltrados.length === 0
            ? '<p style="color:var(--text-muted);font-size:0.86rem;grid-column:1/-1;padding:16px 0;">Nenhum produto ativo encontrado. Cadastre itens na aba Produtos.</p>'
            : produtosFiltrados.map((p) => {
                const thumb = p.imagem_url
                    ? `<img src="${p.imagem_url}" alt="${p.nome}">`
                    : '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.7"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>';

                return `
                    <div class="venda-prod-card ${bloqueado ? "bloqueado" : ""}" data-prod-click="${p.id}">
                        <div class="venda-prod-thumb">${thumb}</div>
                        <div class="venda-prod-nome">${p.nome}</div>
                        <div class="venda-prod-preco">${App.formatarMoeda(p.preco_venda)}</div>
                        <div class="venda-prod-add-hint">${bloqueado ? "Bloqueado" : "+ Adicionar"}</div>
                    </div>
                `;
            }).join("");

        const itensHtml = itens.length === 0
            ? '<div style="text-align:center;padding:28px 12px;color:var(--text-muted);font-size:0.86rem;">Nenhum item lançado neste dia ainda. Clique em um produto ao lado para começar.</div>'
            : itens.map((item) => {
                const ehNovo = this.ultimoItemAdicionadoId === item.produto_id;
                const foiAlterado = this.ultimoItemAlteradoId === item.id || ehNovo;
                const disAttr = bloqueado ? "disabled" : "";
                return `
                    <div class="carrinho-item ${ehNovo ? "item-novo" : ""}" id="carrinho-item-${item.id}">
                        <div class="carrinho-item-info">
                            <div class="carrinho-item-nome">${item.produto_nome}</div>
                            <div class="carrinho-item-sub">
                                ${App.formatarMoeda(item.preco_unitario_historico)} un. • Sub: <strong>${App.formatarMoeda(item.receita_total)}</strong>
                            </div>
                        </div>
                        <div class="qtd-controls">
                            <button type="button" class="btn-qtd" ${disAttr} onclick="VendasModule.alterarQuantidade(${item.id}, ${item.quantidade - 1})">−</button>
                            <span class="qtd-valor ${foiAlterado ? "qtd-pop" : ""}">${item.quantidade}</span>
                            <button type="button" class="btn-qtd" ${disAttr} onclick="VendasModule.alterarQuantidade(${item.id}, ${item.quantidade + 1})">+</button>
                        </div>
                        <button type="button" class="btn-remover-item" title="Remover item" ${disAttr} onclick="VendasModule.removerItemComAnimacao(${item.id})">✕</button>
                    </div>
                `;
            }).join("");

        let acaoRodapeHtml = '<div style="text-align:center;font-size:0.8rem;color:var(--text-muted);padding:6px;">Registro bloqueado para edição.</div>';
        if (!bloqueado) {
            acaoRodapeHtml = '<button type="button" id="btn-fechar-dia-venda" class="btn btn-primary btn-shine" style="width:100%;padding:12px;">Fechar Dia de Operação</button>';
        } else if (ehAdmin && venda.periodo_status === "aberto") {
            acaoRodapeHtml = '<button type="button" id="btn-reabrir-dia-venda" class="btn btn-secondary" style="width:100%;padding:12px;border-color:rgba(245,158,11,0.45);color:#FDE68A;">Reabrir Dia (Administrador)</button>';
        }

        area.innerHTML = `
            <div class="vendas-layout">
                <section class="vendas-catalogo-panel">
                    <div class="panel-header" style="margin-bottom:10px;">
                        <h3 class="panel-title">Produtos Disponíveis</h3>
                        <span style="font-size:0.8rem;color:var(--text-secondary);">${bloqueado ? "Dia fechado (somente leitura)" : "Clique para somar +1 no dia"}</span>
                    </div>
                    <div class="search-input-wrap">
                        <input type="text" id="vendas-busca-prod" class="form-input" value="${this.termoBusca}" placeholder="Filtrar produto rapidamente...">
                    </div>
                    <div class="vendas-grid-produtos">${cardsHtml}</div>
                </section>

                <aside class="vendas-resumo-panel">
                    <div class="panel-header" style="margin-bottom:6px;">
                        <h3 class="panel-title">Resumo do Dia</h3>
                        <span style="font-size:0.82rem;color:var(--accent);font-weight:600;">${resumo.itens_vendidos} un.</span>
                    </div>
                    <p style="font-size:0.8rem;color:var(--text-secondary);">Valores unitários congelados no momento do registro.</p>
                    <div id="vendas-carrinho-lista" class="carrinho-lista">${itensHtml}</div>
                    <div class="resumo-financeiro-box">
                        <div class="resumo-linha"><span>Custo de Produção:</span><strong id="venda-resumo-custo">${App.formatarMoeda(resumo.custo_total)}</strong></div>
                        <div class="resumo-linha"><span>Faturamento Bruto:</span><strong id="venda-resumo-receita">${App.formatarMoeda(resumo.receita_total)}</strong></div>
                        <div class="resumo-linha destaque-lucro"><span>Lucro Bruto do Dia:</span><strong id="venda-resumo-lucro">${App.formatarMoeda(resumo.lucro_bruto)}</strong></div>
                    </div>
                    <div style="margin-top:18px;display:flex;flex-direction:column;gap:10px;">${acaoRodapeHtml}</div>
                </aside>
            </div>
        `;

        this.ultimoItemAdicionadoId = null;
        this.ultimoItemAlteradoId = null;
        this.vincularEventosAreaPrincipal(bloqueado);
    },
    vincularEventosAreaPrincipal(bloqueado) {
        document.getElementById("vendas-busca-prod")?.addEventListener("input", (e) => {
            this.termoBusca = e.target.value.trim().toLowerCase();
            this.renderizarAreaPrincipal();
            const input = document.getElementById("vendas-busca-prod");
            if (input) {
                input.focus();
                input.setSelectionRange(input.value.length, input.value.length);
            }
        });

        if (!bloqueado) {
            document.querySelectorAll("[data-prod-click]").forEach((card) => {
                card.addEventListener("click", async () => {
                    const produtoId = Number(card.dataset.prodClick);
                    card.classList.remove("selecionado-flash");
                    void card.offsetWidth;
                    card.classList.add("selecionado-flash");
                    await this.adicionarProduto(produtoId);
                });
            });

            document.getElementById("btn-fechar-dia-venda")?.addEventListener("click", () => this.confirmarFechamentoDia());
        } else {
            document.getElementById("btn-reabrir-dia-venda")?.addEventListener("click", () => this.solicitarReaberturaAdmin());
        }
    },

    async adicionarProduto(produtoId) {
        if (!this.detalheAtual) return;
        const jaExistia = this.detalheAtual.itens.some((i) => i.produto_id === produtoId);

        try {
            const resp = await App.apiFetch(`/api/vendas/${this.detalheAtual.venda.id}/itens`, {
                method: "POST",
                body: JSON.stringify({ produto_id: produtoId, quantidade: 1 })
            });
            if (!jaExistia) {
                this.ultimoItemAdicionadoId = produtoId;
            } else {
                const item = resp.detalhe.itens.find((i) => i.produto_id === produtoId);
                if (item) this.ultimoItemAlteradoId = item.id;
            }
            this.detalheAtual = resp.detalhe;
            this.renderizarAreaPrincipal();
            this.animarTotaisResumo();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    async alterarQuantidade(itemId, novaQtd) {
        if (!this.detalheAtual) return;
        if (novaQtd <= 0) {
            await this.removerItemComAnimacao(itemId);
            return;
        }
        try {
            const resp = await App.apiFetch(`/api/vendas/${this.detalheAtual.venda.id}/itens/${itemId}`, {
                method: "PUT",
                body: JSON.stringify({ quantidade: novaQtd })
            });
            this.ultimoItemAlteradoId = itemId;
            this.detalheAtual = resp.detalhe;
            this.renderizarAreaPrincipal();
            this.animarTotaisResumo();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    async removerItemComAnimacao(itemId) {
        if (!this.detalheAtual) return;
        const linha = document.getElementById(`carrinho-item-${itemId}`);
        if (linha) linha.classList.add("removendo");

        setTimeout(async () => {
            try {
                const resp = await App.apiFetch(`/api/vendas/${this.detalheAtual.venda.id}/itens/${itemId}`, {
                    method: "PUT",
                    body: JSON.stringify({ quantidade: 0 })
                });
                this.detalheAtual = resp.detalhe;
                this.renderizarAreaPrincipal();
                this.animarTotaisResumo();
            } catch (err) {
                if (linha) linha.classList.remove("removendo");
                App.mostrarToast(err.message, "erro");
            }
        }, 210);
    },

    animarTotaisResumo() {
        if (!this.detalheAtual) return;
        const r = this.detalheAtual.resumo;
        App.animarContador(document.getElementById("venda-resumo-custo"), r.custo_total, { moeda: true, duracao: 320 });
        App.animarContador(document.getElementById("venda-resumo-receita"), r.receita_total, { moeda: true, duracao: 320 });
        App.animarContador(document.getElementById("venda-resumo-lucro"), r.lucro_bruto, { moeda: true, duracao: 320 });
    },

    confirmarFechamentoDia() {
        const dataFmt = App.formatarDataBR(this.detalheAtual.venda.data_venda);
        App.abrirModal({
            titulo: "Fechar Dia de Operação",
            htmlCorpo: `<p>Deseja fechar o dia <strong>${dataFmt}</strong>? Após fechado, novos lançamentos ou alterações ficarão bloqueados.</p>`,
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: "Confirmar Fechamento",
                    classe: "btn-primary",
                    onClick: async (btnModal) => {
                        btnModal.disabled = true;
                        btnModal.textContent = "Fechando...";
                        try {
                            const resp = await App.apiFetch(`/api/vendas/${this.detalheAtual.venda.id}/fechar`, { method: "POST" });
                            App.fecharModal();
                            App.mostrarToast(resp.mensagem || "Dia fechado com sucesso!");
                            this.detalheAtual = resp.detalhe;
                            await this.atualizarSelectDias(this.detalheAtual.venda.id);
                            this.renderizarAreaPrincipal();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Confirmar Fechamento";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    solicitarReaberturaAdmin() {
        const dataFmt = App.formatarDataBR(this.detalheAtual.venda.data_venda);
        App.abrirModal({
            titulo: "Reabertura Administrativa",
            htmlCorpo: [
                `<p style="margin-bottom:12px;">Para reabrir temporariamente o dia <strong>${dataFmt}</strong>, confirme sua senha de administrador:</p>`,
                '<div class="form-group" style="margin-bottom:0;">',
                '  <label class="form-label" for="modal-senha-admin">Senha do Administrador</label>',
                '  <input type="password" id="modal-senha-admin" class="form-input" placeholder="••••••••">',
                '</div>'
            ].join(""),
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: "Autorizar Reabertura",
                    classe: "btn-primary",
                    onClick: async (btnModal) => {
                        const senha = document.getElementById("modal-senha-admin")?.value;
                        if (!senha) {
                            App.mostrarToast("Informe sua senha.", "alerta");
                            return;
                        }
                        btnModal.disabled = true;
                        btnModal.textContent = "Validando...";
                        try {
                            const resp = await App.apiFetch(`/api/vendas/${this.detalheAtual.venda.id}/reabrir`, {
                                method: "POST",
                                body: JSON.stringify({ senha })
                            });
                            App.fecharModal();
                            App.mostrarToast(resp.mensagem || "Dia reaberto para edição!");
                            this.detalheAtual = resp.detalhe;
                            await this.atualizarSelectDias(this.detalheAtual.venda.id);
                            this.renderizarAreaPrincipal();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Autorizar Reabertura";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    }
};

window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "vendas") VendasModule.inicializarTela();
});
