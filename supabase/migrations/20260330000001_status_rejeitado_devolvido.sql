-- Adicionar 'rejeitado' e 'devolvido' na constraint de status de contas_pagar
-- Necessário para que as ações de rejeitar/devolver funcionem corretamente

ALTER TABLE public.contas_pagar
  DROP CONSTRAINT IF EXISTS contas_pagar_status_check;

ALTER TABLE public.contas_pagar
  ADD CONSTRAINT contas_pagar_status_check
    CHECK (status IN (
      'pendente',
      'aprovado_gerente',
      'aprovado_diretoria',
      'processado',
      'pago',
      'parcial',
      'conciliado',
      'rejeitado',
      'devolvido'
    ));
