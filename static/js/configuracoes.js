const ConfiguracoesModule = {
    abaAtiva: "visual",
    renderizadoBase: false,
    prefs: {
        sidebarRecolhida: false,
        modoCompacto: false,
        brilhoIntenso: false,
        monograma: "MD"
    },

    carregarPreferenciasLocais() {
        try {
            const salvo = JSON.parse(localStorage.getItem("calc_lucro_prefs") || "{}");
            this.prefs = { ...this.prefs, ...salvo };
        } catch {
            // Ignora erro de leitura do storage
        }
        this.aplicarPreferenciasVisuais();
    },

    aplicarPreferenciasVisuais() {
        const sidebar = document.getElementById("sidebar");
        if (sidebar && window.innerWidth > 768) {
            sidebar.classList.toggle("recolhida", Boolean(this.prefs.sidebarRecolhida));
        }

        document.body.classList.toggle("modo-compacto", Boolean(this.prefs.modoCompacto));
        document.body.classList.toggle("brilho-intenso", Boolean(this.prefs.brilhoIntenso));

        const avatar = document.querySelector(".avatar-md");
        if (avatar && this.prefs.monograma) {
            avatar.textContent = this.prefs.monograma.toUpperCase().slice(0, 3);
        }
    },

    montarEstruturaBase() {
        const container = document.getElementById("view-configuracoes");
        if (!container || this.renderizadoBase) return;

        container.innerHTML = [
            '<div class="config-header">',
            '  <div class="config-title-group">',
            '    <div class="page-badge-icon" aria-hidden="true">',
            '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
            '    </div>',
            '    <div>',
            '      <h2 class="greeting-title">Configurações</h2>',
            '      <p class="greeting-sub">Personalize sua experiência visual e confira os dados da sessão</p>',
            '    </div>',
            '  </div>',
            '</div>',

            '<div class="config-tabs-bar" role="tablist">',
            '  <button type="button" class="config-tab-btn ativo" data-cfg-aba="visual">Preferências Visuais</button>',
            '  <button type="button" class="config-tab-btn" data-cfg-aba="conta">Minha Conta &amp; Sessão</button>',
            '  <button type="button" class="config-tab-btn" data-cfg-aba="sistema">Sobre o Sistema</button>',
            '</div>',

            '<div id="config-conteudo-aba"></div>'
        ].join("");

        document.querySelectorAll("[data-cfg-aba]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-cfg-aba]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.abaAtiva = btn.dataset.cfgAba;
                this.renderizarAba();
            });
        });

        this.renderizadoBase = true;
    },
    renderizarAba() {
        const container = document.getElementById("config-conteudo-aba");
        if (!container) return;

        if (this.abaAtiva === "visual") {
            container.innerHTML = [
                '<div class="config-tab-panel panel-card">',
                '  <div class="panel-header"><h3 class="panel-title">Preferências Visuais e Interface</h3></div>',

                '  <div class="toggle-row">',
                '    <div class="toggle-info">',
                '      <strong>Menu lateral recolhido por padrão</strong>',
                '      <span>Mantém a sidebar compacta em telas maiores para ampliar a área de trabalho</span>',
                '    </div>',
                '    <label class="switch-control">',
                `      <input type="checkbox" id="cfg-toggle-sidebar" ${this.prefs.sidebarRecolhida ? "checked" : ""}>`,
                '      <span class="switch-slider"></span>',
                '    </label>',
                '  </div>',

                '  <div class="toggle-row">',
                '    <div class="toggle-info">',
                '      <strong>Modo de densidade compacta</strong>',
                '      <span>Reduz o espaçamento interno dos cartões para exibir mais dados na tela</span>',
                '    </div>',
                '    <label class="switch-control">',
                `      <input type="checkbox" id="cfg-toggle-compacto" ${this.prefs.modoCompacto ? "checked" : ""}>`,
                '      <span class="switch-slider"></span>',
                '    </label>',
                '  </div>',

                '  <div class="toggle-row">',
                '    <div class="toggle-info">',
                '      <strong>Brilho ambiental verde intenso</strong>',
                '      <span>Realça a iluminação esmeralda e a malha geométrica no plano de fundo</span>',
                '    </div>',
                '    <label class="switch-control">',
                `      <input type="checkbox" id="cfg-toggle-brilho" ${this.prefs.brilhoIntenso ? "checked" : ""}>`,
                '      <span class="switch-slider"></span>',
                '    </label>',
                '  </div>',

                '  <div class="form-group" style="margin-top:18px;max-width:260px;">',
                '    <label class="form-label" for="cfg-monograma">Iniciais / Assinatura no Topo (2 a 3 letras)</label>',
                `    <input type="text" id="cfg-monograma" class="form-input" maxlength="3" value="${this.prefs.monograma}" placeholder="Ex: MD">`,
                '    <span id="cfg-monograma-erro" class="field-error-msg">Informe de 1 a 3 caracteres válidos.</span>',
                '  </div>',

                '  <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">',
                '    <button type="button" id="btn-reset-config" class="btn btn-secondary">Restaurar Padrão</button>',
                '    <button type="button" id="btn-salvar-config" class="btn btn-primary btn-shine">',
                '      <span id="btn-salvar-config-txt" style="display:inline-flex;align-items:center;gap:8px;">Salvar Preferências</span>',
                '    </button>',
                '  </div>',
                '</div>'
            ].join("");

            this.vincularEventosAbaVisual();
            return;
        }

        if (this.abaAtiva === "conta") {
            const u = App.usuario || {};
            container.innerHTML = [
                '<div class="config-tab-panel panel-card">',
                '  <div class="panel-header"><h3 class="panel-title">Dados da Conta Autenticada</h3></div>',
                '  <div class="form-row-2">',
                '    <div class="form-group">',
                '      <label class="form-label">Nome</label>',
                `      <input type="text" class="form-input" value="${u.nome || ""}" disabled>`,
                '    </div>',
                '    <div class="form-group">',
                '      <label class="form-label">E-mail de Login</label>',
                `      <input type="text" class="form-input" value="${u.email || ""}" disabled>`,
                '    </div>',
                '  </div>',
                '  <div class="form-row-2">',
                '    <div class="form-group">',
                '      <label class="form-label">Perfil de Acesso</label>',
                `      <input type="text" class="form-input" value="${u.perfil === "administrador" ? "Administrador" : "Operador"}" disabled>`,
                '    </div>',
                '    <div class="form-group">',
                '      <label class="form-label">Estado da Conta</label>',
                '      <input type="text" class="form-input" value="Ativa • Sessão protegida por cookie HttpOnly" disabled>',
                '    </div>',
                '  </div>',
                '  <p style="font-size:0.82rem;color:var(--text-secondary);margin-top:6px;">Para alterações de perfil ou reativação de contas, utilize a seção <strong>Usuários</strong> (restrita a administradores).</p>',
                '</div>'
            ].join("");
            return;
        }

        container.innerHTML = [
            '<div class="config-tab-panel panel-card">',
            '  <div class="panel-header"><h3 class="panel-title">Sobre a Calculadora de Lucro</h3></div>',
            '  <div class="highlight-stack">',
            '    <div class="highlight-box"><div class="highlight-tag">Escopo de Apuração</div><div class="highlight-name">Controle de Vendas e Lucro Bruto</div><div class="highlight-val">Cálculo exato com valores unitários históricos imutáveis por venda.</div></div>',
            '    <div class="highlight-box"><div class="highlight-tag">Segurança e Rastreabilidade</div><div class="highlight-name">Auditoria Append-Only + PostgreSQL</div><div class="highlight-val">Fechamento diário, reabertura administrativa autenticada e encerramento definitivo de ciclos.</div></div>',
            '    <div class="highlight-box"><div class="highlight-tag">Aplicação Web / PWA</div><div class="highlight-name">Multi-dispositivo e Responsiva</div><div class="highlight-val">Sincronização centralizada em tempo real com o servidor Flask.</div></div>',
            '  </div>',
            '</div>'
        ].join("");
    },
    vincularEventosAbaVisual() {
        document.getElementById("cfg-toggle-sidebar")?.addEventListener("change", (e) => {
            this.prefs.sidebarRecolhida = e.target.checked;
            this.aplicarPreferenciasVisuais();
        });

        document.getElementById("cfg-toggle-compacto")?.addEventListener("change", (e) => {
            this.prefs.modoCompacto = e.target.checked;
            this.aplicarPreferenciasVisuais();
        });

        document.getElementById("cfg-toggle-brilho")?.addEventListener("change", (e) => {
            this.prefs.brilhoIntenso = e.target.checked;
            this.aplicarPreferenciasVisuais();
        });

        const inputMono = document.getElementById("cfg-monograma");
        const erroMono = document.getElementById("cfg-monograma-erro");

        inputMono?.addEventListener("input", (e) => {
            const val = e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
            e.target.value = val;

            if (!val) {
                inputMono.classList.add("campo-invalido");
                erroMono?.classList.add("visivel");
            } else {
                inputMono.classList.remove("campo-invalido");
                erroMono?.classList.remove("visivel");
                this.prefs.monograma = val;
                this.aplicarPreferenciasVisuais();
            }
        });

        document.getElementById("btn-reset-config")?.addEventListener("click", () => {
            this.prefs = {
                sidebarRecolhida: false,
                modoCompacto: false,
                brilhoIntenso: false,
                monograma: "MD"
            };
            localStorage.removeItem("calc_lucro_prefs");
            this.aplicarPreferenciasVisuais();
            this.renderizarAba();
            App.mostrarToast("Preferências restauradas ao padrão.");
        });

        document.getElementById("btn-salvar-config")?.addEventListener("click", () => {
            const valMono = (document.getElementById("cfg-monograma")?.value || "").trim();
            if (!valMono) {
                inputMono?.classList.add("campo-invalido");
                erroMono?.classList.add("visivel");
                App.mostrarToast("Corrija o campo destacado antes de salvar.", "alerta");
                return;
            }

            const btn = document.getElementById("btn-salvar-config");
            const btnTxt = document.getElementById("btn-salvar-config-txt");
            btn.disabled = true;
            btnTxt.innerHTML = '<span class="spinner"></span><span>Salvando...</span>';

            setTimeout(() => {
                this.prefs.monograma = valMono.toUpperCase();
                localStorage.setItem("calc_lucro_prefs", JSON.stringify(this.prefs));
                this.aplicarPreferenciasVisuais();

                btnTxt.innerHTML = '<span>✓ Preferências salvas!</span>';
                App.mostrarToast("Configurações visuais aplicadas e salvas!");

                setTimeout(() => {
                    btn.disabled = false;
                    btnTxt.textContent = "Salvar Preferências";
                }, 900);
            }, 320);
        });
    },

    inicializarTela() {
        this.montarEstruturaBase();
        this.renderizarAba();
    }
};

window.addEventListener("app:ready", () => ConfiguracoesModule.carregarPreferenciasLocais());
window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "configuracoes") ConfiguracoesModule.inicializarTela();
});
