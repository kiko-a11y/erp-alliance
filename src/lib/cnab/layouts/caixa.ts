/**
 * Layout CNAB 240 — Caixa Economica Federal (104)
 * Pagamento de fornecedores (servico 20)
 */

import type { BancoLayout, CnabField, EmpresaCnab, PagamentoInput, RetornoItemParsed } from '../types'
import {
  buildLine,
  extractField,
  formatCnabDate,
  formatCnabValue,
  nowTimeCnab,
  parseCnabDate,
  parseCnabValue,
  todayCnab,
} from '../utils'

function formaPagToCamara(forma: string): string {
  switch (forma) {
    case 'ted': return '018'
    case 'pix': return '009'
    case 'boleto': return '030'
    default: return '000'
  }
}

const OCORRENCIAS_RETORNO: Record<string, { descricao: string; pago: boolean }> = {
  '00': { descricao: 'Credito efetuado', pago: true },
  '03': { descricao: 'Debito autorizado', pago: true },
  'AE': { descricao: 'Data pagamento alterada', pago: false },
  'AG': { descricao: 'Numero lote invalido', pago: false },
  'AI': { descricao: 'Agencia/conta invalida', pago: false },
  'BD': { descricao: 'Inclusao efetuada', pago: false },
  'BI': { descricao: 'CPF/CNPJ invalido', pago: false },
  'HA': { descricao: 'Lote nao aceito', pago: false },
  'HE': { descricao: 'Tipo servico invalido', pago: false },
  'ZA': { descricao: 'Transferencia devolvida', pago: false },
}

export const caixaLayout: BancoLayout = {
  codigo: '104',
  nome: 'Caixa Economica Federal',

  buildHeaderArquivo(empresa: EmpresaCnab, sequencial: number): string {
    const fields: CnabField[] = [
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '104' },
      { posicao: 4, tamanho: 4, tipo: 'num', valor: '0000' },
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '0' },
      { posicao: 9, tamanho: 9, tipo: 'alfa', valor: '' },
      { posicao: 18, tamanho: 1, tipo: 'num', valor: empresa.tipoInscricao },
      { posicao: 19, tamanho: 14, tipo: 'num', valor: empresa.inscricaoNumero },
      { posicao: 33, tamanho: 20, tipo: 'alfa', valor: empresa.convenio },
      { posicao: 53, tamanho: 5, tipo: 'num', valor: empresa.agencia },
      { posicao: 58, tamanho: 1, tipo: 'alfa', valor: ' ' },
      { posicao: 59, tamanho: 12, tipo: 'num', valor: empresa.conta },
      { posicao: 71, tamanho: 1, tipo: 'alfa', valor: empresa.digitoConta },
      { posicao: 72, tamanho: 1, tipo: 'alfa', valor: ' ' },
      { posicao: 73, tamanho: 30, tipo: 'alfa', valor: empresa.nomeEmpresa },
      { posicao: 103, tamanho: 30, tipo: 'alfa', valor: 'CAIXA ECONOMICA FEDERAL' },
      { posicao: 133, tamanho: 10, tipo: 'alfa', valor: '' },
      { posicao: 143, tamanho: 1, tipo: 'num', valor: '1' },
      { posicao: 144, tamanho: 8, tipo: 'num', valor: todayCnab() },
      { posicao: 152, tamanho: 6, tipo: 'num', valor: nowTimeCnab() },
      { posicao: 158, tamanho: 6, tipo: 'num', valor: String(sequencial) },
      { posicao: 164, tamanho: 3, tipo: 'num', valor: '050' },
      { posicao: 167, tamanho: 5, tipo: 'num', valor: '0' },
      { posicao: 172, tamanho: 20, tipo: 'alfa', valor: '' },
      { posicao: 192, tamanho: 20, tipo: 'alfa', valor: '' },
      { posicao: 212, tamanho: 29, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildHeaderLote(empresa: EmpresaCnab, sequencialLote: number): string {
    const fields: CnabField[] = [
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '104' },
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '1' },
      { posicao: 9, tamanho: 1, tipo: 'alfa', valor: 'C' },
      { posicao: 10, tamanho: 2, tipo: 'num', valor: '20' },
      { posicao: 12, tamanho: 2, tipo: 'num', valor: '00' },
      { posicao: 14, tamanho: 3, tipo: 'num', valor: '040' },
      { posicao: 17, tamanho: 1, tipo: 'alfa', valor: '' },
      { posicao: 18, tamanho: 1, tipo: 'num', valor: empresa.tipoInscricao },
      { posicao: 19, tamanho: 14, tipo: 'num', valor: empresa.inscricaoNumero },
      { posicao: 33, tamanho: 20, tipo: 'alfa', valor: empresa.convenio },
      { posicao: 53, tamanho: 5, tipo: 'num', valor: empresa.agencia },
      { posicao: 58, tamanho: 1, tipo: 'alfa', valor: ' ' },
      { posicao: 59, tamanho: 12, tipo: 'num', valor: empresa.conta },
      { posicao: 71, tamanho: 1, tipo: 'alfa', valor: empresa.digitoConta },
      { posicao: 72, tamanho: 1, tipo: 'alfa', valor: ' ' },
      { posicao: 73, tamanho: 30, tipo: 'alfa', valor: empresa.nomeEmpresa },
      { posicao: 103, tamanho: 40, tipo: 'alfa', valor: '' },
      { posicao: 143, tamanho: 30, tipo: 'alfa', valor: '' },
      { posicao: 173, tamanho: 5, tipo: 'num', valor: '0' },
      { posicao: 178, tamanho: 15, tipo: 'alfa', valor: '' },
      { posicao: 193, tamanho: 20, tipo: 'alfa', valor: '' },
      { posicao: 213, tamanho: 5, tipo: 'num', valor: '0' },
      { posicao: 218, tamanho: 3, tipo: 'num', valor: '0' },
      { posicao: 221, tamanho: 2, tipo: 'alfa', valor: '' },
      { posicao: 223, tamanho: 8, tipo: 'alfa', valor: '' },
      { posicao: 231, tamanho: 10, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildDetalheSegmentoA(pagamento: PagamentoInput, sequencialRegistro: number, sequencialLote: number): string {
    const camara = formaPagToCamara(pagamento.formaPagamento)
    const fields: CnabField[] = [
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '104' },
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '3' },
      { posicao: 9, tamanho: 5, tipo: 'num', valor: String(sequencialRegistro) },
      { posicao: 14, tamanho: 1, tipo: 'alfa', valor: 'A' },
      { posicao: 15, tamanho: 3, tipo: 'num', valor: '000' },
      { posicao: 18, tamanho: 3, tipo: 'num', valor: camara },
      { posicao: 21, tamanho: 3, tipo: 'num', valor: pagamento.bancoDestino },
      { posicao: 24, tamanho: 5, tipo: 'num', valor: pagamento.agenciaDestino },
      { posicao: 29, tamanho: 1, tipo: 'alfa', valor: ' ' },
      { posicao: 30, tamanho: 12, tipo: 'num', valor: pagamento.contaDestino },
      { posicao: 42, tamanho: 1, tipo: 'alfa', valor: pagamento.digitoContaDestino },
      { posicao: 43, tamanho: 1, tipo: 'alfa', valor: ' ' },
      { posicao: 44, tamanho: 30, tipo: 'alfa', valor: pagamento.nomeFavorecido },
      { posicao: 74, tamanho: 20, tipo: 'alfa', valor: pagamento.nossoNumero },
      { posicao: 94, tamanho: 8, tipo: 'num', valor: formatCnabDate(pagamento.dataPagamento) },
      { posicao: 102, tamanho: 3, tipo: 'alfa', valor: 'BRL' },
      { posicao: 105, tamanho: 15, tipo: 'num', valor: '0' },
      { posicao: 120, tamanho: 15, tipo: 'num', valor: formatCnabValue(pagamento.valor, 15) },
      { posicao: 135, tamanho: 20, tipo: 'alfa', valor: '' },
      { posicao: 155, tamanho: 8, tipo: 'num', valor: '0' },
      { posicao: 163, tamanho: 15, tipo: 'num', valor: '0' },
      { posicao: 178, tamanho: 40, tipo: 'alfa', valor: pagamento.numeroNF ? `NF ${pagamento.numeroNF}` : '' },
      { posicao: 218, tamanho: 2, tipo: 'alfa', valor: pagamento.formaPagamento === 'ted' ? '01' : '' },
      { posicao: 220, tamanho: 5, tipo: 'alfa', valor: '' },
      { posicao: 225, tamanho: 1, tipo: 'num', valor: '0' },
      { posicao: 226, tamanho: 10, tipo: 'alfa', valor: '' },
      { posicao: 236, tamanho: 5, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildDetalheSegmentoB(pagamento: PagamentoInput, sequencialRegistro: number, sequencialLote: number): string {
    const fields: CnabField[] = [
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '104' },
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '3' },
      { posicao: 9, tamanho: 5, tipo: 'num', valor: String(sequencialRegistro) },
      { posicao: 14, tamanho: 1, tipo: 'alfa', valor: 'B' },
      { posicao: 15, tamanho: 3, tipo: 'alfa', valor: '' },
      { posicao: 18, tamanho: 1, tipo: 'num', valor: pagamento.tipoFavorecido },
      { posicao: 19, tamanho: 14, tipo: 'num', valor: pagamento.inscricaoFavorecido },
      { posicao: 33, tamanho: 30, tipo: 'alfa', valor: '' },
      { posicao: 63, tamanho: 5, tipo: 'num', valor: '0' },
      { posicao: 68, tamanho: 15, tipo: 'alfa', valor: '' },
      { posicao: 83, tamanho: 15, tipo: 'alfa', valor: '' },
      { posicao: 98, tamanho: 20, tipo: 'alfa', valor: '' },
      { posicao: 118, tamanho: 5, tipo: 'num', valor: '0' },
      { posicao: 123, tamanho: 3, tipo: 'num', valor: '0' },
      { posicao: 126, tamanho: 2, tipo: 'alfa', valor: '' },
      { posicao: 128, tamanho: 8, tipo: 'num', valor: formatCnabDate(pagamento.dataPagamento) },
      { posicao: 136, tamanho: 15, tipo: 'num', valor: formatCnabValue(pagamento.valor, 15) },
      { posicao: 151, tamanho: 15, tipo: 'num', valor: '0' },
      { posicao: 166, tamanho: 15, tipo: 'num', valor: '0' },
      { posicao: 181, tamanho: 15, tipo: 'num', valor: '0' },
      { posicao: 196, tamanho: 15, tipo: 'num', valor: '0' },
      { posicao: 211, tamanho: 15, tipo: 'alfa', valor: '' },
      { posicao: 226, tamanho: 1, tipo: 'num', valor: '0' },
      { posicao: 227, tamanho: 8, tipo: 'num', valor: '0' },
      { posicao: 235, tamanho: 6, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildTrailerLote(sequencialLote: number, qtdRegistros: number, valorTotal: number): string {
    const fields: CnabField[] = [
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '104' },
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '5' },
      { posicao: 9, tamanho: 9, tipo: 'alfa', valor: '' },
      { posicao: 18, tamanho: 6, tipo: 'num', valor: String(qtdRegistros) },
      { posicao: 24, tamanho: 18, tipo: 'num', valor: formatCnabValue(valorTotal, 18) },
      { posicao: 42, tamanho: 18, tipo: 'num', valor: '0' },
      { posicao: 60, tamanho: 171, tipo: 'alfa', valor: '' },
      { posicao: 231, tamanho: 10, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildTrailerArquivo(qtdLotes: number, qtdRegistros: number): string {
    const fields: CnabField[] = [
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '104' },
      { posicao: 4, tamanho: 4, tipo: 'num', valor: '9999' },
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '9' },
      { posicao: 9, tamanho: 9, tipo: 'alfa', valor: '' },
      { posicao: 18, tamanho: 6, tipo: 'num', valor: String(qtdLotes) },
      { posicao: 24, tamanho: 6, tipo: 'num', valor: String(qtdRegistros) },
      { posicao: 30, tamanho: 211, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  parseRetornoDetalhe(linha: string): RetornoItemParsed | null {
    if (linha.length < 240) return null
    const tipoRegistro = extractField(linha, 8, 1)
    if (tipoRegistro !== '3') return null
    const segmento = extractField(linha, 14, 1)
    if (segmento !== 'A') return null

    const nossoNumero = extractField(linha, 74, 20).trim()
    const valorPago = parseCnabValue(extractField(linha, 120, 15))
    const dataPagStr = extractField(linha, 155, 8)
    const dataPagamento = parseCnabDate(dataPagStr) || parseCnabDate(extractField(linha, 94, 8))
    const ocorrencia = extractField(linha, 226, 2).trim()

    const info = OCORRENCIAS_RETORNO[ocorrencia] || {
      descricao: `Ocorrencia ${ocorrencia}`,
      pago: ocorrencia === '00' || ocorrencia === '03',
    }

    return {
      nossoNumero,
      valor: valorPago,
      dataPagamento,
      statusBanco: ocorrencia,
      statusDescricao: info.descricao,
      pago: info.pago,
    }
  },
}
