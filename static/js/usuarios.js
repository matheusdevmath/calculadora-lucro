const UsuariosModule = {
    listaUsuarios: [],
    filtroPerfil: "todos",
    termoBusca: "",
    renderizadoBase: false,

    montarEstruturaBase() {
        const container = document.getElementById("view-usuarios");
        if (!container || this.renderizadoBase) return;

        container.innerHTML = [
            '<div class="usuarios-header">',
            '  <div class="usuarios-title-group">',
            '    <div class="page-badge-icon" aria-hidden="true">',
            '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
            '    </div>',
            '    <div>',
            '      <h2 class="greeting-title">Gestão de Usuários</h2>',
            '      <p class="greeting-sub">Controle de contas, perfis de acesso e permissões administrativas</p>',
            '    </div>',
            '  </div>',
            '  <button type="button" id="btn-novo-usuario" class="btn btn-primary btn-shine">+ Novo Usuário</button>',
            '</div>',

            '<div class="usuarios-stats-grid">',
            '  <div class="user-stat-card"><div><span class="kpi-label">Total de Contas</span><strong id="usr-stat-total" style="font-size:1.35rem;">0</strong></div></div>',
            '  <div class="user-stat-card"><div><span class="kpi-label">Administradores Ativos</span><strong id="usr-stat-admins" style="font-size:1.35rem;color:var(--accent);">0</strong></div></div>',
            '  <div class="user-stat-card"><div><span class="kpi-label">Operadores Ativos</span><strong id="usr-stat-ops" style="font-size:1.35rem;color:#93C5FD;">0</strong></div></div>',
            '</div>',

            '<div class="produtos-toolbar">',
            '  <div class="search-input-wrap">',
            '    <input type="text" id="usr-busca-input" class="form-input" placeholder="Buscar usuário por nome ou e-mail...">',
            '  </div>',
            '  <div class="segmented-control" role="tablist">',
            '    <button type="button" class="seg-btn ativo" data-usr-filtro="todos">Todos</button>',
            '    <button type="button" class="seg-btn" data-usr-filtro="administrador">Administradores</button>',
            '    <button type="button" class="seg-btn" data-usr-filtro="operador">Operadores</button>',
            '    <button type="button" class="seg-btn" data-usr-filtro="inativos">Inativos</button>',
            '  </div>',
            '</div>',

            '<div id="usuarios-cards-container"></div>',

            '<div id="modal-novo-usuario" class="modal-produto-backdrop" role="dialog" aria-modal="true">',
            '  <div class="modal-produto-card">',
            '    <div class="panel-header">',
            '      <h3 class="panel-title">Cadastrar Novo Usuário</h3>',
            '      <button type="button" id="btn-fechar-modal-usr" class="btn-icon" aria-label="Fechar">✕</button>',
            '    </div>',
            '    <form id="form-novo-usuario" novalidate>',
            '      <div class="form-group">',
            '        <label class="form-label" for="usr-nome">Nome Completo</label>',
            '        <input type="text" id="usr-nome" class="form-input" placeholder="Ex: João Silva" required>',
            '      </div>',
            '      <div class="form-group">',
            '        <label class="form-label" for="usr-email">E-mail de Acesso</label>',
            '        <input type="email" id="usr-email" class="form-input" placeholder="joao@empresa.com" required>',
            '      </div>',
            '      <div class="form-group">',
            '        <label class="form-label" for="usr-senha">Senha Inicial (mín. 6 caracteres)</label>',
            '        <input type="password" id="usr-senha" class="form-input" placeholder="••••••••" required>',
            '      </div>',
            '      <div class="form-group">',
            '        <label class="form-label" for="usr-perfil">Nível de Permissão</label>',
            '        <select id="usr-perfil" class="form-input">',
            '          <option value="operador">Operador (Lançamento de vendas e consulta)</option>',
            '          <option value="administrador">Administrador (Acesso total e gestão)</option>',
            '        </select>',
            '      </div>',
            '      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;">',
            '        <button type="button" id="btn-cancelar-usr" class="btn btn-secondary">Cancelar</button>',
            '        <button type="submit" id="btn-salvar-usr" class="btn btn-primary btn-shine">',
            '          <span id="btn-salvar-usr-conteudo" style="display:inline-flex;align-items:center;gap:8px;">Criar Usuário</span>',
            '        </button>',
            '      </div>',
            '    </form>',
            '  </div>',
            '</div>'
        ].join("");

        this.vincularEventos();
        this.renderizadoBase = true;
    },
    vincularEventos() {
        document.getElementById("btn-novo-usuario")?.addEventListener("click", () => this.abrirModalCadastro());
        document.getElementById("btn-fechar-modal-usr")?.addEventListener("click", () => this.fecharModalCadastro());
        document.getElementById("btn-cancelar-usr")?.addEventListener("click", () => this.fecharModalCadastro());

        document.getElementById("modal-novo-usuario")?.addEventListener("click", (e) => {
            if (e.target.id === "modal-novo-usuario") this.fecharModalCadastro();
        });

        let timerBusca = null;
        document.getElementById("usr-busca-input")?.addEventListener("input", (e) => {
            clearTimeout(timerBusca);
            const grid = document.querySelector(".usuarios-cards-grid");
            if (grid) grid.classList.add("atualizando");
            timerBusca = setTimeout(() => {
                this.termoBusca = e.target.value.trim().toLowerCase();
                this.renderizarLista();
            }, 160);
        });

        document.querySelectorAll("[data-usr-filtro]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-usr-filtro]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.filtroPerfil = btn.dataset.usrFiltro;
                this.renderizarLista();
            });
        });

        document.getElementById("form-novo-usuario")?.addEventListener("submit", (e) => this.criarUsuario(e));
    },

    abrirModalCadastro() {
        document.getElementById("usr-nome").value = "";
        document.getElementById("usr-email").value = "";
        document.getElementById("usr-senha").value = "";
        document.getElementById("usr-perfil").value = "operador";
        document.getElementById("modal-novo-usuario")?.classList.add("aberto");
        setTimeout(() => document.getElementById("usr-nome")?.focus(), 100);
    },

    fecharModalCadastro() {
        document.getElementById("modal-novo-usuario")?.classList.remove("aberto");
    },

    async inicializarTela() {
        if (App.usuario?.perfil !== "administrador") {
            const container = document.getElementById("view-usuarios");
            if (container) {
                container.innerHTML = '<div class="empty-state-box"><strong>Acesso restrito a administradores.</strong></div>';
            }
            return;
        }
        this.montarEstruturaBase();
        await this.carregarUsuarios();
    },

    async carregarUsuarios() {
        try {
            const resp = await App.apiFetch("/api/admin/usuarios");
            this.listaUsuarios = resp.usuarios || [];

            const total = this.listaUsuarios.length;
            const admins = this.listaUsuarios.filter((u) => u.ativo && u.perfil === "administrador").length;
            const ops = this.listaUsuarios.filter((u) => u.ativo && u.perfil === "operador").length;

            document.getElementById("usr-stat-total").textContent = total;
            document.getElementById("usr-stat-admins").textContent = admins;
            document.getElementById("usr-stat-ops").textContent = ops;

            this.renderizarLista();
        } catch (err) {
            App.mostrarToast(err.message, "erro");
        }
    },

    _obterIniciais(nome) {
        const partes = (nome || "U").trim().split(/\s+/);
        if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
        return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    },

    renderizarLista() {
        const container = document.getElementById("usuarios-cards-container");
        if (!container) return;

        const filtrados = this.listaUsuarios.filter((u) => {
            if (this.filtroPerfil === "administrador" && (u.perfil !== "administrador" || !u.ativo)) return false;
            if (this.filtroPerfil === "operador" && (u.perfil !== "operador" || !u.ativo)) return false;
            if (this.filtroPerfil === "inativos" && u.ativo) return false;
            if (this.termoBusca) {
                const alvo = `${u.nome} ${u.email}`.toLowerCase();
                if (!alvo.includes(this.termoBusca)) return false;
            }
            return true;
        });

        if (filtrados.length === 0) {
            container.innerHTML = '<div class="empty-state-box"><strong>Nenhum usuário encontrado para este filtro.</strong></div>';
            return;
        }

        container.innerHTML = [
            '<div class="usuarios-cards-grid">',
            filtrados.map((u, idx) => {
                const iniciais = this._obterIniciais(u.nome);
                const ehAdmin = u.perfil === "administrador";
                const ehProprio = u.id === App.usuario?.id;
                const proximoPerfil = ehAdmin ? "operador" : "administrador";
                const rotuloBotaoPerfil = ehAdmin ? "Tornar Operador" : "Promover a Admin";

                return [
                    `<article class="usuario-card ${u.ativo ? "" : "inativo"}" style="animation-delay:${idx * 45}ms;">`,
                    '  <div class="usuario-card-top">',
                    `    <div class="user-initials">${iniciais}</div>`,
                    '    <div style="min-width:0;flex:1;">',
                    `      <div style="font-weight:600;font-size:0.98rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.nome} ${ehProprio ? "(Você)" : ""}</div>`,
                    `      <div style="font-size:0.8rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.email}</div>`,
                    '    </div>',
                    '  </div>',
                    '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">',
                    `    <span class="perfil-badge ${u.perfil}">${ehAdmin ? "Administrador" : "Operador"}</span>`,
                    `    <span class="produto-status-badge ${u.ativo ? "ativo" : "inativo"}" style="position:static;">${u.ativo ? "Ativo" : "Inativo"}</span>`,
                    '  </div>',
                    '  <div class="usuario-card-actions">',
                    `    <button type="button" class="btn btn-secondary" ${!u.ativo ? "disabled" : ""} onclick="UsuariosModule.confirmarAlteracaoPermissao(${u.id}, '${proximoPerfil}')">${rotuloBotaoPerfil}</button>`,
                    `    <button type="button" class="btn ${u.ativo ? "btn-danger" : "btn-primary"}" onclick="UsuariosModule.confirmarAlteracaoStatus(${u.id}, ${!u.ativo})">${u.ativo ? "Desativar" : "Reativar"}</button>`,
                    '  </div>',
                    '</article>'
                ].join("");
            }).join(""),
            '</div>'
        ].join("");
    },
    async criarUsuario(e) {
        e.preventDefault();
        const btn = document.getElementById("btn-salvar-usr");
        const conteudo = document.getElementById("btn-salvar-usr-conteudo");

        const nome = document.getElementById("usr-nome").value.trim();
        const email = document.getElementById("usr-email").value.trim();
        const senha = document.getElementById("usr-senha").value;
        const perfil = document.getElementById("usr-perfil").value;

        if (!nome || !email || !senha) {
            App.mostrarToast("Preencha nome, e-mail e senha.", "alerta");
            return;
        }

        btn.disabled = true;
        conteudo.innerHTML = '<span class="spinner"></span><span>Criando...</span>';

        try {
            const resp = await App.apiFetch("/api/admin/usuarios", {
                method: "POST",
                body: JSON.stringify({ nome, email, senha, perfil })
            });

            conteudo.innerHTML = '<span>✓ Usuário criado!</span>';
            App.mostrarToast(resp.mensagem || "Usuário cadastrado com sucesso!");
            await this.carregarUsuarios();

            setTimeout(() => {
                this.fecharModalCadastro();
                btn.disabled = false;
                conteudo.textContent = "Criar Usuário";
            }, 420);
        } catch (err) {
            App.mostrarToast(err.message, "erro");
            btn.disabled = false;
            conteudo.textContent = "Criar Usuário";
        }
    },

    confirmarAlteracaoPermissao(usuarioId, novoPerfil) {
        const alvo = this.listaUsuarios.find((u) => u.id === usuarioId);
        if (!alvo) return;

        const promovendo = novoPerfil === "administrador";
        const tituloModal = promovendo ? "Conceder Privilégios Administrativos" : "Remover Privilégios Administrativos";
        const avisoHtml = promovendo
            ? `<div class="security-notice-box promocao"><strong>Atenção de Segurança:</strong> Ao promover <strong>${alvo.nome}</strong> para <strong>Administrador</strong>, esta conta poderá gerenciar produtos, cadastrar/desativar usuários, reabrir dias fechados e encerrar períodos.</div>`
            : `<div class="security-notice-box"><strong>Atenção de Segurança:</strong> Ao alterar <strong>${alvo.nome}</strong> para <strong>Operador</strong>, esta conta perderá o acesso administrativo, gestão de usuários, auditoria e encerramento de períodos.</div>`;

        App.abrirModal({
            titulo: tituloModal,
            htmlCorpo: `${avisoHtml}<p>Confirma a alteração de nível de acesso para <strong>${alvo.email}</strong>?</p>`,
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: promovendo ? "Confirmar Promoção" : "Confirmar Alteração",
                    classe: promovendo ? "btn-primary" : "btn-danger",
                    onClick: async (btnModal) => {
                        btnModal.disabled = true;
                        btnModal.textContent = "Aplicando...";
                        try {
                            await App.apiFetch(`/api/admin/usuarios/${usuarioId}`, {
                                method: "PATCH",
                                body: JSON.stringify({ perfil: novoPerfil, ativo: alvo.ativo })
                            });
                            App.fecharModal();
                            App.mostrarToast(`Permissões de ${alvo.nome} atualizadas com sucesso!`);
                            await this.carregarUsuarios();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Confirmar";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    confirmarAlteracaoStatus(usuarioId, novoAtivo) {
        const alvo = this.listaUsuarios.find((u) => u.id === usuarioId);
        if (!alvo) return;

        const titulo = novoAtivo ? "Reativar Conta de Usuário" : "Desativar Conta de Usuário";
        const texto = novoAtivo
            ? `<p>Deseja reativar o acesso de <strong>${alvo.nome}</strong> (${alvo.email}) ao sistema?</p>`
            : `<div class="security-notice-box"><strong>Segurança e Auditoria:</strong> A conta de <strong>${alvo.nome}</strong> será bloqueada imediatamente, mas todo o histórico de lançamentos e auditoria será preservado.</div><p>Confirmar desativação?</p>`;

        App.abrirModal({
            titulo,
            htmlCorpo: texto,
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => App.fecharModal() },
                {
                    texto: novoAtivo ? "Reativar Conta" : "Desativar Conta",
                    classe: novoAtivo ? "btn-primary" : "btn-danger",
                    onClick: async (btnModal) => {
                        btnModal.disabled = true;
                        btnModal.textContent = "Processando...";
                        try {
                            await App.apiFetch(`/api/admin/usuarios/${usuarioId}`, {
                                method: "PATCH",
                                body: JSON.stringify({ perfil: alvo.perfil, ativo: novoAtivo })
                            });
                            App.fecharModal();
                            App.mostrarToast(novoAtivo ? "Conta reativada!" : "Conta desativada com segurança.");
                            await this.carregarUsuarios();
                        } catch (err) {
                            btnModal.disabled = false;
                            btnModal.textContent = "Confirmar";
                            App.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    }
};

window.addEventListener("view:changed", (e) => {
    if (e.detail.view === "usuarios") UsuariosModule.inicializarTela();
});
