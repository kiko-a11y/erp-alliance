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
  /** Valor final que o cliente paga (sempre inclui valor do fornecedor + fee + imposto) */
  valorFinal: number
  /** Valor que a naSala efetivamente recebe (centavos) */
  valorNaSala: number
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
    return { valorTotal, feeAmount: 0, impostoAmount: 0, valorFinal: valorTotal || 0, valorNaSala: 0 }
  }

  const feeRate = (feePercentual || 0) / 100
  const impostoRate = (impostoPercentual || 0) / 100

  let feeAmount: number
  let impostoAmount: number
  let valorNaSala: number

  switch (formaFaturamento) {
    case 'pagamento_direto': {
      // Imposto só sobre o fee
      feeAmount = Math.round(valorTotal * feeRate)
      impostoAmount = Math.round(feeAmount * impostoRate)
      // naSala recebe apenas fee + imposto
      valorNaSala = feeAmount + impostoAmount
      break
    }

    case 'pagamento_via_agencia':
    case 'despesa_comprovar': {
      // Bitributação: imposto sobre (total + fee)
      feeAmount = Math.round(valorTotal * feeRate)
      impostoAmount = Math.round((valorTotal + feeAmount) * impostoRate)
      // naSala recebe tudo (passa pelo caixa da agência)
      valorNaSala = valorTotal + feeAmount + impostoAmount
      break
    }

    case 'custo_agencia': {
      // Sem fee, imposto sobre o total
      feeAmount = 0
      impostoAmount = Math.round(valorTotal * impostoRate)
      // naSala recebe tudo
      valorNaSala = valorTotal + impostoAmount
      break
    }

    default: {
      feeAmount = 0
      impostoAmount = 0
      valorNaSala = valorTotal
    }
  }

  // Valor Final = total que o cliente paga (sempre inclui o custo do fornecedor)
  const valorFinal = valorTotal + feeAmount + impostoAmount

  return { valorTotal, feeAmount, impostoAmount, valorFinal, valorNaSala }
}

/**
 * Calcula o valor programado (a pagar) de um item com saving.
 * Valor programado = valorTotal - saving
 * O saving entra na margem de contribuição.
 */
export function calcSaving(
  valorTotal: number,
  temSaving?: boolean,
  savingValor?: number | null,
): { valorProgramado: number; savingAmount: number } {
  if (!temSaving || !savingValor || savingValor <= 0) {
    return { valorProgramado: valorTotal, savingAmount: 0 }
  }
  return {
    valorProgramado: valorTotal - savingValor,
    savingAmount: savingValor,
  }
}
