const PeriodosModule = {
    listaPeriodos: [],
    periodoSelecionadoId: null,
    diasDoSelecionado: [],
    resumoSelecionado: null,
    renderizadoBase: false,

    montarEstruturaBase() {
        const container = document.getElementById("view-periodos");
        if (!container || this.renderizadoBase) return;

        const ehAdmin = App.usuario?.perfil === "administrador";

        container.innerHTML = [
            '<div class="periodos-header">',
            '  <div class="periodos-title-group">',
            '    <div class="page-badge-icon" aria-hidden="true">',
            '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
            '    </div>',
            '    <div>',
            '      <h2 class="greeting-title">Períodos de Apuração</h2>',
            '      <p class="greeting-sub">Controle de ciclos, fechamento diário e histórico somente leitura</p>',
            '    </div>',
            '  </div>',
            ehAdmin ? '<button type="button" id="btn-novo-periodo" class="btn btn-primary btn-shine">+ Iniciar Novo Período</button>' : '',
            '</div>',
            '<div id="periodo-hero-container"></div>',
            '<div class="periodos-content-grid">',
            '  <section class="panel-card">',
            '    <div class="panel-header">',
            '      <h3 class="panel-title">Dias Registrados no Período</h3>',
            '      <span id="periodos-dias-contador" style="font-size:0.82rem;color:var(--text-secondary);">0 dias</span>',
            '    </div>',
            '    <div id="periodos-dias-lista" class="dias-lista"></div>',
            '  </section>',
            '  <aside class="panel-card">',
            '    <div class="panel-header">',
            '      <h3 class="panel-title">Histórico de Ciclos</h3>',
            '    </div>',
            '    <div id="periodos-historico-lista" class="historico-lista"></div>',
            '  </aside>',
            '</div>'
        ].join("");

        document.getElementById("btn-novo-periodo")?.addEventListener("click", () => this.abrirModalNovoPeriodo());
        this.renderizadoBase = true;
    },

    async inicializarTela() {
        this.montarEstruturaBase();
        await this.carregarTudo();
    },

    async carregarTudo() {
        try {
            const resp = await App.apiFetch("/api/periodos");
            this.listaPeriodos = resp.periodos || [];

            if (this.listaPeriodos.length === 0) {
                this.periodoSelecionadoId = null;
                this.renderizarSemPeriodos();
                return;
            }

            const existeSelecionado = this.listaPeriodos.some((p) => p.id === this.periodoSelecionadoId);
            if (!existeSelecionado) {
                const aberto = this.listaPeriodos.find((p) => p.status === "aberto");
                this.periodoSelecionadoId = aberto ? aberto.id : this.listaPeriodos[0].id;
            }

            await this.carregarDetalhesSelecionado();
            this.renderizarHistorico();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    async carregarDetalhesSelecionado() {
        if (!this.periodoSelecionadoId) return;

        const [resDias, resDash] = await Promise.all([
            App.apiFetch(`/api/vendas/periodo/${this.periodoSelecionadoId}`),
            App.apiFetch(`/api/relatorios/periodo/${this.periodoSelecionadoId}`)
        ]);

        this.diasDoSelecionado = resDias.dias || [];
        this.resumoSelecionado = resDash.dashboard?.resumo || {
            itens_vendidos: 0,
            custo_total: "0.00",
            receita_total: "0.00",
            lucro_bruto: "0.00"
        };

        this.renderizarHero();
        this.renderizarListaDias();
    },

    renderizarSemPeriodos() {
        const ehAdmin = App.usuario?.perfil === "administrador";
        document.getElementById("periodo-hero-container").innerHTML = [
            '<div class="empty-state-box" style="margin-bottom:20px;">',
            '  <strong style="font-size:1rem;margin-bottom:6px;">Nenhum período cadastrado ainda</strong>',
            '  <p style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:14px;">Inicie o primeiro ciclo de apuração para começar a registrar dias de funcionamento.</p>',
            ehAdmin ? '<button type="button" class="btn btn-primary btn-shine" onclick="PeriodosModule.abrirModalNovoPeriodo()">Iniciar Primeiro Período</button>' : '',
            '</div>'
        ].join("");
        document.getElementById("periodos-dias-lista").innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem;">Nenhum dia registrado.</p>';
        document.getElementById("periodos-historico-lista").innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem;">Sem histórico.</p>';
    },

    renderizarHero() {
        const hero = document.getElementById("periodo-hero-container");
        const p = this.listaPeriodos.find((item) => item.id === this.periodoSelecionadoId);
        if (!hero || !p) return;

        const ehAberto = p.status === "aberto";
        const ehAdmin = App.usuario?.perfil === "administrador";
        const r = this.resumoSelecionado;

        const tituloDatas = ehAberto
            ? `Iniciado em ${App.formatarDataBR(p.data_inicio)} (Em andamento)`
            : `De ${App.formatarDataBR(p.data_inicio)} até ${App.formatarDataBR(p.data_fim)}`;

        const bannerSomenteLeitura = !ehAberto
            ? '<div class="readonly-banner"><span>🔒</span><span><strong>Modo Somente Leitura:</strong> Este período foi encerrado definitivamente e não permite edições ou reaberturas.</span></div>'
            : '';

        const btnEncerrar = (ehAberto && ehAdmin)
            ? `<button type="button" id="btn-encerrar-periodo" class="btn btn-danger">Encerrar Período Definitivamente</button>`
            : '';

        hero.innerHTML = [
            `<section class="periodo-hero-card ${ehAberto ? "" : "modo-encerrado"} view-enter">`,
            '  <div class="periodo-hero-top">',
            '    <div>',
            `      <span class="periodo-badge ${p.status}"><span class="periodo-pulse"></span><span>${ehAberto ? "Período Aberto" : "Período Encerrado"}</span></span>`,
            `      <h3 style="font-size:1.18rem;margin-top:10px;">Período #${p.id} • ${tituloDatas}</h3>`,
            '    </div>',
            `    <div>${btnEncerrar}</div>`,
            '  </div>',
            bannerSomenteLeitura,
            '  <div class="periodo-resumo-strip">',
            `    <div class="periodo-mini-stat"><span>Faturamento</span><strong>${App.formatarMoeda(r.receita_total)}</strong></div>`,
            `    <div class="periodo-mini-stat"><span>Custo Total</span><strong>${App.formatarMoeda(r.custo_total)}</strong></div>`,
            `    <div class="periodo-mini-stat"><span>Lucro Bruto</span><strong style="color:var(--accent);">${App.formatarMoeda(r.lucro_bruto)}</strong></div>`,
            `    <div class="periodo-mini-stat"><span>Itens Vendidos</span><strong>${r.itens_vendidos} un.</strong></div>`,
            '  </div>',
            '</section>'
        ].join("");

        document.getElementById("btn-encerrar-periodo")?.addEventListener("click", () => this.abrirModalEncerrar(p));
    },
    renderizarListaDias() {
        const container = document.getElementById("periodos-dias-lista");
        const contador = document.getElementById("periodos-dias-contador");
        const periodo = this.listaPeriodos.find((item) => item.id === this.periodoSelecionadoId);
        if (!container || !periodo) return;

        contador.textContent = `${this.diasDoSelecionado.length} dia(s)`;

        if (this.diasDoSelecionado.length === 0) {
            container.innerHTML = '<p style="color:var(--text-muted);font-size:0.88rem;padding:12px 0;">Nenhum dia de funcionamento registrado neste período ainda.</p>';
            return;
        }

        const periodoAberto = periodo.status === "aberto";
        const ehAdmin = App.usuario?.perfil === "administrador";

        container.innerHTML = this.diasDoSelecionado.map((d, idx) => {
            let rotuloStatus = "Aberto";
            if (d.status === "fechado") rotuloStatus = "✓ Fechado";
            if (d.status === "reaberto_admin") rotuloStatus = "⚠ Reaberto (Admin)";

            let botoesAcao = "";
            if (periodoAberto) {
                if (d.status !== "fechado") {
                    botoesAcao = `<button type="button" class="btn btn-primary" style="padding:6px 12px;font-size:0.8rem;" onclick="PeriodosModule.confirmarFecharDia(${d.id}, '${d.data_venda}')">Fechar Dia</button>`;
                } else if (ehAdmin) {
                    botoesAcao = `<button type="button" class="btn btn-secondary" style="padding:6px 12px;font-size:0.8rem;border-color:rgba(245,158,11,0.45);color:#FDE68A;" onclick="PeriodosModule.abrirModalReabrirDia(${d.id}, '${d.data_venda}')">Reabrir Dia</button>`;
                }
            }

            return [
                `<div class="dia-row-card ${d.status}" style="animation-delay:${idx * 50}ms;">`,
                '  <div>',
                `    <div style="display:flex;align-items:center;gap:10px;"><strong>${App.formatarDataBR(d.data_venda)}</strong><span class="dia-tag ${d.status}">${rotuloStatus}</span></div>`,
                `    <div style="font-size:0.8rem;color:var(--text-secondary);margin-top:4px;">${d.itens_vendidos} un. • Receita: ${App.formatarMoeda(d.receita_total)} • Lucro: <strong style="color:var(--accent);">${App.formatarMoeda(d.lucro_bruto)}</strong></div>`,
                '  </div>',
                `  <div style="display:flex;gap:8px;align-items:center;">${botoesAcao}</div>`,
                '</div>'
            ].join("");
        }).join("");
    },

    renderizarHistorico() {
        const container = document.getElementById("periodos-historico-lista");
        if (!container) return;

        container.innerHTML = this.listaPeriodos.map((p, idx) => {
            const selecionado = p.id === this.periodoSelecionadoId;
            const ehAberto = p.status === "aberto";
            const intervalo = ehAberto
                ? `Desde ${App.formatarDataBR(p.data_inicio)}`
                : `${App.formatarDataBR(p.data_inicio)} a ${App.formatarDataBR(p.data_fim)}`;

            const estiloBadge = ehAberto
                ? ""
                : "background:rgba(255,255,255,0.06);color:var(--text-secondary);border-color:var(--border-subtle);";

            return [
                `<button type="button" class="historico-item ${selecionado ? "selecionado" : ""}" style="animation-delay:${idx * 45}ms;" onclick="PeriodosModule.selecionarPeriodo(${p.id})">`,
                '  <div>',
                `    <div style="font-weight:600;font-size:0.9rem;">Período #${p.id}</div>`,
                `    <div style="font-size:0.78rem;color:var(--text-secondary);">${intervalo}</div>`,
                '  </div>',
                `  <span class="dia-tag ${ehAberto ? "fechado" : "aberto"}" style="${estiloBadge}">${ehAberto ? "Aberto" : "Encerrado"}</span>`,
                '</button>'
            ].join("");
        }).join("");
    },

    async selecionarPeriodo(periodoId) {
        this.periodoSelecionadoId = periodoId;
        this.renderizarHistorico();
        await this.carregarDetalhesSelecionado();
    },

    abrirModalNovoPeriodo() {
        const hojeIso = new Date().toISOString().split("T")[0];
        App.abrirModal({
            titulo: "Iniciar Novo Período",
            htmlCorpo: [
                '<p style="margin-bottom:12px;">Defina a data de início do novo ciclo de apuração. Apenas um período pode ficar aberto por vez.</p>',
                '<div class="form-group" style="margin-bottom:0;">',
                '  <label class="form-label" for="modal-periodo-inicio">Data de Início</label>',
                `  <input type="date" id="modal-periodo-inicio" class="form-input" value="${hojeIso}">`,
                '</div>'
            ].join(""),
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: "Iniciar Período",
                    classe: "btn-primary",
                    onClick: async (btnModal) => {
                        const dataInicio = document.getElementById("modal-periodo-inicio")?.value;
                        if (!dataInicio) {
                            App.mostrarToast("Informe a data de início.", "alerta");
                            return;
                        }
                        btnModal.disabled = true;
                        btnModal.textContent = "Iniciando...";
                        try {
                            const resp = await App.apiFetch("/api/periodos", {
                                method: "POST",
                                body: JSON.stringify({ data_inicio: dataInicio })
                            });
                            App.fecharModal();
                            App.mostrarToast(resp.mensagem || "Período iniciado!");
                            await App.atualizarContextoGlobal();
                            await this.carregarTudo();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Iniciar Período";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    confirmarFecharDia(vendaId, dataVenda) {
        const dataFmt = App.formatarDataBR(dataVenda);
        App.abrirModal({
            titulo: "Confirmar Fechamento de Dia",
            htmlCorpo: `<p>Deseja fechar o dia <strong>${dataFmt}</strong>? Após fechado, ele ficará bloqueado contra alterações normais.</p>`,
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: "Fechar Dia",
                    classe: "btn-primary",
                    onClick: async (btnModal) => {
                        btnModal.disabled = true;
                        btnModal.textContent = "Fechando...";
                        try {
                            const resp = await App.apiFetch(`/api/vendas/${vendaId}/fechar`, { method: "POST" });
                            App.fecharModal();
                            App.mostrarToast(resp.mensagem || "Dia fechado com sucesso!");
                            await this.carregarDetalhesSelecionado();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Fechar Dia";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    abrirModalReabrirDia(vendaId, dataVenda) {
        const dataFmt = App.formatarDataBR(dataVenda);
        App.abrirModal({
            titulo: "Reabertura Administrativa de Dia",
            htmlCorpo: [
                `<p style="margin-bottom:12px;">Informe sua senha de administrador para reabrir temporariamente o dia <strong>${dataFmt}</strong>:</p>`,
                '<div class="form-group" style="margin-bottom:0;">',
                '  <label class="form-label" for="modal-reabrir-senha">Senha do Administrador</label>',
                '  <input type="password" id="modal-reabrir-senha" class="form-input" placeholder="••••••••">',
                '</div>'
            ].join(""),
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: "Autorizar Reabertura",
                    classe: "btn-primary",
                    onClick: async (btnModal) => {
                        const senha = document.getElementById("modal-reabrir-senha")?.value;
                        if (!senha) {
                            App.mostrarToast("Digite sua senha.", "alerta");
                            return;
                        }
                        btnModal.disabled = true;
                        btnModal.textContent = "Validando...";
                        try {
                            const resp = await App.apiFetch(`/api/vendas/${vendaId}/reabrir`, {
                                method: "POST",
                                body: JSON.stringify({ senha })
                            });
                            App.fecharModal();
                            App.mostrarToast(resp.mensagem || "Dia reaberto temporariamente!");
                            await this.carregarDetalhesSelecionado();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Autorizar Reabertura";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    abrirModalEncerrar(periodo) {
        const hojeIso = new Date().toISOString().split("T")[0];
        App.abrirModal({
            titulo: "Encerrar Período Definitivamente",
            htmlCorpo: [
                '<p style="margin-bottom:12px;color:var(--warning);"><strong>Atenção:</strong> O encerramento do período é irreversível. Todos os dias precisam estar fechados e não será possível reabrir este ciclo.</p>',
                '<div class="form-group" style="margin-bottom:0;">',
                '  <label class="form-label" for="modal-periodo-fim">Data Final do Período</label>',
                `  <input type="date" id="modal-periodo-fim" class="form-input" value="${hojeIso}">`,
                '</div>'
            ].join(""),
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: "Encerrar Definitivamente",
                    classe: "btn-danger",
                    onClick: async (btnModal) => {
                        const dataFim = document.getElementById("modal-periodo-fim")?.value;
                        if (!dataFim) {
                            App.mostrarToast("Informe a data final.", "alerta");
                            return;
                        }
                        btnModal.disabled = true;
                        btnModal.textContent = "Encerrando...";
                        try {
                            const resp = await App.apiFetch(`/api/periodos/${periodo.id}/encerrar`, {
                                method: "POST",
                                body: JSON.stringify({ data_fim: dataFim })
                            });
                            App.fecharModal();
                            App.mostrarToast(resp.mensagem || "Período encerrado!");
                            await App.atualizarContextoGlobal();
                            await this.carregarTudo();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Encerrar Definitivamente";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    }
};

window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "periodos") PeriodosModule.inicializarTela();
});

