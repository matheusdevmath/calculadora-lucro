-- ============================================================================
-- CALCULADORA DE LUCRO - SCHEMA INICIAL (PARTE 1: TABELAS E RESTRIÇÕES)
-- Executar conectado como proprietário: calc_admin
-- ============================================================================

-- 1. USUÁRIOS
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    perfil VARCHAR(20) NOT NULL CHECK (perfil IN ('administrador', 'operador')),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PRODUTOS
CREATE TABLE produtos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    custo_producao NUMERIC(10, 2) NOT NULL CHECK (custo_producao >= 0),
    preco_venda NUMERIC(10, 2) NOT NULL CHECK (preco_venda >= 0),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_por INTEGER NOT NULL REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PERÍODOS DE APURAÇÃO
CREATE TABLE periodos (
    id SERIAL PRIMARY KEY,
    data_inicio DATE NOT NULL,
    data_fim DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'encerrado')),
    criado_por INTEGER NOT NULL REFERENCES usuarios(id),
    encerrado_por INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    encerrado_em TIMESTAMPTZ,
    CONSTRAINT chk_periodo_datas CHECK (data_fim IS NULL OR data_fim >= data_inicio),
    CONSTRAINT chk_periodo_encerramento CHECK (
        (status = 'aberto' AND data_fim IS NULL AND encerrado_em IS NULL) OR
        (status = 'encerrado' AND data_fim IS NOT NULL AND encerrado_em IS NOT NULL AND encerrado_por IS NOT NULL)
    )
);

-- Garante que exista no máximo UM período aberto por vez no banco inteiro
CREATE UNIQUE INDEX uq_unico_periodo_aberto ON periodos (status) WHERE status = 'aberto';

-- 4. VENDAS (Registro de um dia de funcionamento dentro de um período)
CREATE TABLE vendas (
    id SERIAL PRIMARY KEY,
    periodo_id INTEGER NOT NULL REFERENCES periodos(id),
    data_venda DATE NOT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'fechado', 'reaberto_admin')),
    criado_por INTEGER NOT NULL REFERENCES usuarios(id),
    fechado_por INTEGER REFERENCES usuarios(id),
    fechado_em TIMESTAMPTZ,
    -- Controle de sessão administrativa temporária para reabertura de dia fechado
    reaberto_por INTEGER REFERENCES usuarios(id),
    reaberto_em TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Apenas um registro de venda por data dentro do mesmo período
    CONSTRAINT uq_venda_periodo_data UNIQUE (periodo_id, data_venda)
);

-- 5. ITENS VENDIDOS (Produtos e quantidades lançados em um dia)
CREATE TABLE itens_vendidos (
    id SERIAL PRIMARY KEY,
    venda_id INTEGER NOT NULL REFERENCES vendas(id),
    produto_id INTEGER NOT NULL REFERENCES produtos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    custo_unitario_historico NUMERIC(10, 2) NOT NULL CHECK (custo_unitario_historico >= 0),
    preco_unitario_historico NUMERIC(10, 2) NOT NULL CHECK (preco_unitario_historico >= 0),
    criado_por INTEGER NOT NULL REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Evita duplicidade do mesmo produto no mesmo dia (agrupamento obrigatório)
    CONSTRAINT uq_item_venda_produto UNIQUE (venda_id, produto_id)
);

-- 6. AUDITORIA (Append-only)
CREATE TABLE auditoria (
    id BIGSERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(id),
    acao VARCHAR(80) NOT NULL,
    entidade VARCHAR(50) NOT NULL,
    registro_id VARCHAR(50),
    origem VARCHAR(30) NOT NULL DEFAULT 'backend',
    descricao TEXT NOT NULL,
    dados_anteriores JSONB,
    dados_novos JSONB,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para acelerar consultas dos dashboards e relatórios
CREATE INDEX idx_vendas_periodo ON vendas(periodo_id);
CREATE INDEX idx_vendas_data ON vendas(data_venda);
CREATE INDEX idx_itens_venda_id ON itens_vendidos(venda_id);
CREATE INDEX idx_itens_produto_id ON itens_vendidos(produto_id);
CREATE INDEX idx_auditoria_entidade ON auditoria(entidade, registro_id);
CREATE INDEX idx_auditoria_criado_em ON auditoria(criado_em);
-- ============================================================================
-- CALCULADORA DE LUCRO - SCHEMA INICIAL (PARTE 2: TRIGGERS E PERMISSÕES)
-- Executar conectado como proprietário: calc_admin
-- ============================================================================

-- 1. FUNÇÃO GENÉRICA PARA ATUALIZAR 'atualizado_em'
CREATE OR REPLACE FUNCTION fn_atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_usuarios_updated BEFORE UPDATE ON usuarios
FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_produtos_updated BEFORE UPDATE ON produtos
FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_vendas_updated BEFORE UPDATE ON vendas
FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE TRIGGER trg_itens_updated BEFORE UPDATE ON itens_vendidos
FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();


-- 2. PROTEÇÃO: MANTER PELO MENOS UM ADMINISTRADOR ATIVO
CREATE OR REPLACE FUNCTION fn_proteger_ultimo_admin()
RETURNS TRIGGER AS $$
DECLARE
    total_admins_ativos INTEGER;
BEGIN
    IF OLD.perfil = 'administrador' AND OLD.ativo = TRUE THEN
        IF NEW.perfil <> 'administrador' OR NEW.ativo = FALSE THEN
            SELECT COUNT(*) INTO total_admins_ativos
            FROM usuarios
            WHERE perfil = 'administrador' AND ativo = TRUE AND id <> OLD.id;

            IF total_admins_ativos = 0 THEN
                RAISE EXCEPTION 'Operação bloqueada: o sistema deve manter pelo menos um administrador ativo.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_proteger_ultimo_admin
BEFORE UPDATE ON usuarios
FOR EACH ROW EXECUTE FUNCTION fn_proteger_ultimo_admin();


-- 3. REGRAS DE PERÍODO (BLOQUEIO APÓS ENCERRAMENTO E VALIDAÇÃO DE FECHAMENTO)
CREATE OR REPLACE FUNCTION fn_validar_periodo()
RETURNS TRIGGER AS $$
DECLARE
    dias_pendentes INTEGER;
    ultima_venda DATE;
BEGIN
    -- Período já encerrado é definitivo e somente leitura
    IF OLD.status = 'encerrado' THEN
        RAISE EXCEPTION 'Operação bloqueada: períodos encerrados não podem ser reabertos ou alterados.';
    END IF;

    -- Validações ao encerrar o período
    IF OLD.status = 'aberto' AND NEW.status = 'encerrado' THEN
        -- Verifica se há dias abertos ou em sessão administrativa ativa
        SELECT COUNT(*) INTO dias_pendentes
        FROM vendas
        WHERE periodo_id = OLD.id AND status <> 'fechado';

        IF dias_pendentes > 0 THEN
            RAISE EXCEPTION 'Operação bloqueada: existem dias abertos ou em reabertura administrativa neste período.';
        END IF;

        -- Verifica se a data final não é anterior à última venda registrada
        SELECT MAX(data_venda) INTO ultima_venda
        FROM vendas
        WHERE periodo_id = OLD.id;

        IF ultima_venda IS NOT NULL AND NEW.data_fim < ultima_venda THEN
            RAISE EXCEPTION 'Operação bloqueada: a data final do período não pode ser anterior à última venda registrada (%).', ultima_venda;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_periodo
BEFORE UPDATE ON periodos
FOR EACH ROW EXECUTE FUNCTION fn_validar_periodo();


-- 4. REGRAS DE VENDAS (DIA DE FUNCIONAMENTO)
CREATE OR REPLACE FUNCTION fn_validar_venda()
RETURNS TRIGGER AS $$
DECLARE
    status_periodo VARCHAR(20);
BEGIN
    SELECT status INTO status_periodo FROM periodos WHERE id = NEW.periodo_id;

    IF status_periodo IS NULL THEN
        RAISE EXCEPTION 'Período informado não existe.';
    END IF;

    IF status_periodo = 'encerrado' THEN
        RAISE EXCEPTION 'Operação bloqueada: não é possível criar ou alterar dias em um período encerrado.';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'aberto' THEN
            RAISE EXCEPTION 'Um novo dia de venda deve ser iniciado com status aberto.';
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        -- Impede alterar data ou período de uma venda já criada
        IF NEW.periodo_id <> OLD.periodo_id OR NEW.data_venda <> OLD.data_venda THEN
            RAISE EXCEPTION 'Operação bloqueada: não é permitido alterar a data ou o período de um registro diário.';
        END IF;

        -- Se estava fechado, só pode mudar para 'reaberto_admin'
        IF OLD.status = 'fechado' AND NEW.status <> 'reaberto_admin' THEN
            RAISE EXCEPTION 'Operação bloqueada: um dia fechado precisa ser reaberto administrativamente antes de qualquer alteração.';
        END IF;

        -- Ao fechar o dia, limpa metadados da sessão administrativa temporária
        IF NEW.status = 'fechado' THEN
            NEW.reaberto_por = NULL;
            NEW.reaberto_em = NULL;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_venda
BEFORE INSERT OR UPDATE ON vendas
FOR EACH ROW EXECUTE FUNCTION fn_validar_venda();


-- 5. REGRAS DE ITENS VENDIDOS (BLOQUEIO DE DIA FECHADO E IMUTABILIDADE HISTÓRICA)
CREATE OR REPLACE FUNCTION fn_validar_item_vendido()
RETURNS TRIGGER AS $$
DECLARE
    v_venda_id INTEGER;
    v_status_venda VARCHAR(25);
    v_status_periodo VARCHAR(20);
    v_produto_ativo BOOLEAN;
BEGIN
    v_venda_id := COALESCE(NEW.venda_id, OLD.venda_id);

    SELECT v.status, p.status
    INTO v_status_venda, v_status_periodo
    FROM vendas v
    JOIN periodos p ON p.id = v.periodo_id
    WHERE v.id = v_venda_id;

    IF v_status_periodo = 'encerrado' THEN
        RAISE EXCEPTION 'Operação bloqueada: o período está encerrado.';
    END IF;

    IF v_status_venda = 'fechado' THEN
        RAISE EXCEPTION 'Operação bloqueada: o dia está fechado para lançamentos ou alterações.';
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Apenas produtos ativos podem receber novos lançamentos
        SELECT ativo INTO v_produto_ativo FROM produtos WHERE id = NEW.produto_id;
        IF v_produto_ativo IS NOT TRUE THEN
            RAISE EXCEPTION 'Operação bloqueada: produto inativo ou inexistente não pode ser lançado em novas vendas.';
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        -- Preserva a fotografia histórica de custo, preço e produto
        IF NEW.venda_id <> OLD.venda_id
           OR NEW.produto_id <> OLD.produto_id
           OR NEW.custo_unitario_historico <> OLD.custo_unitario_historico
           OR NEW.preco_unitario_historico <> OLD.preco_unitario_historico THEN
            RAISE EXCEPTION 'Operação bloqueada: custo unitário, preço unitário e produto de um item já vendido são imutáveis.';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_item_vendido
BEFORE INSERT OR UPDATE OR DELETE ON itens_vendidos
FOR EACH ROW EXECUTE FUNCTION fn_validar_item_vendido();


-- 6. AUDITORIA APPEND-ONLY (BLOQUEIA UPDATE E DELETE)
CREATE OR REPLACE FUNCTION fn_bloquear_alteracao_auditoria()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Operação bloqueada: registros de auditoria são imutáveis (append-only).';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auditoria_imutavel
BEFORE UPDATE OR DELETE ON auditoria
FOR EACH ROW EXECUTE FUNCTION fn_bloquear_alteracao_auditoria();


-- 7. AJUSTE DE PERMISSÕES PARA O USUÁRIO DA APLICAÇÃO (calc_app)
-- Garante que calc_app possa remover itens apenas durante edição de dia aberto
GRANT DELETE ON TABLE itens_vendidos TO calc_app;

-- Garante no nível de privilégios que calc_app só insere e lê na auditoria
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE auditoria FROM calc_app;
GRANT SELECT, INSERT ON TABLE auditoria TO calc_app;
GRANT USAGE, SELECT ON SEQUENCE auditoria_id_seq TO calc_app;
