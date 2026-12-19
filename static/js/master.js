const MasterApp = {
    codigos: [],
    empresas: [],
    abaAtiva: "codigos",
    termoBusca: "",

    mostrarToast(mensagem, tipo = "sucesso") {
        const container = document.getElementById("toast-container");
        if (!container) return;
        const toast = document.createElement("div");
        toast.className = `toast ${tipo}`;
        toast.textContent = mensagem;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateX(20px)";
            toast.style.transition = "all 240ms ease";
            setTimeout(() => toast.remove(), 250);
        }, 3500);
    },

    async apiFetch(url, options = {}) {
        const resp = await fetch(url, {
            headers: { "Content-Type": "application/json", ...(options.headers || {}) },
            ...options
        });
        const dados = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            const err = new Error(dados.erro || "Erro na solicitação.");
            err.status = resp.status;
            throw err;
        }
        return dados;
    },

    abrirModal({ titulo, htmlCorpo, botoes = [] }) {
        const backdrop = document.getElementById("app-modal-backdrop");
        document.getElementById("modal-titulo").textContent = titulo;
        document.getElementById("modal-corpo").innerHTML = htmlCorpo;
        const acoes = document.getElementById("modal-acoes");
        acoes.innerHTML = "";

        botoes.forEach((cfg) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `btn ${cfg.classe || "btn-secondary"}`;
            btn.textContent = cfg.texto;
            btn.addEventListener("click", () => cfg.onClick && cfg.onClick(btn));
            acoes.appendChild(btn);
        });
        backdrop.style.display = "flex";
    },

    fecharModal() {
        document.getElementById("app-modal-backdrop").style.display = "none";
    },

    async inicializar() {
        this.vincularEventos();
        await this.carregarDados();
    },

    vincularEventos() {
        document.getElementById("form-master-login")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const senha = document.getElementById("master-senha-input").value;
            const btn = document.getElementById("btn-master-entrar");
            btn.disabled = true;
            btn.textContent = "Validando...";
            try {
                await this.apiFetch("/api/master/login", {
                    method: "POST",
                    body: JSON.stringify({ senha })
                });
                document.getElementById("master-auth-section").style.display = "none";
                document.getElementById("master-panel-section").style.display = "block";
                await this.carregarDados();
            } catch (err) {
                this.mostrarToast(err.message, "erro");
            } finally {
                btn.disabled = false;
                btn.textContent = "Desbloquear Painel";
            }
        });

        document.getElementById("btn-master-sair")?.addEventListener("click", async () => {
            await this.apiFetch("/api/master/logout", { method: "POST" });
            window.location.reload();
        });

        document.getElementById("btn-abrir-gerar-codigo")?.addEventListener("click", () => {
            document.getElementById("cod-observacao").value = "";
            document.getElementById("modal-gerar-codigo").classList.add("aberto");
            setTimeout(() => document.getElementById("cod-observacao").focus(), 90);
        });

        document.getElementById("btn-fechar-modal-cod")?.addEventListener("click", () => {
            document.getElementById("modal-gerar-codigo").classList.remove("aberto");
        });
        document.getElementById("btn-cancelar-cod")?.addEventListener("click", () => {
            document.getElementById("modal-gerar-codigo").classList.remove("aberto");
        });

        document.getElementById("form-gerar-codigo")?.addEventListener("submit", (e) => this.gerarCodigo(e));

        document.querySelectorAll("[data-mst-aba]").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("[data-mst-aba]").forEach((b) => b.classList.remove("ativo"));
                btn.classList.add("ativo");
                this.abaAtiva = btn.dataset.mstAba;
                this.renderizarLista();
            });
        });

        document.getElementById("mst-busca-input")?.addEventListener("input", (e) => {
            this.termoBusca = e.target.value.trim().toLowerCase();
            this.renderizarLista();
        });

        document.getElementById("modal-fechar")?.addEventListener("click", () => this.fecharModal());
    },

    async carregarDados() {
        try {
            const dados = await this.apiFetch("/api/master/dados");
            document.getElementById("master-auth-section").style.display = "none";
            document.getElementById("master-panel-section").style.display = "block";

            this.codigos = dados.codigos || [];
            this.empresas = dados.empresas || [];

            const empAtivas = this.empresas.filter((e) => e.ativo).length;
            const codDisp = this.codigos.filter((c) => c.status === "disponivel").length;
            const codUsados = this.codigos.filter((c) => c.status === "usado").length;

            document.getElementById("mst-stat-empresas").textContent = empAtivas;
            document.getElementById("mst-stat-disp").textContent = codDisp;
            document.getElementById("mst-stat-usados").textContent = codUsados;

            this.renderizarLista();
        } catch (err) {
            if (err.status === 401) {
                document.getElementById("master-auth-section").style.display = "block";
                document.getElementById("master-panel-section").style.display = "none";
            } else {
                this.mostrarToast(err.message, "erro");
            }
        }
    },
    async gerarCodigo(e) {
        e.preventDefault();
        const btn = document.getElementById("btn-confirmar-gerar-cod");
        const txt = document.getElementById("btn-gerar-cod-txt");
        const observacao = document.getElementById("cod-observacao").value.trim();

        btn.disabled = true;
        txt.textContent = "Gerando...";

        try {
            const resp = await this.apiFetch("/api/master/codigos", {
                method: "POST",
                body: JSON.stringify({ observacao })
            });
            txt.textContent = "✓ Código Criado!";
            this.mostrarToast(`Código ${resp.codigo.codigo} gerado com sucesso!`);
            await this.carregarDados();

            setTimeout(() => {
                document.getElementById("modal-gerar-codigo").classList.remove("aberto");
                btn.disabled = false;
                txt.textContent = "Gerar Código Agora";
            }, 380);
        } catch (err) {
            this.mostrarToast(err.message, "erro");
            btn.disabled = false;
            txt.textContent = "Gerar Código Agora";
        }
    },

    copiarCodigo(codigo) {
        navigator.clipboard?.writeText(codigo);
        this.mostrarToast(`Código ${codigo} copiado para a área de transferência!`);
    },

    confirmarRevogarCodigo(id, codigo) {
        this.abrirModal({
            titulo: "Revogar Código de Ativação",
            htmlCorpo: `<div class="security-notice-box">O código <strong>${codigo}</strong> será invalidado imediatamente e não poderá ser utilizado por nenhum cliente.</div><p>Confirmar revogação?</p>`,
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => this.fecharModal() },
                {
                    texto: "Revogar Código",
                    classe: "btn-danger",
                    onClick: async (btn) => {
                        btn.disabled = true;
                        try {
                            const resp = await this.apiFetch(`/api/master/codigos/${id}/revogar`, { method: "PATCH" });
                            this.fecharModal();
                            this.mostrarToast(resp.mensagem);
                            await this.carregarDados();
                        } catch (err) {
                            btn.disabled = false;
                            this.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    confirmarStatusEmpresa(id, nome, novoAtivo) {
        const aviso = novoAtivo
            ? `<div class="security-notice-box promocao">Ao reativar <strong>${nome}</strong>, o dono e todos os funcionários vinculados voltarão a acessar o sistema imediatamente.</div>`
            : `<div class="security-notice-box"><strong>Suspensão de Acesso:</strong> Ao suspender <strong>${nome}</strong>, nenhum usuário desta empresa conseguirá fazer login até que você reative a assinatura. Os dados no banco exclusivo permanecem intactos.</div>`;

        this.abrirModal({
            titulo: novoAtivo ? "Reativar Empresa" : "Suspender Empresa",
            htmlCorpo: `${aviso}<p>Confirmar operação?</p>`,
            botoes: [
                { texto: "Cancelar", classe: "btn-secondary", onClick: () => this.fecharModal() },
                {
                    texto: novoAtivo ? "Confirmar Reativação" : "Confirmar Suspensão",
                    classe: novoAtivo ? "btn-primary" : "btn-danger",
                    onClick: async (btn) => {
                        btn.disabled = true;
                        try {
                            const resp = await this.apiFetch(`/api/master/empresas/${id}/status`, {
                                method: "PATCH",
                                body: JSON.stringify({ ativo: novoAtivo })
                            });
                            this.fecharModal();
                            this.mostrarToast(resp.mensagem);
                            await this.carregarDados();
                        } catch (err) {
                            btn.disabled = false;
                            this.mostrarToast(err.message, "erro");
                        }
                    }
                }
            ]
        });
    },

    renderizarLista() {
        const container = document.getElementById("master-lista-container");
        if (!container) return;

        if (this.abaAtiva === "codigos") {
            const filtrados = this.codigos.filter((c) => {
                if (!this.termoBusca) return true;
                const alvo = `${c.codigo} ${c.observacao || ""} ${c.nome_empresa || ""} ${c.usado_por_email || ""}`.toLowerCase();
                return alvo.includes(this.termoBusca);
            });

            if (filtrados.length === 0) {
                container.innerHTML = '<div class="empty-state-box"><strong>Nenhum código encontrado. Clique em "+ Gerar Código" acima.</strong></div>';
                return;
            }

            container.innerHTML = [
                '<div class="usuarios-cards-grid">',
                filtrados.map((c, idx) => {
                    const disp = c.status === "disponivel";
                    const rotuloStatus = disp ? "Disponível" : (c.status === "usado" ? "Resgatado" : "Revogado");
                    const badgeCls = disp ? "ativo" : "inativo";
                    const infoUso = c.status === "usado"
                        ? `Ativado por: <strong>${c.nome_empresa || ""}</strong> (${c.usado_por_email || ""})`
                        : (c.observacao || "Sem observação");

                    return [
                        `<article class="usuario-card ${disp ? "" : "inativo"}" style="animation-delay:${idx * 40}ms;">`,
                        '  <div style="display:flex;justify-content:space-between;align-items:center;">',
                        `    <span class="produto-status-badge ${badgeCls}" style="position:static;">${rotuloStatus}</span>`,
                        `    <span style="font-size:0.75rem;color:var(--text-muted);">${new Date(c.criado_em).toLocaleDateString("pt-BR")}</span>`,
                        '  </div>',
                        `  <div class="codigo-box ${c.status}"><span>${c.codigo}</span></div>`,
                        `  <div style="font-size:0.82rem;color:var(--text-secondary);">${infoUso}</div>`,
                        disp ? [
                            '<div class="usuario-card-actions">',
                            `  <button type="button" class="btn btn-primary" onclick="MasterApp.copiarCodigo('${c.codigo}')">Copiar Código</button>`,
                            `  <button type="button" class="btn btn-danger" onclick="MasterApp.confirmarRevogarCodigo(${c.id}, '${c.codigo}')">Revogar</button>`,
                            '</div>'
                        ].join("") : "",
                        '</article>'
                    ].join("");
                }).join(""),
                '</div>'
            ].join("");
            return;
        }

        const empFiltradas = this.empresas.filter((e) => {
            if (!this.termoBusca) return true;
            return `${e.nome_empresa} ${e.nome_banco}`.toLowerCase().includes(this.termoBusca);
        });

        if (empFiltradas.length === 0) {
            container.innerHTML = '<div class="empty-state-box"><strong>Nenhuma empresa ativada ainda.</strong></div>';
            return;
        }

        container.innerHTML = [
            '<div class="usuarios-cards-grid">',
            empFiltradas.map((e, idx) => [
                `<article class="usuario-card ${e.ativo ? "" : "inativo"}" style="animation-delay:${idx * 40}ms;">`,
                '  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">',
                `    <strong style="font-size:1.05rem;">${e.nome_empresa}</strong>`,
                `    <span class="produto-status-badge ${e.ativo ? "ativo" : "inativo"}" style="position:static;">${e.ativo ? "Ativa" : "Suspensa"}</span>`,
                '  </div>',
                `  <div style="font-size:0.8rem;color:var(--text-secondary);">Banco exclusivo: <code style="color:var(--accent);">${e.nome_banco}</code></div>`,
                `  <div style="font-size:0.8rem;color:var(--text-secondary);">Usuários ativos: <strong>${e.total_usuarios}</strong> • Criada em ${new Date(e.criado_em).toLocaleDateString("pt-BR")}</div>`,
                '  <div class="usuario-card-actions">',
                `    <button type="button" class="btn ${e.ativo ? "btn-danger" : "btn-primary"}" onclick="MasterApp.confirmarStatusEmpresa(${e.id}, '${e.nome_empresa.replace(/'/g, "")}', ${!e.ativo})">${e.ativo ? "Suspender Acesso" : "Reativar Empresa"}</button>`,
                '  </div>',
                '</article>'
            ].join("")).join(""),
            '</div>'
        ].join("");
    }
};

document.addEventListener("DOMContentLoaded", () => MasterApp.inicializar());
