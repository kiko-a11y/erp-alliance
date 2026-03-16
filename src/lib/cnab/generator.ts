/**
 * Gerador de arquivos CNAB 240 (remessa)
 *
 * Monta o arquivo completo a partir dos pagamentos selecionados.
 * Cada lote suporta ate 999 registros.
 */

import type { BancoSuportado } from '@/types'
import type { BancoLayout, EmpresaCnab, PagamentoInput } from './types'
import { santanderLayout } from './layouts/santander'
import { bradescoLayout } from './layouts/bradesco'
import { caixaLayout } from './layouts/caixa'
import { padLeft } from './utils'

const MAX_REGISTROS_POR_LOTE = 999

/** Seleciona o layout correto pelo banco */
export function getLayout(banco: BancoSuportado): BancoLayout {
  switch (banco) {
    case 'santander': return santanderLayout
    case 'bradesco': return bradescoLayout
    case 'caixa': return caixaLayout
  }
}

export interface GerarRemessaResult {
  /** Conteudo do arquivo CNAB (linhas separadas por CRLF) */
  conteudo: string
  /** Nosso numeros gerados (na mesma ordem dos pagamentos) */
  nossoNumeros: string[]
  /** Total de registros no arquivo */
  totalRegistros: number
  /** Valor total em centavos */
  valorTotal: number
}

/**
 * Gera um arquivo de remessa CNAB 240 completo.
 *
 * @param banco - Banco de destino (santander, bradesco, caixa)
 * @param empresa - Dados bancarios da empresa
 * @param pagamentos - Lista de pagamentos a incluir
 * @param sequencialArquivo - Sequencial do arquivo (incrementado a cada remessa)
 */
export function gerarRemessa(
  banco: BancoSuportado,
  empresa: EmpresaCnab,
  pagamentos: PagamentoInput[],
  sequencialArquivo: number,
): GerarRemessaResult {
  const layout = getLayout(banco)
  const linhas: string[] = []
  const nossoNumeros: string[] = []
  const dataGeracao = new Date().toISOString().slice(0, 10)

  // Header do arquivo
  linhas.push(layout.buildHeaderArquivo(empresa, sequencialArquivo, dataGeracao))

  let totalRegistros = 2 // header arquivo + trailer arquivo
  let valorTotal = 0
  let sequencialLote = 0

  // Dividir pagamentos em lotes de ate MAX_REGISTROS_POR_LOTE
  for (let offset = 0; offset < pagamentos.length; offset += MAX_REGISTROS_POR_LOTE) {
    const lotePagamentos = pagamentos.slice(offset, offset + MAX_REGISTROS_POR_LOTE)
    sequencialLote++

    // Header do lote
    linhas.push(layout.buildHeaderLote(empresa, sequencialLote))

    let sequencialRegistro = 0
    let valorLote = 0

    for (const pag of lotePagamentos) {
      // Gerar nosso_numero se nao veio preenchido
      const nossoNumero = pag.nossoNumero || padLeft(sequencialArquivo * 1000 + sequencialRegistro, 20)
      nossoNumeros.push(nossoNumero)
      pag.nossoNumero = nossoNumero

      // Segmento A (dados do pagamento)
      sequencialRegistro++
      linhas.push(layout.buildDetalheSegmentoA(pag, sequencialRegistro, sequencialLote))

      // Segmento B (dados complementares do favorecido)
      sequencialRegistro++
      linhas.push(layout.buildDetalheSegmentoB(pag, sequencialRegistro, sequencialLote))

      valorLote += pag.valor
    }

    // Trailer do lote
    // qtdRegistros = header lote + detalhes (A+B por pagamento) + trailer lote
    const qtdRegistrosLote = 1 + sequencialRegistro + 1
    linhas.push(layout.buildTrailerLote(sequencialLote, qtdRegistrosLote, valorLote))

    totalRegistros += qtdRegistrosLote
    valorTotal += valorLote
  }

  // Trailer do arquivo
  linhas.push(layout.buildTrailerArquivo(sequencialLote, totalRegistros))

  return {
    conteudo: linhas.join('\r\n') + '\r\n',
    nossoNumeros,
    totalRegistros,
    valorTotal,
  }
}

/**
 * Gera o nome padrao do arquivo de remessa.
 * Formato: REM{BANCO}_{DATA}_{SEQ}.rem
 */
export function nomeArquivoRemessa(banco: BancoSuportado, sequencial: number): string {
  const layout = getLayout(banco)
  const hoje = new Date()
  const data = `${hoje.getFullYear()}${padLeft(hoje.getMonth() + 1, 2)}${padLeft(hoje.getDate(), 2)}`
  return `REM${layout.codigo}_${data}_${padLeft(sequencial, 6)}.rem`
}

/**
 * Faz o download do arquivo CNAB no browser.
 * Usa encoding ASCII (sem acentos — ja tratado pelo buildLine).
 */
export function downloadCnabFile(conteudo: string, nomeArquivo: string): void {
  const blob = new Blob([conteudo], { type: 'text/plain;charset=ascii' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
