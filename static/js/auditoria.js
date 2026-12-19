const AuditoriaModule = {
    registros: [],
    entidadeFiltro: "",
    termoBusca: "",
    modoVisao: "tabela",
    paginaAtual: 1,
    itensPorPagina: 12,
    registroSelecionadoId: null,
    renderizadoBase: false,

    classificarEvento(acao) {
        const mapa = {
            LOGIN: { rotulo: "Login", classe: "neutro", admin: false },
            LOGOUT: { rotulo: "Logout", classe: "neutro", admin: false },
            CRIAR_PRODUTO: { rotulo: "Cadastro de Produto", classe: "verde", admin: true },
            EDITAR_PRODUTO: { rotulo: "Atualização de Produto", classe: "azul", admin: true },
            ATIVAR_PRODUTO: { rotulo: "Ativação de Produto", classe: "verde", admin: true },
            DESATIVAR_PRODUTO: { rotulo: "Desativação de Produto", classe: "ambar", admin: true },
            ABRIR_DIA: { rotulo: "Abertura de Dia", classe: "neutro", admin: false },
            LANCAR_ITEM_VENDA: { rotulo: "Venda Registrada", classe: "verde", admin: false },
            SOMAR_ITEM_VENDA: { rotulo: "Venda Adicionada", classe: "verde", admin: false },
            AJUSTAR_QUANTIDADE_ITEM: { rotulo: "Ajuste de Quantidade", classe: "azul", admin: false },
            REMOVER_ITEM_VENDA: { rotulo: "Item Zerado", classe: "ambar", admin: false },
            FECHAR_DIA: { rotulo: "Fechamento de Dia", classe: "verde", admin: false },
            REABRIR_DIA_ADMIN: { rotulo: "Reabertura Admin", classe: "ambar", admin: true },
            INICIAR_PERIODO: { rotulo: "Início de Período", classe: "verde", admin: true },
            ENCERRAR_PERIODO: { rotulo: "Encerramento de Período", classe: "verde-destaque", admin: true },
            CRIAR_USUARIO: { rotulo: "Criação de Usuário", classe: "verde", admin: true },
            ATUALIZAR_USUARIO: { rotulo: "Alteração de Usuário", classe: "ambar", admin: true }
        };
        return mapa[acao] || { rotulo: acao, classe: "neutro", admin: false };
    },

    montarEstruturaBase() {
        const container = document.getElementById("view-auditoria");
        if (!container || this.renderizadoBase) return;

        container.innerHTML = [
            '<div class="auditoria-header">',
            '  <div class="auditoria-title-group">',
            '    <div class="page-badge-icon" aria-hidden="true">',
            '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
            '    </div>',
            '    <div>',
            '      <h2 class="greeting-title">Auditoria &amp; Rastreabilidade</h2>',
            '      <p class="greeting-sub">Histórico cronológico imutável das operações do sistema</p>',
            '    </div>',
            '  </div>',
            '  <div class="integrity-pill" title="Protegido por trigger e permissões no PostgreSQL">',
            '    <span>🔒</span><span>Append-Only • Somente Leitura</span>',
            '  </div>',
            '</div>',

            '<div class="kpi-grid">',
            '  <article class="kpi-card"><div class="kpi-icon">#</div><div><div class="kpi-label">Registros Carregados</div><div id="aud-kpi-total" class="kpi-value">0</div><div class="kpi-sub">Eventos rastreados</div></div></article>',
            '  <article class="kpi-card"><div class="kpi-icon">◷</div><div><div class="kpi-label">Atividades Hoje</div><div id="aud-kpi-hoje" class="kpi-value">0</div><div class="kpi-sub">Operações na data atual</div></div></article>',
            '  <article class="kpi-card"><div class="kpi-icon">☺</div><div><div class="kpi-label">Usuários Ativos</div><div id="aud-kpi-usuarios" class="kpi-value">0</div><div class="kpi-sub">Autores nos registros</div></div></article>',
            '  <article class="kpi-card"><div class="kpi-icon">★</div><div><div class="kpi-label">Eventos Administrativos</div><div id="aud-kpi-admin" class="kpi-value">0</div><div class="kpi-sub">Ações críticas auditadas</div></div></article>',
            '</div>',

            '<div class="auditoria-toolbar">',
            '  <div class="search-input-wrap">',
            '    <input type="text" id="aud-busca-input" class="form-input" placeholder="Filtrar por usuário ou descrição...">',
            '  </div>',
            '  <div class="toolbar-controls">',
            '    <select id="aud-filtro-entidade" class="form-input" style="padding:8px 12px;width:auto;">',
            '      <option value="">Todas as entidades</option>',
            '      <option value="vendas">Vendas / Dias</option>',
            '      <option value="itens_vendidos">Itens Vendidos</option>',
            '      <option value="periodos">Períodos</option>',
            '      <option value="produtos">Produtos</option>',
            '      <option value="usuarios">Usuários</option>',
            '    </select>',
            '    <div class="segmented-control">',
            '      <button type="button" class="seg-btn ativo" data-aud-visao="tabela">Tabela</button>',
            '      <button type="button" class="seg-btn" data-aud-visao="timeline">Linha do Tempo</button>',
            '    </div>',
            '  </div>',
            '</div>',

            '<div id="auditoria-workspace" class="auditoria-workspace">',
            '  <div id="auditoria-lista-col"></div>',
            '  <div id="auditoria-detalhe-col" style="display:none;"></div>',
            '</div>'
        ].join("");

        this.vincularEventos();
        this.renderizadoBase = true;
    },
    vincularEventos() {
        let timerBusca = null;
        document.getElementById("aud-busca-input")?.addEventListener("input", (e) => {
            clearTimeout(timerBusca);
            const ws = document.getElementById("auditoria-workspace");
            ws?.classList.add("filtrando");
            timerBusca = setTimeout(() => {
                this.termoBusca = e.target.value.trim().toLowerCase();
                this.paginaAtual = 1;
                this.renderizarLista();
                ws?.classList.remove("filtrando");
            }, 160);
        });

        document.getElementById("aud-filtro-entidade")?.addEventListener("change", async (e) => {
            this.entidadeFiltro = e.target.value;
            this.paginaAtual = 1;
            this.registroSelecionadoId = null;
            await this.carregarRegistros();
        });

        document.querySelectorAll("[data-aud-visao]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-aud-visao]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.modoVisao = btn.dataset.audVisao;
                this.renderizarLista();
            });
        });
    },

    async inicializarTela() {
        if (App.usuario?.perfil !== "administrador") {
            const container = document.getElementById("view-auditoria");
            if (container) {
                container.innerHTML = '<div class="empty-state-box"><strong>Acesso restrito a administradores.</strong></div>';
            }
            return;
        }
        this.montarEstruturaBase();
        await this.carregarRegistros();
    },

    async carregarRegistros() {
        const ws = document.getElementById("auditoria-workspace");
        ws?.classList.add("filtrando");

        try {
            const query = this.entidadeFiltro
                ? `?limite=250&entidade=${encodeURIComponent(this.entidadeFiltro)}`
                : "?limite=250";
            const resp = await App.apiFetch(`/api/admin/auditoria${query}`);
            this.registros = resp.auditoria || [];

            this.atualizarIndicadores();
            this.renderizarLista();
            this.renderizarPainelDetalhes();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        } finally {
            setTimeout(() => ws?.classList.remove("filtrando"), 140);
        }
    },

    atualizarIndicadores() {
        const hojeIso = new Date().toISOString().split("T")[0];
        let hojeCount = 0;
        let adminCount = 0;
        const autores = new Set();

        this.registros.forEach((r) => {
            if (r.criado_em && r.criado_em.startsWith(hojeIso)) hojeCount += 1;
            if (this.classificarEvento(r.acao).admin) adminCount += 1;
            if (r.usuario_nome) autores.add(r.usuario_nome);
        });

        App.animarContador(document.getElementById("aud-kpi-total"), this.registros.length, { duracao: 500 });
        App.animarContador(document.getElementById("aud-kpi-hoje"), hojeCount, { duracao: 500 });
        App.animarContador(document.getElementById("aud-kpi-usuarios"), autores.size, { duracao: 500 });
        App.animarContador(document.getElementById("aud-kpi-admin"), adminCount, { duracao: 500 });
    },

    obterRegistrosFiltrados() {
        return this.registros.filter((r) => {
            if (!this.termoBusca) return true;
            const texto = `${r.usuario_nome} ${r.descricao} ${r.acao} ${r.entidade}`.toLowerCase();
            return texto.includes(this.termoBusca);
        });
    },

    formatarDataHora(iso) {
        if (!iso) return "—";
        return new Date(iso).toLocaleString("pt-BR", {
            day: "2-digit", month: "2-digit", year: "numeric",
            hour: "2-digit", minute: "2-digit", second: "2-digit"
        });
    },

    renderizarLista() {
        const colLista = document.getElementById("auditoria-lista-col");
        if (!colLista) return;

        const filtrados = this.obterRegistrosFiltrados();
        if (filtrados.length === 0) {
            colLista.innerHTML = '<div class="empty-state-box"><strong>Nenhum registro de auditoria encontrado.</strong></div>';
            return;
        }

        if (this.modoVisao === "timeline") {
            const recentes = filtrados.slice(0, 30);
            colLista.innerHTML = [
                '<div class="panel-card">',
                '  <div class="panel-header"><h3 class="panel-title">Linha do Tempo Cronológica</h3><span style="font-size:0.8rem;color:var(--text-secondary);">Clique em um evento para inspecionar</span></div>',
                '  <div class="timeline-container">',
                recentes.map((r, idx) => {
                    const meta = this.classificarEvento(r.acao);
                    const sel = this.registroSelecionadoId === r.id ? "selecionado" : "";
                    return [
                        `<div class="timeline-event ${meta.classe} ${sel}" style="animation-delay:${idx * 35}ms;" onclick="AuditoriaModule.selecionarRegistro(${r.id})">`,
                        `  <span class="timeline-node" style="animation-delay:${idx * 35}ms;"></span>`,
                        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:5px;">',
                        `    <span class="audit-badge ${meta.classe}">${meta.rotulo}</span>`,
                        `    <span style="font-size:0.76rem;color:var(--text-muted);">${this.formatarDataHora(r.criado_em)}</span>`,
                        '  </div>',
                        `  <div style="font-size:0.88rem;color:var(--text-primary);">${r.descricao}</div>`,
                        `  <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:4px;">Por: <strong>${r.usuario_nome}</strong> • Entidade: ${r.entidade}</div>`,
                        '</div>'
                    ].join("");
                }).join(""),
                '  </div>',
                '</div>'
            ].join("");
            return;
        }

        const totalPaginas = Math.max(1, Math.ceil(filtrados.length / this.itensPorPagina));
        if (this.paginaAtual > totalPaginas) this.paginaAtual = totalPaginas;
        const inicio = (this.paginaAtual - 1) * this.itensPorPagina;
        const paginaItens = filtrados.slice(inicio, inicio + this.itensPorPagina);

        const linhasHtml = paginaItens.map((r, idx) => {
            const meta = this.classificarEvento(r.acao);
            const sel = this.registroSelecionadoId === r.id ? "selecionado" : "";
            return [
                `<tr class="${sel}" style="animation-delay:${idx * 25}ms;" onclick="AuditoriaModule.selecionarRegistro(${r.id})">`,
                `  <td style="white-space:nowrap;font-size:0.82rem;color:var(--text-secondary);">${this.formatarDataHora(r.criado_em)}</td>`,
                `  <td><strong>${r.usuario_nome}</strong></td>`,
                `  <td><span class="audit-badge ${meta.classe}">${meta.rotulo}</span></td>`,
                `  <td>${r.descricao}</td>`,
                '</tr>'
            ].join("");
        }).join("");

        colLista.innerHTML = [
            '<div class="audit-table-wrap">',
            '  <table class="audit-table">',
            '    <thead><tr><th>Data / Hora</th><th>Responsável</th><th>Evento</th><th>Descrição</th></tr></thead>',
            `    <tbody>${linhasHtml}</tbody>`,
            '  </table>',
            '  <div class="pagination-bar">',
            `    <span>Página ${this.paginaAtual} de ${totalPaginas} (${filtrados.length} registros)</span>`,
            '    <div style="display:flex;gap:8px;">',
            `      <button type="button" class="btn btn-secondary" style="padding:5px 10px;font-size:0.78rem;" ${this.paginaAtual <= 1 ? "disabled" : ""} onclick="AuditoriaModule.mudarPagina(-1)">Anterior</button>`,
            `      <button type="button" class="btn btn-secondary" style="padding:5px 10px;font-size:0.78rem;" ${this.paginaAtual >= totalPaginas ? "disabled" : ""} onclick="AuditoriaModule.mudarPagina(1)">Próxima</button>`,
            '    </div>',
            '  </div>',
            '</div>'
        ].join("");
    },
    mudarPagina(delta) {
        this.paginaAtual += delta;
        this.renderizarLista();
    },

    selecionarRegistro(registroId) {
        this.registroSelecionadoId = this.registroSelecionadoId === registroId ? null : registroId;
        this.renderizarLista();
        this.renderizarPainelDetalhes();
    },

    _formatarObjetoDiff(obj) {
        if (!obj || typeof obj !== "object" || Object.keys(obj).length === 0) {
            return '<span style="color:var(--text-muted);font-style:italic;">Não aplicável</span>';
        }
        return [
            '<div class="diff-kv-list">',
            Object.entries(obj).map(([chave, valor]) => {
                const rotulo = chave.replace(/_/g, " ");
                const valTxt = valor === null ? "—" : String(valor);
                return `<div><span style="color:var(--text-secondary);text-transform:capitalize;">${rotulo}:</span> <strong style="color:var(--text-primary);">${valTxt}</strong></div>`;
            }).join(""),
            '</div>'
        ].join("");
    },

    renderizarPainelDetalhes() {
        const ws = document.getElementById("auditoria-workspace");
        const colDetalhe = document.getElementById("auditoria-detalhe-col");
        if (!ws || !colDetalhe) return;

        const reg = this.registros.find((r) => r.id === this.registroSelecionadoId);
        if (!reg) {
            ws.classList.remove("com-detalhe");
            colDetalhe.style.display = "none";
            colDetalhe.innerHTML = "";
            return;
        }

        const meta = this.classificarEvento(reg.acao);
        ws.classList.add("com-detalhe");
        colDetalhe.style.display = "block";

        colDetalhe.innerHTML = [
            '<aside class="audit-detail-drawer">',
            '  <div class="panel-header">',
            '    <h3 class="panel-title">Detalhes da Operação</h3>',
            '    <button type="button" class="btn-icon" aria-label="Fechar detalhes" onclick="AuditoriaModule.selecionarRegistro(null)">✕</button>',
            '  </div>',

            '  <div class="detail-meta-block">',
            '    <div class="detail-meta-label">Ação Executada</div>',
            `    <div class="detail-meta-value" style="margin-top:6px;"><span class="audit-badge ${meta.classe}">${meta.rotulo}</span></div>`,
            '  </div>',

            '  <div class="detail-meta-block">',
            '    <div class="detail-meta-label">Usuário Responsável</div>',
            `    <div class="detail-meta-value">${reg.usuario_nome}</div>`,
            `    <div style="font-size:0.78rem;color:var(--text-secondary);">${reg.usuario_email || "Origem interna"}</div>`,
            '  </div>',

            '  <div class="detail-meta-block">',
            '    <div class="detail-meta-label">Data, Horário &amp; Entidade</div>',
            `    <div class="detail-meta-value">${this.formatarDataHora(reg.criado_em)}</div>`,
            `    <div style="font-size:0.78rem;color:var(--text-secondary);">Entidade: ${reg.entidade} • Registro #${reg.registro_id || "—"} (${reg.origem})</div>`,
            '  </div>',

            '  <div class="detail-meta-block">',
            '    <div class="detail-meta-label">Descrição da Operação</div>',
            `    <div style="font-size:0.88rem;color:var(--text-primary);margin-top:4px;">${reg.descricao}</div>`,
            '  </div>',

            '  <div>',
            '    <div class="detail-meta-label">Alterações Registradas</div>',
            '    <div class="diff-grid">',
            '      <div class="diff-box">',
            '        <div style="font-size:0.74rem;font-weight:700;color:var(--text-secondary);">DADOS ANTERIORES</div>',
            `        ${this._formatarObjetoDiff(reg.dados_anteriores)}`,
            '      </div>',
            '      <div class="diff-box novo">',
            '        <div style="font-size:0.74rem;font-weight:700;color:var(--accent);">NOVOS DADOS</div>',
            `        ${this._formatarObjetoDiff(reg.dados_novos)}`,
            '      </div>',
            '    </div>',
            '  </div>',
            '</aside>'
        ].join("");
    }
};

window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "auditoria") AuditoriaModule.inicializarTela();
});
