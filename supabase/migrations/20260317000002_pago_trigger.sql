-- Trigger: Propagar status da conta_pagar para etiqueta da NF vinculada
-- pago → PAGO
-- aprovada_gerente / aprovada_diretoria → CONFERÊNCIA

CREATE OR REPLACE FUNCTION propagate_status_to_nf()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.nf_recebida_id IS NOT NULL THEN
    IF NEW.status = 'pago' THEN
      UPDATE notas_fiscais
      SET etiqueta = 'PAGO'
      WHERE id = NEW.nf_recebida_id;
    ELSIF NEW.status IN ('aprovada_gerente', 'aprovada_diretoria') THEN
      UPDATE notas_fiscais
      SET etiqueta = 'CONFERÊNCIA'
      WHERE id = NEW.nf_recebida_id
        AND etiqueta NOT IN ('PAGO'); -- não regredir de PAGO
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Remover trigger antigo se existir
DROP TRIGGER IF EXISTS trg_contas_pagar_pago_to_nf ON contas_pagar;

CREATE TRIGGER trg_contas_pagar_status_to_nf
AFTER UPDATE OF status ON contas_pagar
FOR EACH ROW
EXECUTE FUNCTION propagate_status_to_nf();
