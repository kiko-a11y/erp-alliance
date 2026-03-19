-- Multi-fontes de lei por item de orçamento
-- Permite que cada linha do orçamento seja financiada por múltiplos projetos de lei

-- 1. Junction table: item de orcamento ↔ projetos de lei
CREATE TABLE IF NOT EXISTS item_orcamento_fontes_lei (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  item_orcamento_id UUID        NOT NULL REFERENCES projeto_itens_orcamento(id) ON DELETE CASCADE,
  projeto_lei_id    UUID        NOT NULL REFERENCES projetos_lei(id) ON DELETE CASCADE,
  valor             BIGINT      NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT now(),
  created_by        UUID        REFERENCES users(id),
  CONSTRAINT uq_item_fonte_lei UNIQUE (item_orcamento_id, projeto_lei_id)
);

CREATE INDEX IF NOT EXISTS idx_fontes_lei_item ON item_orcamento_fontes_lei(item_orcamento_id);
CREATE INDEX IF NOT EXISTS idx_fontes_lei_lei ON item_orcamento_fontes_lei(projeto_lei_id);

-- RLS
ALTER TABLE item_orcamento_fontes_lei ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fontes_lei_select" ON item_orcamento_fontes_lei FOR SELECT USING (true);
CREATE POLICY "fontes_lei_insert" ON item_orcamento_fontes_lei FOR INSERT WITH CHECK (true);
CREATE POLICY "fontes_lei_update" ON item_orcamento_fontes_lei FOR UPDATE USING (true);
CREATE POLICY "fontes_lei_delete" ON item_orcamento_fontes_lei FOR DELETE USING (true);

-- 2. Breakdown de fontes por conta a pagar
CREATE TABLE IF NOT EXISTS contas_pagar_fontes (
  id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  conta_pagar_id  UUID    NOT NULL REFERENCES contas_pagar(id) ON DELETE CASCADE,
  projeto_lei_id  UUID    REFERENCES projetos_lei(id) ON DELETE SET NULL,
  valor           BIGINT  NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cp_fontes_conta ON contas_pagar_fontes(conta_pagar_id);
CREATE INDEX IF NOT EXISTS idx_cp_fontes_lei ON contas_pagar_fontes(projeto_lei_id);

ALTER TABLE contas_pagar_fontes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cp_fontes_select" ON contas_pagar_fontes FOR SELECT USING (true);
CREATE POLICY "cp_fontes_insert" ON contas_pagar_fontes FOR INSERT WITH CHECK (true);
CREATE POLICY "cp_fontes_update" ON contas_pagar_fontes FOR UPDATE USING (true);
CREATE POLICY "cp_fontes_delete" ON contas_pagar_fontes FOR DELETE USING (true);

-- 3. Trigger: auto-sync valor_lei_incentivo no item quando fontes mudam
CREATE OR REPLACE FUNCTION sync_item_valor_lei_incentivo()
RETURNS TRIGGER AS $$
DECLARE
  target_item UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_item := OLD.item_orcamento_id;
  ELSE
    target_item := NEW.item_orcamento_id;
  END IF;

  UPDATE projeto_itens_orcamento
  SET valor_lei_incentivo = COALESCE(
    (SELECT SUM(valor) FROM item_orcamento_fontes_lei WHERE item_orcamento_id = target_item),
    0
  )
  WHERE id = target_item;

  -- Se mudou de item (update), recalcular o item antigo tambem
  IF TG_OP = 'UPDATE' AND OLD.item_orcamento_id IS DISTINCT FROM NEW.item_orcamento_id THEN
    UPDATE projeto_itens_orcamento
    SET valor_lei_incentivo = COALESCE(
      (SELECT SUM(valor) FROM item_orcamento_fontes_lei WHERE item_orcamento_id = OLD.item_orcamento_id),
      0
    )
    WHERE id = OLD.item_orcamento_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_fontes_lei_sync_valor
  AFTER INSERT OR UPDATE OR DELETE ON item_orcamento_fontes_lei
  FOR EACH ROW EXECUTE FUNCTION sync_item_valor_lei_incentivo();

-- 4. Migrar dados existentes (itens que já tinham projeto_lei_id + valor)
INSERT INTO item_orcamento_fontes_lei (item_orcamento_id, projeto_lei_id, valor)
SELECT id, projeto_lei_id, GREATEST(valor_lei_incentivo, 0)
FROM projeto_itens_orcamento
WHERE projeto_lei_id IS NOT NULL
  AND valor_lei_incentivo > 0
ON CONFLICT (item_orcamento_id, projeto_lei_id) DO NOTHING;
