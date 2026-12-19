const RelatoriosModule = {
    periodos: [],
    periodoId: null,
    vendaIdFiltro: "todos",
    produtoIdFiltro: "todos",
    modoGraficoLinha: "valor",
    dadosAtuais: null,
    chartLinha: null,
    chartPizza: null,
    produtoComparadoId: null,
    renderizadoBase: false,

    montarEstruturaBase() {
        const container = document.getElementById("view-relatorios");
        if (!container || this.renderizadoBase) return;

        container.innerHTML = [
            '<div class="relatorios-header">',
            '  <div class="relatorios-title-group">',
            '    <div class="page-badge-icon" aria-hidden="true">',
            '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>',
            '    </div>',
            '    <div>',
            '      <h2 class="greeting-title">Relatórios &amp; Análises</h2>',
            '      <p class="greeting-sub">Acompanhe o desempenho detalhado por período, dia ou produto</p>',
            '    </div>',
            '  </div>',
            '</div>',

            '<div class="relatorios-layout">',
            '  <div id="relatorios-main-col" class="relatorios-main-col">',
            '    <div class="kpi-grid" style="margin-bottom:0;">',
            '      <article class="kpi-card"><div class="kpi-icon">$</div><div><div class="kpi-label">Faturamento</div><div id="rel-kpi-fat" class="kpi-value">R$ 0,00</div><div class="kpi-sub">Receita bruta no filtro</div></div></article>',
            '      <article class="kpi-card"><div class="kpi-icon">↗</div><div><div class="kpi-label">Lucro Bruto</div><div id="rel-kpi-lucro" class="kpi-value">R$ 0,00</div><div class="kpi-sub">Resultado antes de despesas</div></div></article>',
            '      <article class="kpi-card"><div class="kpi-icon">%</div><div><div class="kpi-label">Margem Bruta</div><div id="rel-kpi-margem" class="kpi-value">0,0%</div><div class="kpi-sub">Lucro sobre faturamento</div></div></article>',
            '      <article class="kpi-card"><div class="kpi-icon">#</div><div><div class="kpi-label">Produtos Vendidos</div><div id="rel-kpi-itens" class="kpi-value">0</div><div class="kpi-sub">Unidades comercializadas</div></div></article>',
            '    </div>',

            '    <article class="panel-card">',
            '      <div class="panel-header">',
            '        <h3 class="panel-title">Evolução no Período</h3>',
            '        <div class="segmented-control">',
            '          <button type="button" class="seg-btn ativo" data-rel-modo="valor">R$</button>',
            '          <button type="button" class="seg-btn" data-rel-modo="margem">%</button>',
            '        </div>',
            '      </div>',
            '      <div class="chart-box"><canvas id="rel-chart-evolucao"></canvas></div>',
            '    </article>',

            '    <div class="relatorios-charts-row">',
            '      <article class="panel-card">',
            '        <div class="panel-header"><h3 class="panel-title">Distribuição das Vendas</h3></div>',
            '        <div class="doughnut-box"><canvas id="rel-chart-distribuicao"></canvas></div>',
            '      </article>',
            '      <article class="panel-card">',
            '        <div class="panel-header"><h3 class="panel-title">Top 5 Produtos</h3></div>',
            '        <div id="rel-top5-lista" class="ranking-list"></div>',
            '      </article>',
            '    </div>',

            '    <article class="panel-card">',
            '      <div class="panel-header">',
            '        <h3 class="panel-title">Detalhamento por Produto</h3>',
            '        <span style="font-size:0.78rem;color:var(--text-secondary);">Clique em uma linha para destacar na comparação</span>',
            '      </div>',
            '      <div id="rel-tabela-container" class="relatorio-table-wrap"></div>',
            '    </article>',
            '  </div>',

            '  <aside class="relatorios-side-col">',
            '    <div class="panel-card">',
            '      <div class="panel-header"><h3 class="panel-title">Filtros</h3></div>',
            '      <div class="form-group">',
            '        <label class="form-label" for="rel-filtro-periodo">Período</label>',
            '        <select id="rel-filtro-periodo" class="form-input"></select>',
            '      </div>',
            '      <div class="form-group">',
            '        <label class="form-label" for="rel-filtro-dia">Recorte de Dia</label>',
            '        <select id="rel-filtro-dia" class="form-input"><option value="todos">Todo o período</option></select>',
            '      </div>',
            '      <div class="form-group">',
            '        <label class="form-label" for="rel-filtro-produto">Produto</label>',
            '        <select id="rel-filtro-produto" class="form-input"><option value="todos">Todos os produtos</option></select>',
            '      </div>',
            '      <button type="button" id="btn-aplicar-relatorio" class="btn btn-primary btn-shine" style="width:100%;">Atualizar Relatório</button>',
            '    </div>',

            '    <div class="panel-card">',
            '      <div class="panel-header"><h3 class="panel-title">Exportar Relatório</h3></div>',
            '      <div class="export-btn-stack">',
            '        <button type="button" id="btn-exportar-csv" class="btn-export"><span class="export-tag csv">CSV</span><span>Baixar Planilha (.csv)</span></button>',
            '        <button type="button" id="btn-exportar-pdf" class="btn-export"><span class="export-tag pdf">PDF</span><span>Imprimir / Salvar PDF</span></button>',
            '      </div>',
            '    </div>',
            '  </aside>',
            '</div>'
        ].join("");

        this.vincularEventos();
        this.renderizadoBase = true;
    },
    vincularEventos() {
        document.querySelectorAll("[data-rel-modo]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-rel-modo]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.modoGraficoLinha = btn.dataset.relModo;
                if (this.dadosAtuais) this.renderizarGraficoEvolucao(this.dadosAtuais.evolucao_diaria);
            });
        });

        document.getElementById("rel-filtro-periodo")?.addEventListener("change", async (e) => {
            this.periodoId = Number(e.target.value);
            this.vendaIdFiltro = "todos";
            this.produtoIdFiltro = "todos";
            await this.carregarDadosRelatorio();
        });

        document.getElementById("btn-aplicar-relatorio")?.addEventListener("click", async () => {
            this.vendaIdFiltro = document.getElementById("rel-filtro-dia")?.value || "todos";
            this.produtoIdFiltro = document.getElementById("rel-filtro-produto")?.value || "todos";
            await this.carregarDadosRelatorio();
        });

        document.getElementById("btn-exportar-csv")?.addEventListener("click", () => this.exportarCSV());
        document.getElementById("btn-exportar-pdf")?.addEventListener("click", () => this.exportarPDF());
    },

    async inicializarTela() {
        this.montarEstruturaBase();
        try {
            const resPer = await App.apiFetch("/api/periodos");
            this.periodos = resPer.periodos || [];
            const selPer = document.getElementById("rel-filtro-periodo");
            selPer.innerHTML = "";

            if (this.periodos.length === 0) {
                document.getElementById("rel-tabela-container").innerHTML =
                    '<p style="color:var(--text-muted);font-size:0.88rem;padding:12px 0;">Nenhum período cadastrado ainda.</p>';
                return;
            }

            this.periodos.forEach((p) => {
                const opt = document.createElement("option");
                opt.value = p.id;
                const fimTxt = p.data_fim ? App.formatarDataBR(p.data_fim) : "Atual";
                opt.textContent = `#${p.id} • ${App.formatarDataBR(p.data_inicio)} a ${fimTxt}`;
                selPer.appendChild(opt);
            });

            if (!this.periodoId || !this.periodos.some((p) => p.id === this.periodoId)) {
                this.periodoId = this.periodos[0].id;
            }
            selPer.value = String(this.periodoId);
            await this.carregarDadosRelatorio();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    async carregarDadosRelatorio() {
        if (!this.periodoId) return;
        const mainCol = document.getElementById("relatorios-main-col");
        mainCol?.classList.add("filtrando");

        try {
            const respPer = await App.apiFetch(`/api/relatorios/periodo/${this.periodoId}`);
            const dashPeriodo = respPer.dashboard;

            const selDia = document.getElementById("rel-filtro-dia");
            selDia.innerHTML = '<option value="todos">Todo o período</option>';
            (dashPeriodo.evolucao_diaria || []).forEach((d) => {
                const opt = document.createElement("option");
                opt.value = d.venda_id;
                opt.textContent = App.formatarDataBR(d.data_venda);
                selDia.appendChild(opt);
            });
            selDia.value = this.vendaIdFiltro;

            const selProd = document.getElementById("rel-filtro-produto");
            selProd.innerHTML = '<option value="todos">Todos os produtos</option>';
            (dashPeriodo.produtos || []).forEach((p) => {
                const opt = document.createElement("option");
                opt.value = p.produto_id;
                opt.textContent = p.produto_nome;
                selProd.appendChild(opt);
            });
            selProd.value = this.produtoIdFiltro;

            let fonteDados = dashPeriodo;
            if (this.vendaIdFiltro !== "todos") {
                const respDia = await App.apiFetch(`/api/relatorios/dia/${this.vendaIdFiltro}`);
                fonteDados = {
                    ...respDia.dashboard,
                    evolucao_diaria: dashPeriodo.evolucao_diaria
                };
            }

            let produtosFiltrados = fonteDados.produtos || [];
            if (this.produtoIdFiltro !== "todos") {
                produtosFiltrados = produtosFiltrados.filter((p) => String(p.produto_id) === String(this.produtoIdFiltro));
            }

            let fat = 0, custo = 0, lucro = 0, itens = 0;
            produtosFiltrados.forEach((p) => {
                fat += Number(p.receita_total);
                custo += Number(p.custo_total);
                lucro += Number(p.lucro_bruto);
                itens += Number(p.quantidade);
            });
            const margem = fat > 0 ? (lucro / fat) * 100 : 0;

            this.dadosAtuais = {
                evolucao_diaria: fonteDados.evolucao_diaria || [],
                produtos: produtosFiltrados,
                totais: { fat, custo, lucro, itens, margem }
            };

            App.animarContador(document.getElementById("rel-kpi-fat"), fat, { moeda: true });
            App.animarContador(document.getElementById("rel-kpi-lucro"), lucro, { moeda: true });
            App.animarContador(document.getElementById("rel-kpi-itens"), itens, { moeda: false });
            document.getElementById("rel-kpi-margem").textContent = `${margem.toFixed(1).replace(".", ",")}%`;

            this.renderizarGraficoEvolucao(this.dadosAtuais.evolucao_diaria);
            this.renderizarGraficoDistribuicao(produtosFiltrados);
            this.renderizarTop5(produtosFiltrados);
            this.renderizarTabelaDetalhada(produtosFiltrados, fat);
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        } finally {
            setTimeout(() => mainCol?.classList.remove("filtrando"), 160);
        }
    },
    renderizarGraficoEvolucao(evolucao) {
        const ctx = document.getElementById("rel-chart-evolucao");
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartLinha) this.chartLinha.destroy();

        const labels = (evolucao || []).map((d) => App.formatarDataBR(d.data_venda).slice(0, 5));
        const datasets = [];

        if (this.modoGraficoLinha === "margem") {
            const margens = (evolucao || []).map((d) => {
                const r = Number(d.receita_total);
                const l = Number(d.lucro_bruto);
                return r > 0 ? Number(((l / r) * 100).toFixed(1)) : 0;
            });
            datasets.push({
                label: "Margem Bruta (%)",
                data: margens,
                borderColor: "#10B981",
                backgroundColor: "rgba(16, 185, 129, 0.16)",
                borderWidth: 2.5,
                tension: 0.35,
                fill: true
            });
        } else {
            datasets.push({
                label: "Faturamento (R$)",
                data: (evolucao || []).map((d) => Number(d.receita_total)),
                borderColor: "#10B981",
                backgroundColor: "rgba(16, 185, 129, 0.14)",
                borderWidth: 2.5,
                tension: 0.35,
                fill: true
            });
            datasets.push({
                label: "Lucro Bruto (R$)",
                data: (evolucao || []).map((d) => Number(d.lucro_bruto)),
                borderColor: "#6EE7B7",
                borderWidth: 2,
                tension: 0.35,
                fill: false
            });
        }

        this.chartLinha = new Chart(ctx, {
            type: "line",
            data: { labels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 850, easing: "easeOutQuart" },
                plugins: { legend: { labels: { color: "#9CA3AF" } } },
                scales: {
                    x: { ticks: { color: "#9CA3AF" }, grid: { color: "rgba(255,255,255,0.04)" } },
                    y: { beginAtZero: true, ticks: { color: "#9CA3AF" }, grid: { color: "rgba(255,255,255,0.05)" } }
                }
            }
        });
    },

    renderizarGraficoDistribuicao(produtos) {
        const ctx = document.getElementById("rel-chart-distribuicao");
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartPizza) this.chartPizza.destroy();

        const lista = (produtos || []).slice(0, 6);
        const cores = ["#10B981", "#34D399", "#059669", "#F59E0B", "#6366F1", "#EC4899"];
        const valoresPizza = lista.length > 0 ? lista.map((p) => Number(p.receita_total)) : new Array(1).fill(1);
        const rotulosPizza = lista.length > 0 ? lista.map((p) => p.produto_nome) : new Array(1).fill("Sem dados");
        const coresPizza = lista.length > 0 ? cores : new Array(1).fill("#1F2923");

        this.chartPizza = new Chart(ctx, {
            type: "doughnut",
            data: {
                labels: rotulosPizza,
                datasets: [{
                    data: valoresPizza,
                    backgroundColor: coresPizza,
                    borderColor: "#141C17",
                    borderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "64%",
                animation: { animateRotate: true, animateScale: true, duration: 850 },
                plugins: { legend: { position: "right", labels: { color: "#9CA3AF", boxWidth: 11 } } }
            }
        });
    },

    renderizarTop5(produtos) {
        const container = document.getElementById("rel-top5-lista");
        if (!container) return;
        if (!produtos || produtos.length === 0) {
            container.innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem;">Sem vendas no filtro.</p>';
            return;
        }
        const top5 = [...produtos].sort((a, b) => Number(b.lucro_bruto) - Number(a.lucro_bruto)).slice(0, 5);
        const maxLucro = Math.max(...top5.map((p) => Number(p.lucro_bruto)), 1);

        container.innerHTML = top5.map((p, idx) => {
            const pct = Math.round((Number(p.lucro_bruto) / maxLucro) * 100);
            return [
                '<div class="ranking-item">',
                '  <div class="ranking-top">',
                `    <span><span class="ranking-pos">${idx + 1}</span><strong>${p.produto_nome}</strong></span>`,
                `    <span style="color:var(--accent);font-weight:600;">${App.formatarMoeda(p.lucro_bruto)}</span>`,
                '  </div>',
                `  <div class="ranking-bar-bg"><div class="ranking-bar-fill" style="width:${pct}%;animation-delay:${idx * 75}ms;"></div></div>`,
                '</div>'
            ].join("");
        }).join("");
    },

    renderizarTabelaDetalhada(produtos, faturamentoTotal) {
        const container = document.getElementById("rel-tabela-container");
        if (!container) return;
        if (!produtos || produtos.length === 0) {
            container.innerHTML = '<p style="color:var(--text-muted);font-size:0.88rem;padding:12px 0;">Nenhum registro encontrado para os filtros aplicados.</p>';
            return;
        }

        const linhas = produtos.map((p) => {
            const part = faturamentoTotal > 0 ? ((Number(p.receita_total) / faturamentoTotal) * 100).toFixed(1) : "0.0";
            const selecionada = this.produtoComparadoId === p.produto_id ? "linha-comparada" : "";
            return [
                `<tr class="${selecionada}" onclick="RelatoriosModule.alternarComparacao(${p.produto_id})">`,
                `  <td><strong>${p.produto_nome}</strong></td>`,
                `  <td>${p.quantidade} un.</td>`,
                `  <td>${App.formatarMoeda(p.custo_total)}</td>`,
                `  <td>${App.formatarMoeda(p.receita_total)}</td>`,
                `  <td style="color:var(--accent);font-weight:600;">${App.formatarMoeda(p.lucro_bruto)}</td>`,
                `  <td>${part.replace(".", ",")}%</td>`,
                '</tr>'
            ].join("");
        }).join("");

        container.innerHTML = [
            '<table class="relatorio-table">',
            '  <thead><tr><th>Produto</th><th>Qtd. Vendida</th><th>Custo Total</th><th>Faturamento</th><th>Lucro Bruto</th><th>Part. Receita</th></tr></thead>',
            `  <tbody>${linhas}</tbody>`,
            '</table>'
        ].join("");
    },

    alternarComparacao(produtoId) {
        this.produtoComparadoId = this.produtoComparadoId === produtoId ? null : produtoId;
        if (this.dadosAtuais) {
            this.renderizarTabelaDetalhada(this.dadosAtuais.produtos, this.dadosAtuais.totais.fat);
        }
    },

    exportarCSV() {
        const btn = document.getElementById("btn-exportar-csv");
        if (!this.dadosAtuais || !this.dadosAtuais.produtos.length) {
            App.mostrarToast("Não há dados para exportar.", "alerta");
            return;
        }
        const textoOriginal = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span><span>Gerando CSV...</span>';

        setTimeout(() => {
            const cabecalho = ["Produto", "Quantidade", "Custo Total", "Faturamento", "Lucro Bruto"];
            const linhas = this.dadosAtuais.produtos.map((p) => [
                `"${p.produto_nome}"`,
                p.quantidade,
                p.custo_total.replace(".", ","),
                p.receita_total.replace(".", ","),
                p.lucro_bruto.replace(".", ",")
            ].join(";"));

            const csvConteudo = "\uFEFF" + [cabecalho.join(";"), ...linhas].join("\n");
            const blob = new Blob([csvConteudo], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `relatorio-periodo-${this.periodoId}.csv`;
            link.click();
            URL.revokeObjectURL(url);

            btn.classList.add("concluido");
            btn.innerHTML = '<span>✓ Planilha CSV baixada!</span>';
            App.mostrarToast("Arquivo CSV exportado com sucesso!");

            setTimeout(() => {
                btn.disabled = false;
                btn.classList.remove("concluido");
                btn.innerHTML = textoOriginal;
            }, 1600);
        }, 350);
    },

    exportarPDF() {
        const btn = document.getElementById("btn-exportar-pdf");
        const textoOriginal = btn.innerHTML;
        btn.classList.add("concluido");
        btn.innerHTML = '<span>✓ Preparando impressão...</span>';
        setTimeout(() => {
            window.print();
            btn.classList.remove("concluido");
            btn.innerHTML = textoOriginal;
        }, 250);
    }
};

window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "relatorios") RelatoriosModule.inicializarTela();
});
