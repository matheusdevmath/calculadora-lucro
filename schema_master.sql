-- ============================================================================
-- CALCULADORA DE LUCRO - BANCO MESTRE (MULTI-TENANT & CÓDIGOS DE ATIVAÇÃO)
-- ============================================================================

CREATE TABLE empresas (
    id SERIAL PRIMARY KEY,
    nome_empresa VARCHAR(140) NOT NULL,
    slug VARCHAR(80) NOT NULL UNIQUE,
    nome_banco VARCHAR(80) NOT NULL UNIQUE,
    database_url TEXT NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diretorio_usuarios (
    id SERIAL PRIMARY KEY,
    email VARCHAR(180) NOT NULL UNIQUE,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE codigos_ativacao (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(24) NOT NULL UNIQUE,
    observacao VARCHAR(180),
    status VARCHAR(20) NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel', 'usado', 'revogado')),
    empresa_id INTEGER REFERENCES empresas(id),
    usado_por_email VARCHAR(180),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    usado_em TIMESTAMPTZ
);

CREATE INDEX idx_diretorio_email ON diretorio_usuarios(LOWER(email));
CREATE INDEX idx_codigos_codigo ON codigos_ativacao(UPPER(codigo));
