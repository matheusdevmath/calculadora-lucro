window.App = {
    usuario: null,
    periodoAtivo: null,
    viewAtual: "dashboard",

    formatarMoeda(valor) {
        const num = Number(valor || 0);
        return num.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    },

    formatarDataBR(isoDate) {
        if (!isoDate) return "—";
        const partes = String(isoDate).split("T")[0].split("-");
        if (partes.length !== 3) return isoDate;
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    },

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
        }, 3600);
    },

    async apiFetch(url, options = {}) {
        const config = {
            headers: { "Content-Type": "application/json", ...(options.headers || {}) },
            ...options
        };
        const resp = await fetch(url, config);
        if (resp.status === 401) {
            window.location.href = "/login";
            throw new Error("Sessão expirada.");
        }
        const dados = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            throw new Error(dados.erro || "Erro ao processar solicitação.");
        }
        return dados;
    },

    animarContador(elemento, valorFinal, { moeda = false, duracao = 650 } = {}) {
        if (!elemento) return;
        const alvo = Number(valorFinal || 0);
        const inicio = performance.now();

        const atualizar = (agora) => {
            const progresso = Math.min((agora - inicio) / duracao, 1);
            const ease = 1 - Math.pow(1 - progresso, 3);
            const atual = alvo * ease;

            elemento.textContent = moeda
                ? this.formatarMoeda(atual)
                : Math.round(atual).toLocaleString("pt-BR");

            if (progresso < 1) {
                requestAnimationFrame(atualizar);
            } else {
                elemento.textContent = moeda
                    ? this.formatarMoeda(alvo)
                    : Math.round(alvo).toLocaleString("pt-BR");
            }
        };

        requestAnimationFrame(atualizar);
    },

    abrirModal({ titulo, htmlCorpo, botoes = [] }) {
        const backdrop = document.getElementById("app-modal-backdrop");
        const tituloEl = document.getElementById("modal-titulo");
        const corpoEl = document.getElementById("modal-corpo");
        const acoesEl = document.getElementById("modal-acoes");

        tituloEl.textContent = titulo;
        corpoEl.innerHTML = htmlCorpo;
        acoesEl.innerHTML = "";

        botoes.forEach((btnCfg) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `btn ${btnCfg.classe || "btn-secondary"}`;
            btn.textContent = btnCfg.texto;
            btn.addEventListener("click", () => {
                if (btnCfg.onClick) btnCfg.onClick(btn);
            });
            acoesEl.appendChild(btn);
        });

        backdrop.style.display = "flex";
    },

    fecharModal() {
        const backdrop = document.getElementById("app-modal-backdrop");
        if (backdrop) backdrop.style.display = "none";
    },

    navegarPara(nomeView) {
        this.viewAtual = nomeView;

        document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
            btn.classList.toggle("ativo", btn.dataset.view === nomeView);
        });

        document.querySelectorAll(".app-view").forEach((sec) => {
            if (sec.id === `view-${nomeView}`) {
                sec.style.display = "block";
                sec.classList.remove("view-enter");
                void sec.offsetWidth;
                sec.classList.add("view-enter");
            } else {
                sec.style.display = "none";
            }
        });

        const sidebar = document.getElementById("sidebar");
        if (sidebar) sidebar.classList.remove("aberta-mobile");

        window.dispatchEvent(new CustomEvent("view:changed", { detail: { view: nomeView } }));
    },

    async atualizarContextoGlobal() {
        try {
            const me = await this.apiFetch("/api/auth/me");
            this.usuario = me.usuario;

            const primeiroNome = this.usuario.nome.split(" ")[0];
            document.getElementById("topbar-saudacao").textContent = `Olá, ${primeiroNome}!`;
            document.getElementById("sidebar-perfil").textContent =
                this.usuario.perfil === "administrador" ? "Administrador" : "Operador";

            if (this.usuario.perfil === "administrador") {
                document.querySelectorAll(".apenas-admin").forEach((el) => {
                    el.style.display = "flex";
                });
            }

            const resPeriodo = await this.apiFetch("/api/periodos/ativo");
            this.periodoAtivo = resPeriodo.periodo;

            const dot = document.getElementById("topbar-periodo-dot");
            const txt = document.getElementById("topbar-periodo-texto");

            if (this.periodoAtivo) {
                dot.classList.remove("alerta");
                txt.textContent = `Período Aberto: desde ${this.formatarDataBR(this.periodoAtivo.data_inicio)}`;
            } else {
                dot.classList.add("alerta");
                txt.textContent = "Nenhum período aberto";
            }
        } catch (err) {
            this.mostrarToast(err.message, "erro");
        }
    }
};

document.addEventListener("DOMContentLoaded", async () => {
    const sidebar = document.getElementById("sidebar");
    document.getElementById("btn-toggle-sidebar")?.addEventListener("click", () => {
        if (window.innerWidth <= 768) {
            sidebar.classList.toggle("aberta-mobile");
        } else {
            sidebar.classList.toggle("recolhida");
        }
    });

    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
        btn.addEventListener("click", () => App.navegarPara(btn.dataset.view));
    });

    document.getElementById("modal-fechar")?.addEventListener("click", () => App.fecharModal());
    document.getElementById("app-modal-backdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "app-modal-backdrop") App.fecharModal();
    });

    document.getElementById("btn-sair")?.addEventListener("click", async () => {
        try {
            await App.apiFetch("/api/auth/logout", { method: "POST" });
        } finally {
            window.location.href = "/login";
        }
    });

    await App.atualizarContextoGlobal();
    window.dispatchEvent(new CustomEvent("app:ready"));
});
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
}
