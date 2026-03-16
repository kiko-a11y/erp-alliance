/**
 * Módulo de cálculo para modelo de faturamento nSco/nSco SP
 *
 * Todas as funções trabalham com valores em centavos (BIGINT).
 * Percentuais são recebidos como decimais: 15.00 = 15%, 16.33 = 16.33%.
 */

import type { FormaFaturamento, TipoBU } from '@/types'

// ============================================================
// Tipos
// ============================================================

export interface NscoCalcInput {
  /** Valor total do serviço (qtd × dias × vunit) em centavos */
  valorTotal: number
  /** Forma de faturamento escolhida */
  formaFaturamento: FormaFaturamento
  /** Percentual de fee/honorários do projeto (ex: 15.00 = 15%) */
  feePercentual: number
  /** Percentual de encargos/impostos (ex: 16.33 = 16.33%) */
  impostoPercentual: number
}

export interface NscoCalcResult {
  /** Valor base do serviço (centavos) */
  valorTotal: number
  /** Honorários / Fee (centavos) */
  feeAmount: number
  /** Encargos e Impostos (centavos) */
  impostoAmount: number
  /** Valor final que o cliente paga (centavos) */
  valorFinal: number
}

// ============================================================
// Labels para exibição
// ============================================================

export const FORMA_FATURAMENTO_LABELS: Record<FormaFaturamento, string> = {
  pagamento_direto: 'Pagamento Direto',
  pagamento_via_agencia: 'Via Agência',
  custo_agencia: 'Custo Agência',
  despesa_comprovar: 'Despesa a Comprovar',
}

export const FORMA_FATURAMENTO_OPTIONS: { value: FormaFaturamento; label: string }[] = [
  { value: 'pagamento_direto', label: 'Pagamento Direto' },
  { value: 'pagamento_via_agencia', label: 'Via Agência' },
  { value: 'custo_agencia', label: 'Custo Agência' },
  { value: 'despesa_comprovar', label: 'Despesa a Comprovar' },
]

// ============================================================
// Helpers
// ============================================================

/** Verifica se a BU é do tipo nSco (mostra colunas de faturamento) */
export function isNscoBu(tipoBu?: TipoBU | string | null): boolean {
  return tipoBu === 'nsco'
}

// ============================================================
// Cálculo principal
// ============================================================

/**
 * Calcula honorários, impostos e valor final de um item com base
 * na forma de faturamento e nos percentuais do projeto.
 *
 * Fórmulas:
 *
 * PAGAMENTO DIRETO:
 *   fee = total × fee%
 *   imposto = fee × imposto%    (imposto só sobre o fee)
 *   valorFinal = fee + imposto   (cliente paga fornecedor direto + nos paga o fee)
 *
 * VIA AGÊNCIA / DESPESA A COMPROVAR (bitributação):
 *   fee = total × fee%
 *   imposto = (total + fee) × imposto%  (imposto sobre tudo)
 *   valorFinal = total + fee + imposto
 *
 * CUSTO AGÊNCIA (sem fee):
 *   fee = 0
 *   imposto = total × imposto%
 *   valorFinal = total + imposto
 */
export function calcNsco(input: NscoCalcInput): NscoCalcResult {
  const { valorTotal, formaFaturamento, feePercentual, impostoPercentual } = input

  if (!valorTotal || !formaFaturamento) {
    return { valorTotal, feeAmount: 0, impostoAmount: 0, valorFinal: valorTotal || 0 }
  }

  const feeRate = (feePercentual || 0) / 100
  const impostoRate = (impostoPercentual || 0) / 100

  let feeAmount: number
  let impostoAmount: number
  let valorFinal: number

  switch (formaFaturamento) {
    case 'pagamento_direto': {
      feeAmount = Math.round(valorTotal * feeRate)
      impostoAmount = Math.round(feeAmount * impostoRate)
      valorFinal = feeAmount + impostoAmount
      break
    }

    case 'pagamento_via_agencia':
    case 'despesa_comprovar': {
      feeAmount = Math.round(valorTotal * feeRate)
      impostoAmount = Math.round((valorTotal + feeAmount) * impostoRate)
      valorFinal = valorTotal + feeAmount + impostoAmount
      break
    }

    case 'custo_agencia': {
      feeAmount = 0
      impostoAmount = Math.round(valorTotal * impostoRate)
      valorFinal = valorTotal + impostoAmount
      break
    }

    default: {
      feeAmount = 0
      impostoAmount = 0
      valorFinal = valorTotal
    }
  }

  return { valorTotal, feeAmount, impostoAmount, valorFinal }
}

/**
 * Calcula BV (Bonificação de Veiculação) efetivo de um item.
 * Retorna o valor em centavos.
 * Se bv_valor está preenchido, usa ele. Senão calcula pelo percentual.
 */
export function calcBV(
  valorTotal: number,
  bvPercentual?: number | null,
  bvValor?: number | null,
): number {
  if (bvValor != null && bvValor > 0) return bvValor
  if (bvPercentual != null && bvPercentual > 0) {
    return Math.round(valorTotal * (bvPercentual / 100))
  }
  return 0
}
