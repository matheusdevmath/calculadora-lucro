const DashboardModule = {
    recorte: "periodo",
    serieAtiva: "ambos",
    chartEvolucao: null,
    chartDistribuicao: null,
    ultimoDadosPeriodo: null,

    async inicializar() {
        document.querySelectorAll("[data-recorte]").forEach((btn) => {
            btn.addEventListener("click", async () => {
                document.querySelectorAll("[data-recorte]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.recorte = btn.dataset.recorte;

                const seletorWrap = document.getElementById("seletor-dia-wrap");
                seletorWrap.style.display = this.recorte === "dia" ? "flex" : "none";
                await this.carregarDados();
            });
        });

        document.querySelectorAll("[data-serie]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-serie]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.serieAtiva = btn.dataset.serie;
                if (this.ultimoDadosPeriodo && this.recorte === "periodo") {
                    this.renderizarGraficoEvolucao(this.ultimoDadosPeriodo.evolucao_diaria);
                }
            });
        });

        document.getElementById("select-dia-dashboard")?.addEventListener("change", () => {
            if (this.recorte === "dia") this.carregarDados();
        });

        await this.carregarDados();
    },

    async carregarDados() {
        if (!App.periodoAtivo) {
            this.renderizarEstadoVazio("Nenhum período de apuração aberto no momento.");
            return;
        }

        try {
            const respPeriodo = await App.apiFetch(`/api/relatorios/periodo/${App.periodoAtivo.id}`);
            const dashPeriodo = respPeriodo.dashboard;
            this.ultimoDadosPeriodo = dashPeriodo;
            this.preencherSelectDias(dashPeriodo.evolucao_diaria);

            if (this.recorte === "periodo") {
                document.getElementById("titulo-grafico-evolucao").textContent = "Evolução no Período";
                this.aplicarIndicadores(dashPeriodo.resumo, dashPeriodo.destaques, dashPeriodo.produtos);
                this.renderizarGraficoEvolucao(dashPeriodo.evolucao_diaria);
                this.renderizarGraficoDistribuicao(dashPeriodo.produtos);
                this.renderizarRanking(dashPeriodo.produtos);
            } else {
                const selectDia = document.getElementById("select-dia-dashboard");
                const vendaId = selectDia?.value;
                if (!vendaId) {
                    this.renderizarEstadoVazio("Nenhum dia registrado neste período ainda.");
                    return;
                }
                const respDia = await App.apiFetch(`/api/relatorios/dia/${vendaId}`);
                const dashDia = respDia.dashboard;
                document.getElementById("titulo-grafico-evolucao").textContent =
                    `Desempenho por Produto (${App.formatarDataBR(dashDia.contexto.data_venda)})`;
                this.aplicarIndicadores(dashDia.resumo, dashDia.destaques, dashDia.produtos);
                this.renderizarGraficoBarrasDia(dashDia.produtos);
                this.renderizarGraficoDistribuicao(dashDia.produtos);
                this.renderizarRanking(dashDia.produtos);
            }

            await this.carregarAtividadesRecentes();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    preencherSelectDias(dias) {
        const select = document.getElementById("select-dia-dashboard");
        if (!select) return;
        const valorAtual = select.value;
        select.innerHTML = "";

        if (!dias || dias.length === 0) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "Sem dias lançados";
            select.appendChild(opt);
            return;
        }

        [...dias].reverse().forEach((d) => {
            const opt = document.createElement("option");
            opt.value = d.venda_id;
            opt.textContent = `${App.formatarDataBR(d.data_venda)} (${d.status === "fechado" ? "Fechado" : "Aberto"})`;
            select.appendChild(opt);
        });

        if (valorAtual && [...select.options].some((o) => o.value === valorAtual)) {
            select.value = valorAtual;
        }
    },

    aplicarIndicadores(resumo, destaques) {
        const fat = Number(resumo.receita_total || 0);
        const lucro = Number(resumo.lucro_bruto || 0);
        const custo = Number(resumo.custo_total || 0);
        const itens = Number(resumo.itens_vendidos || 0);
        const margem = fat > 0 ? ((lucro / fat) * 100).toFixed(1).replace(".", ",") : "0,0";

        App.animarContador(document.getElementById("kpi-faturamento"), fat, { moeda: true });
        App.animarContador(document.getElementById("kpi-lucro"), lucro, { moeda: true });
        App.animarContador(document.getElementById("kpi-custo"), custo, { moeda: true });
        App.animarContador(document.getElementById("kpi-itens"), itens, { moeda: false });

        document.getElementById("kpi-margem-sub").textContent = `Margem bruta: ${margem}%`;

        document.getElementById("destaque-vendido-nome").textContent =
            destaques.mais_vendido ? destaques.mais_vendido.nome : "—";
        document.getElementById("destaque-vendido-val").textContent =
            destaques.mais_vendido ? `${destaques.mais_vendido.quantidade} unidades vendidas` : "Sem vendas";

        document.getElementById("destaque-lucro-nome").textContent =
            destaques.mais_lucrativo ? destaques.mais_lucrativo.nome : "—";
        document.getElementById("destaque-lucro-val").textContent =
            destaques.mais_lucrativo ? `${App.formatarMoeda(destaques.mais_lucrativo.lucro_bruto)} de lucro` : "Sem vendas";

        document.getElementById("destaque-dia-nome").textContent =
            destaques.melhor_dia ? App.formatarDataBR(destaques.melhor_dia.data_venda) : "—";
        document.getElementById("destaque-dia-val").textContent =
            destaques.melhor_dia ? `${App.formatarMoeda(destaques.melhor_dia.receita_total)} faturados` : "Aplicável ao período";
    },
    renderizarGraficoEvolucao(evolucaoDiaria) {
        const ctx = document.getElementById("chart-evolucao");
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartEvolucao) this.chartEvolucao.destroy();

        const labels = (evolucaoDiaria || []).map((d) => App.formatarDataBR(d.data_venda).slice(0, 5));
        const receitas = (evolucaoDiaria || []).map((d) => Number(d.receita_total));
        const lucros = (evolucaoDiaria || []).map((d) => Number(d.lucro_bruto));

        const datasets = [];
        if (this.serieAtiva === "ambos" || this.serieAtiva === "receita") {
            datasets.push({
                label: "Faturamento (R$)",
                data: receitas,
                borderColor: "#10B981",
                backgroundColor: "rgba(16, 185, 129, 0.14)",
                borderWidth: 2.5,
                tension: 0.35,
                fill: true,
                pointRadius: 4,
                pointBackgroundColor: "#10B981"
            });
        }
        if (this.serieAtiva === "ambos" || this.serieAtiva === "lucro") {
            datasets.push({
                label: "Lucro Bruto (R$)",
                data: lucros,
                borderColor: "#6EE7B7",
                backgroundColor: "rgba(110, 231, 183, 0.06)",
                borderWidth: 2,
                borderDash:[5,5],
                tension: 0.35,
                fill: false,
                pointRadius: 3.5,
                pointBackgroundColor: "#6EE7B7"
            });
        }

        this.chartEvolucao = new Chart(ctx, {
            type: "line",
            data: { labels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 850, easing: "easeOutQuart" },
                plugins: {
                    legend: { labels: { color: "#9CA3AF", boxWidth: 12 } }
                },
                scales: {
                    x: { ticks: { color: "#9CA3AF" }, grid: { color: "rgba(255,255,255,0.04)" } },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: "#9CA3AF",
                            callback: (v) => "R$ " + Number(v).toLocaleString("pt-BR")
                        },
                        grid: { color: "rgba(255,255,255,0.05)" }
                    }
                }
            }
        });
    },

    renderizarGraficoBarrasDia(produtos) {
        const ctx = document.getElementById("chart-evolucao");
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartEvolucao) this.chartEvolucao.destroy();

        const top = (produtos || []).slice(0, 8);
        this.chartEvolucao = new Chart(ctx, {
            type: "bar",
            data: {
                labels: top.map((p) => p.produto_nome),
                datasets: [
                    {
                        label: "Faturamento (R$)",
                        data: top.map((p) => Number(p.receita_total)),
                        backgroundColor: "#10B981",
                        borderRadius: 6
                    },
                    {
                        label: "Lucro Bruto (R$)",
                        data: top.map((p) => Number(p.lucro_bruto)),
                        backgroundColor: "#047857",
                        borderRadius: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 750, easing: "easeOutQuart" },
                plugins: { legend: { labels: { color: "#9CA3AF" } } },
                scales: {
                    x: { ticks: { color: "#9CA3AF" }, grid: { display: false } },
                    y: { beginAtZero: true, ticks: { color: "#9CA3AF" }, grid: { color: "rgba(255,255,255,0.05)" } }
                }
            }
        });
    },

    renderizarGraficoDistribuicao(produtos) {
        const ctx = document.getElementById("chart-distribuicao");
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartDistribuicao) this.chartDistribuicao.destroy();

        const lista = (produtos || []).slice(0, 5);
        const cores = ["#10B981", "#34D399", "#059669", "#F59E0B", "#6366F1"];

        this.chartDistribuicao = new Chart(ctx, {
            type: "doughnut",
            data: {
                labels: lista.length ? lista.map((p) => p.produto_nome) : ["Sem vendas"],
                datasets: [{
                    data: lista.length ? lista.map((p) => p.quantidade) : 1,
                    backgroundColor: lista.length ? cores : ["#1F2923"],
                    borderColor: "#141C17",
                    borderWidth: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "66%",
                animation: { animateRotate: true, animateScale: true, duration: 850 },
                plugins: {
                    legend: {
                        position: "right",
                        labels: { color: "#9CA3AF", boxWidth: 11, font: { size: 11 } }
                    }
                }
            }
        });
    },

    renderizarRanking(produtos) {
        const container = document.getElementById("dash-ranking-lista");
        if (!container) return;

        if (!produtos || produtos.length === 0) {
            container.innerHTML = '<p style="color:var(--text-muted);font-size:0.88rem;">Nenhuma venda registrada neste recorte.</p>';
            return;
        }

        const top5 = produtos.slice(0, 5);
        const maxQtd = Math.max(...top5.map((p) => p.quantidade), 1);

        container.innerHTML = top5.map((p, idx) => {
            const pct = Math.round((p.quantidade / maxQtd) * 100);
            return `
                <div class="ranking-item">
                    <div class="ranking-top">
                        <span><span class="ranking-pos">${idx + 1}</span><strong>${p.produto_nome}</strong></span>
                        <span style="color:var(--text-secondary);">${p.quantidade} un. • <strong style="color:var(--accent);">${App.formatarMoeda(p.receita_total)}</strong></span>
                    </div>
                    <div class="ranking-bar-bg">
                        <div class="ranking-bar-fill" style="width:${pct}%;animation-delay:${idx * 80}ms;"></div>
                    </div>
                </div>
            `;
        }).join("");
    },

    async carregarAtividadesRecentes() {
        const container = document.getElementById("dash-atividades-lista");
        if (!container) return;

        if (App.usuario?.perfil !== "administrador") {
            container.innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem;">Registro detalhado de auditoria disponível para administradores.</p>';
            return;
        }

        try {
            const resp = await App.apiFetch("/api/admin/auditoria?limite=5");
            const logs = resp.auditoria || [];
            if (logs.length === 0) {
                container.innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem;">Nenhuma atividade registrada ainda.</p>';
                return;
            }

            container.innerHTML = logs.map((log, idx) => {
                const dataHora = new Date(log.criado_em).toLocaleString("pt-BR", {
                    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
                });
                return `
                    <div class="activity-item" style="animation-delay:${idx * 70}ms;">
                        <div style="display:flex;gap:10px;">
                            <span class="activity-dot"></span>
                            <div>
                                <div class="activity-desc">${log.descricao}</div>
                                <div class="activity-meta">${log.usuario_nome} • ${dataHora}</div>
                            </div>
                        </div>
                    </div>
                `;
            }).join("");
        } catch {
            container.innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem;">Não foi possível carregar atividades.</p>';
        }
    },

        renderizarEstadoVazio(mensagem) {
        const htmlAviso = `
            <div class="empty-state-box">
                <div class="empty-state-icon">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="4" width="18" height="18" rx="2"></rect>
                        <line x1="16" y1="2" x2="16" y2="6"></line>
                        <line x1="8" y1="2" x2="8" y2="6"></line>
                        <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                </div>
                <strong style="font-size:0.95rem;margin-bottom:4px;">${mensagem}</strong>
                <p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:14px;">
                    Abra um período de apuração para começar a registrar vendas e acompanhar seus gráficos.
                </p>
                <button type="button" class="btn btn-primary btn-shine" onclick="App.navegarPara('periodos')">
                    Ir para Períodos
                </button>
            </div>
        `;

        const boxEvolucao = document.getElementById("chart-evolucao")?.parentElement;
        const boxDist = document.getElementById("chart-distribuicao")?.parentElement;
        if (boxEvolucao) boxEvolucao.innerHTML = htmlAviso;
        if (boxDist) {
            boxDist.innerHTML = `
                <div class="empty-state-box">
                    <p style="font-size:0.85rem;color:var(--text-muted);">Aguardando lançamentos de vendas para exibir a distribuição.</p>
                </div>
            `;
        }

        document.getElementById("dash-ranking-lista").innerHTML =
            `<p style="color:var(--text-muted);font-size:0.86rem;">Nenhum produto vendido ainda.</p>`;
        document.getElementById("dash-atividades-lista").innerHTML =
            `<p style="color:var(--text-muted);font-size:0.86rem;">As ações realizadas aparecerão aqui em tempo real.</p>`;
    }

};

window.addEventListener("app:ready", () => DashboardModule.inicializar());
window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "dashboard") DashboardModule.carregarDados();
});
