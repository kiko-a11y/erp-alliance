/**
 * Layout CNAB 240 — Santander (033)
 * Pagamento de fornecedores (servico 20)
 *
 * Referencia: Manual CNAB 240 Santander - Pagamentos
 * Cada linha tem EXATAMENTE 240 caracteres.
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

// Mapa de forma de pagamento para codigo CNAB
function formaPagToCamara(forma: string): string {
  switch (forma) {
    case 'ted':
      return '018' // TED - CIP
    case 'pix':
      return '009' // PIX
    case 'boleto':
      return '030' // Liquidacao titulos proprio banco / compensacao
    default:
      return '000' // Credito em conta
  }
}

// Codigo de ocorrencia do retorno Santander
const OCORRENCIAS_RETORNO: Record<string, { descricao: string; pago: boolean }> = {
  '00': { descricao: 'Credito efetuado', pago: true },
  '03': { descricao: 'Debito autorizado', pago: true },
  'BD': { descricao: 'Inclusao efetuada com sucesso', pago: false },
  'AE': { descricao: 'Data de pagamento alterada', pago: false },
  'AG': { descricao: 'Numero do lote invalido', pago: false },
  'AH': { descricao: 'Numero sequencial do registro invalido', pago: false },
  'AI': { descricao: 'Agencia/conta nao encontrada', pago: false },
  'BE': { descricao: 'Alteracao efetuada', pago: false },
  'BI': { descricao: 'CNPJ/CPF do favorecido invalido', pago: false },
  'HA': { descricao: 'Lote nao aceito', pago: false },
  'HB': { descricao: 'Inscricao da empresa invalida', pago: false },
  'HE': { descricao: 'Tipo servico invalido', pago: false },
  'HI': { descricao: 'Movimento para conta invalida', pago: false },
  'HJ': { descricao: 'Movimento nao permitido', pago: false },
  'ZA': { descricao: 'Transferencia devolvida', pago: false },
  'ZB': { descricao: 'Transferencia cancelada', pago: false },
}

export const santanderLayout: BancoLayout = {
  codigo: '033',
  nome: 'Santander',

  buildHeaderArquivo(empresa: EmpresaCnab, sequencial: number, _dataGeracao: string): string {
    const fields: CnabField[] = [
      // Banco (1-3)
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '033' },
      // Lote (4-7): 0000 para header arquivo
      { posicao: 4, tamanho: 4, tipo: 'num', valor: '0000' },
      // Tipo registro (8): 0 = header arquivo
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '0' },
      // Brancos (9-17)
      { posicao: 9, tamanho: 9, tipo: 'alfa', valor: '' },
      // Tipo inscricao empresa (18): 2=CNPJ
      { posicao: 18, tamanho: 1, tipo: 'num', valor: empresa.tipoInscricao },
      // CNPJ empresa (19-32)
      { posicao: 19, tamanho: 14, tipo: 'num', valor: empresa.inscricaoNumero },
      // Convenio (33-52)
      { posicao: 33, tamanho: 20, tipo: 'alfa', valor: empresa.convenio },
      // Agencia (53-57)
      { posicao: 53, tamanho: 5, tipo: 'num', valor: empresa.agencia },
      // Digito agencia (58)
      { posicao: 58, tamanho: 1, tipo: 'alfa', valor: ' ' },
      // Conta (59-70)
      { posicao: 59, tamanho: 12, tipo: 'num', valor: empresa.conta },
      // Digito conta (71)
      { posicao: 71, tamanho: 1, tipo: 'alfa', valor: empresa.digitoConta },
      // Digito ag/conta (72)
      { posicao: 72, tamanho: 1, tipo: 'alfa', valor: ' ' },
      // Nome empresa (73-102)
      { posicao: 73, tamanho: 30, tipo: 'alfa', valor: empresa.nomeEmpresa },
      // Nome banco (103-132)
      { posicao: 103, tamanho: 30, tipo: 'alfa', valor: 'BANCO SANTANDER' },
      // Brancos (133-142)
      { posicao: 133, tamanho: 10, tipo: 'alfa', valor: '' },
      // Arquivo codigo (143): 1=Remessa
      { posicao: 143, tamanho: 1, tipo: 'num', valor: '1' },
      // Data geracao (144-151)
      { posicao: 144, tamanho: 8, tipo: 'num', valor: todayCnab() },
      // Hora geracao (152-157)
      { posicao: 152, tamanho: 6, tipo: 'num', valor: nowTimeCnab() },
      // Numero sequencial arquivo (158-163)
      { posicao: 158, tamanho: 6, tipo: 'num', valor: String(sequencial) },
      // Layout versao (164-166)
      { posicao: 164, tamanho: 3, tipo: 'num', valor: '040' },
      // Densidade (167-171)
      { posicao: 167, tamanho: 5, tipo: 'num', valor: '0' },
      // Reservado banco (172-191)
      { posicao: 172, tamanho: 20, tipo: 'alfa', valor: '' },
      // Reservado empresa (192-211)
      { posicao: 192, tamanho: 20, tipo: 'alfa', valor: '' },
      // Brancos (212-240)
      { posicao: 212, tamanho: 29, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildHeaderLote(empresa: EmpresaCnab, sequencialLote: number): string {
    const fields: CnabField[] = [
      // Banco (1-3)
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '033' },
      // Lote (4-7)
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      // Tipo registro (8): 1 = header lote
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '1' },
      // Tipo operacao (9): C = Credito
      { posicao: 9, tamanho: 1, tipo: 'alfa', valor: 'C' },
      // Tipo servico (10-11): 20 = Pagamento fornecedores
      { posicao: 10, tamanho: 2, tipo: 'num', valor: '20' },
      // Forma lancamento (12-13): 41=TED, 01=CC, 45=PIX
      { posicao: 12, tamanho: 2, tipo: 'num', valor: '00' },
      // Layout lote versao (14-16)
      { posicao: 14, tamanho: 3, tipo: 'num', valor: '030' },
      // Branco (17)
      { posicao: 17, tamanho: 1, tipo: 'alfa', valor: '' },
      // Tipo inscricao empresa (18)
      { posicao: 18, tamanho: 1, tipo: 'num', valor: empresa.tipoInscricao },
      // CNPJ empresa (19-32)
      { posicao: 19, tamanho: 14, tipo: 'num', valor: empresa.inscricaoNumero },
      // Convenio (33-52)
      { posicao: 33, tamanho: 20, tipo: 'alfa', valor: empresa.convenio },
      // Agencia (53-57)
      { posicao: 53, tamanho: 5, tipo: 'num', valor: empresa.agencia },
      // Digito agencia (58)
      { posicao: 58, tamanho: 1, tipo: 'alfa', valor: ' ' },
      // Conta (59-70)
      { posicao: 59, tamanho: 12, tipo: 'num', valor: empresa.conta },
      // Digito conta (71)
      { posicao: 71, tamanho: 1, tipo: 'alfa', valor: empresa.digitoConta },
      // Digito ag/conta (72)
      { posicao: 72, tamanho: 1, tipo: 'alfa', valor: ' ' },
      // Nome empresa (73-102)
      { posicao: 73, tamanho: 30, tipo: 'alfa', valor: empresa.nomeEmpresa },
      // Informacao 1 (103-142)
      { posicao: 103, tamanho: 40, tipo: 'alfa', valor: '' },
      // Endereco empresa (143-172)
      { posicao: 143, tamanho: 30, tipo: 'alfa', valor: '' },
      // Numero (173-177)
      { posicao: 173, tamanho: 5, tipo: 'num', valor: '0' },
      // Complemento (178-192)
      { posicao: 178, tamanho: 15, tipo: 'alfa', valor: '' },
      // Cidade (193-212)
      { posicao: 193, tamanho: 20, tipo: 'alfa', valor: '' },
      // CEP (213-217)
      { posicao: 213, tamanho: 5, tipo: 'num', valor: '0' },
      // Complemento CEP (218-220)
      { posicao: 218, tamanho: 3, tipo: 'num', valor: '0' },
      // Estado (221-222)
      { posicao: 221, tamanho: 2, tipo: 'alfa', valor: '' },
      // Brancos (223-230)
      { posicao: 223, tamanho: 8, tipo: 'alfa', valor: '' },
      // Ocorrencias (231-240)
      { posicao: 231, tamanho: 10, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildDetalheSegmentoA(pagamento: PagamentoInput, sequencialRegistro: number, sequencialLote: number): string {
    const camara = formaPagToCamara(pagamento.formaPagamento)

    const fields: CnabField[] = [
      // Banco (1-3)
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '033' },
      // Lote (4-7)
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      // Tipo registro (8): 3 = detalhe
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '3' },
      // Sequencial registro no lote (9-13)
      { posicao: 9, tamanho: 5, tipo: 'num', valor: String(sequencialRegistro) },
      // Segmento (14): A
      { posicao: 14, tamanho: 1, tipo: 'alfa', valor: 'A' },
      // Tipo movimento (15-17): 000 = inclusao
      { posicao: 15, tamanho: 3, tipo: 'num', valor: '000' },
      // Camara compensacao (18-20)
      { posicao: 18, tamanho: 3, tipo: 'num', valor: camara },
      // Banco favorecido (21-23)
      { posicao: 21, tamanho: 3, tipo: 'num', valor: pagamento.bancoDestino },
      // Agencia favorecido (24-28)
      { posicao: 24, tamanho: 5, tipo: 'num', valor: pagamento.agenciaDestino },
      // Digito agencia (29)
      { posicao: 29, tamanho: 1, tipo: 'alfa', valor: ' ' },
      // Conta favorecido (30-41)
      { posicao: 30, tamanho: 12, tipo: 'num', valor: pagamento.contaDestino },
      // Digito conta (42)
      { posicao: 42, tamanho: 1, tipo: 'alfa', valor: pagamento.digitoContaDestino },
      // Digito ag/conta (43)
      { posicao: 43, tamanho: 1, tipo: 'alfa', valor: ' ' },
      // Nome favorecido (44-73)
      { posicao: 44, tamanho: 30, tipo: 'alfa', valor: pagamento.nomeFavorecido },
      // Nosso numero (74-93)
      { posicao: 74, tamanho: 20, tipo: 'alfa', valor: pagamento.nossoNumero },
      // Data pagamento (94-101)
      { posicao: 94, tamanho: 8, tipo: 'num', valor: formatCnabDate(pagamento.dataPagamento) },
      // Tipo moeda (102-104): BRL
      { posicao: 102, tamanho: 3, tipo: 'alfa', valor: 'BRL' },
      // Quantidade moeda (105-119)
      { posicao: 105, tamanho: 15, tipo: 'num', valor: '0' },
      // Valor pagamento (120-134): 15 posicoes, centavos
      { posicao: 120, tamanho: 15, tipo: 'num', valor: formatCnabValue(pagamento.valor, 15) },
      // Nosso numero banco (135-154)
      { posicao: 135, tamanho: 20, tipo: 'alfa', valor: '' },
      // Data efetiva (155-162)
      { posicao: 155, tamanho: 8, tipo: 'num', valor: '0' },
      // Valor efetivo (163-177)
      { posicao: 163, tamanho: 15, tipo: 'num', valor: '0' },
      // Informacao 2 (178-217)
      { posicao: 178, tamanho: 40, tipo: 'alfa', valor: pagamento.numeroNF ? `NF ${pagamento.numeroNF}` : '' },
      // Codigo finalidade DOC/TED (218-219)
      { posicao: 218, tamanho: 2, tipo: 'alfa', valor: pagamento.formaPagamento === 'ted' ? '01' : '' },
      // Brancos (220-224)
      { posicao: 220, tamanho: 5, tipo: 'alfa', valor: '' },
      // Aviso favorecido (225): 0=nao avisa
      { posicao: 225, tamanho: 1, tipo: 'num', valor: '0' },
      // Ocorrencias (226-235)
      { posicao: 226, tamanho: 10, tipo: 'alfa', valor: '' },
      // Brancos (236-240)
      { posicao: 236, tamanho: 5, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildDetalheSegmentoB(pagamento: PagamentoInput, sequencialRegistro: number, sequencialLote: number): string {
    const fields: CnabField[] = [
      // Banco (1-3)
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '033' },
      // Lote (4-7)
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      // Tipo registro (8): 3 = detalhe
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '3' },
      // Sequencial registro (9-13)
      { posicao: 9, tamanho: 5, tipo: 'num', valor: String(sequencialRegistro) },
      // Segmento (14): B
      { posicao: 14, tamanho: 1, tipo: 'alfa', valor: 'B' },
      // Brancos (15-17)
      { posicao: 15, tamanho: 3, tipo: 'alfa', valor: '' },
      // Tipo inscricao favorecido (18)
      { posicao: 18, tamanho: 1, tipo: 'num', valor: pagamento.tipoFavorecido },
      // Inscricao favorecido (19-32)
      { posicao: 19, tamanho: 14, tipo: 'num', valor: pagamento.inscricaoFavorecido },
      // Logradouro (33-62)
      { posicao: 33, tamanho: 30, tipo: 'alfa', valor: '' },
      // Numero (63-67)
      { posicao: 63, tamanho: 5, tipo: 'num', valor: '0' },
      // Complemento (68-82)
      { posicao: 68, tamanho: 15, tipo: 'alfa', valor: '' },
      // Bairro (83-97)
      { posicao: 83, tamanho: 15, tipo: 'alfa', valor: '' },
      // Cidade (98-117)
      { posicao: 98, tamanho: 20, tipo: 'alfa', valor: '' },
      // CEP (118-122)
      { posicao: 118, tamanho: 5, tipo: 'num', valor: '0' },
      // Complemento CEP (123-125)
      { posicao: 123, tamanho: 3, tipo: 'num', valor: '0' },
      // Estado (126-127)
      { posicao: 126, tamanho: 2, tipo: 'alfa', valor: '' },
      // Data vencimento (128-135)
      { posicao: 128, tamanho: 8, tipo: 'num', valor: formatCnabDate(pagamento.dataPagamento) },
      // Valor documento (136-150)
      { posicao: 136, tamanho: 15, tipo: 'num', valor: formatCnabValue(pagamento.valor, 15) },
      // Abatimento (151-165)
      { posicao: 151, tamanho: 15, tipo: 'num', valor: '0' },
      // Desconto (166-180)
      { posicao: 166, tamanho: 15, tipo: 'num', valor: '0' },
      // Mora (181-195)
      { posicao: 181, tamanho: 15, tipo: 'num', valor: '0' },
      // Multa (196-210)
      { posicao: 196, tamanho: 15, tipo: 'num', valor: '0' },
      // Codigo favorecido (211-225)
      { posicao: 211, tamanho: 15, tipo: 'alfa', valor: '' },
      // Aviso (226)
      { posicao: 226, tamanho: 1, tipo: 'num', valor: '0' },
      // Codigo ISPB (227-234) - para PIX
      { posicao: 227, tamanho: 8, tipo: 'num', valor: '0' },
      // Brancos (235-240)
      { posicao: 235, tamanho: 6, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildTrailerLote(sequencialLote: number, qtdRegistros: number, valorTotal: number): string {
    const fields: CnabField[] = [
      // Banco (1-3)
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '033' },
      // Lote (4-7)
      { posicao: 4, tamanho: 4, tipo: 'num', valor: String(sequencialLote) },
      // Tipo registro (8): 5 = trailer lote
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '5' },
      // Brancos (9-17)
      { posicao: 9, tamanho: 9, tipo: 'alfa', valor: '' },
      // Qtd registros lote (18-23) — inclui header+detalhes+trailer
      { posicao: 18, tamanho: 6, tipo: 'num', valor: String(qtdRegistros) },
      // Valor total (24-41)
      { posicao: 24, tamanho: 18, tipo: 'num', valor: formatCnabValue(valorTotal, 18) },
      // Qtd moeda (42-59)
      { posicao: 42, tamanho: 18, tipo: 'num', valor: '0' },
      // Brancos (60-230)
      { posicao: 60, tamanho: 171, tipo: 'alfa', valor: '' },
      // Ocorrencias (231-240)
      { posicao: 231, tamanho: 10, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  buildTrailerArquivo(qtdLotes: number, qtdRegistros: number): string {
    const fields: CnabField[] = [
      // Banco (1-3)
      { posicao: 1, tamanho: 3, tipo: 'num', valor: '033' },
      // Lote (4-7): 9999 para trailer arquivo
      { posicao: 4, tamanho: 4, tipo: 'num', valor: '9999' },
      // Tipo registro (8): 9 = trailer arquivo
      { posicao: 8, tamanho: 1, tipo: 'num', valor: '9' },
      // Brancos (9-17)
      { posicao: 9, tamanho: 9, tipo: 'alfa', valor: '' },
      // Qtd lotes (18-23)
      { posicao: 18, tamanho: 6, tipo: 'num', valor: String(qtdLotes) },
      // Qtd registros (24-29) — total no arquivo
      { posicao: 24, tamanho: 6, tipo: 'num', valor: String(qtdRegistros) },
      // Brancos (30-240)
      { posicao: 30, tamanho: 211, tipo: 'alfa', valor: '' },
    ]
    return buildLine(fields)
  },

  parseRetornoDetalhe(linha: string): RetornoItemParsed | null {
    if (linha.length < 240) return null

    // Tipo registro (pos 8)
    const tipoRegistro = extractField(linha, 8, 1)
    if (tipoRegistro !== '3') return null

    // Segmento (pos 14)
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
