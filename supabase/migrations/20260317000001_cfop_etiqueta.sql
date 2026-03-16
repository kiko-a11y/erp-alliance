-- Adiciona coluna CFOP e etiqueta à tabela notas_fiscais
-- CFOP: Código Fiscal de Operações e Prestações (extraído do XML)
-- Etiqueta: categorização manual/automática da NF pelo financeiro

ALTER TABLE notas_fiscais
  ADD COLUMN IF NOT EXISTS cfop TEXT,
  ADD COLUMN IF NOT EXISTS etiqueta TEXT DEFAULT 'A PAGAR';

-- Comentários
COMMENT ON COLUMN notas_fiscais.cfop IS 'CFOP principal da NF (ex: 5102, 6102)';
COMMENT ON COLUMN notas_fiscais.etiqueta IS 'Etiqueta/classificação da NF (A PAGAR, CONFERÊNCIA, PAGO, RECEBIDA, DEVOLUÇÃO, REVENDA, USO E CONSUMO)';
