-- Calendário de feriados da fábrica (feriados-dias-uteis).
-- Dia útil = segunda a sexta, exceto datas ativas desta tabela.
-- Usado pela geração do Plano Operacional da Esteira e pelas contas de dias úteis.
-- Idempotente: o runner reexecuta todas as migrations; a carga inicial usa ON CONFLICT DO NOTHING
-- para nunca sobrescrever ajustes feitos pela gestão na tela.

CREATE TABLE IF NOT EXISTS operational_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date DATE NOT NULL,
  description VARCHAR(120) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_operational_holidays_date UNIQUE (holiday_date),
  CONSTRAINT chk_operational_holidays_kind
    CHECK (kind IN ('NACIONAL', 'ESTADUAL', 'MUNICIPAL', 'FACULTATIVO'))
);

CREATE INDEX IF NOT EXISTS idx_operational_holidays_active_date
  ON operational_holidays (holiday_date)
  WHERE is_active = TRUE;

-- Carga inicial: Indaiatuba/SP (sede da Bravo), 2026 e 2027.
-- Pontos facultativos entram INATIVOS: a gestão ativa os dias em que a fábrica não trabalha.
INSERT INTO operational_holidays (holiday_date, description, kind, is_active) VALUES
  ('2026-01-01', 'Confraternização Universal', 'NACIONAL', TRUE),
  ('2026-02-02', 'Nossa Senhora da Candelária (padroeira)', 'MUNICIPAL', TRUE),
  ('2026-02-16', 'Carnaval (segunda-feira)', 'FACULTATIVO', FALSE),
  ('2026-02-17', 'Carnaval (terça-feira)', 'FACULTATIVO', FALSE),
  ('2026-04-03', 'Sexta-feira Santa', 'NACIONAL', TRUE),
  ('2026-04-21', 'Tiradentes', 'NACIONAL', TRUE),
  ('2026-05-01', 'Dia do Trabalho', 'NACIONAL', TRUE),
  ('2026-06-04', 'Corpus Christi', 'FACULTATIVO', FALSE),
  ('2026-07-09', 'Revolução Constitucionalista', 'ESTADUAL', TRUE),
  ('2026-09-07', 'Independência do Brasil', 'NACIONAL', TRUE),
  ('2026-10-12', 'Nossa Senhora Aparecida', 'NACIONAL', TRUE),
  ('2026-11-02', 'Finados', 'NACIONAL', TRUE),
  ('2026-11-15', 'Proclamação da República', 'NACIONAL', TRUE),
  ('2026-11-20', 'Dia da Consciência Negra', 'NACIONAL', TRUE),
  ('2026-12-09', 'Aniversário de Indaiatuba', 'MUNICIPAL', TRUE),
  ('2026-12-24', 'Véspera de Natal', 'FACULTATIVO', FALSE),
  ('2026-12-25', 'Natal', 'NACIONAL', TRUE),
  ('2026-12-31', 'Véspera de Ano-Novo', 'FACULTATIVO', FALSE),
  ('2027-01-01', 'Confraternização Universal', 'NACIONAL', TRUE),
  ('2027-02-02', 'Nossa Senhora da Candelária (padroeira)', 'MUNICIPAL', TRUE),
  ('2027-02-08', 'Carnaval (segunda-feira)', 'FACULTATIVO', FALSE),
  ('2027-02-09', 'Carnaval (terça-feira)', 'FACULTATIVO', FALSE),
  ('2027-03-26', 'Sexta-feira Santa', 'NACIONAL', TRUE),
  ('2027-04-21', 'Tiradentes', 'NACIONAL', TRUE),
  ('2027-05-01', 'Dia do Trabalho', 'NACIONAL', TRUE),
  ('2027-05-27', 'Corpus Christi', 'FACULTATIVO', FALSE),
  ('2027-07-09', 'Revolução Constitucionalista', 'ESTADUAL', TRUE),
  ('2027-09-07', 'Independência do Brasil', 'NACIONAL', TRUE),
  ('2027-10-12', 'Nossa Senhora Aparecida', 'NACIONAL', TRUE),
  ('2027-11-02', 'Finados', 'NACIONAL', TRUE),
  ('2027-11-15', 'Proclamação da República', 'NACIONAL', TRUE),
  ('2027-11-20', 'Dia da Consciência Negra', 'NACIONAL', TRUE),
  ('2027-12-09', 'Aniversário de Indaiatuba', 'MUNICIPAL', TRUE),
  ('2027-12-24', 'Véspera de Natal', 'FACULTATIVO', FALSE),
  ('2027-12-25', 'Natal', 'NACIONAL', TRUE),
  ('2027-12-31', 'Véspera de Ano-Novo', 'FACULTATIVO', FALSE)
ON CONFLICT (holiday_date) DO NOTHING;
