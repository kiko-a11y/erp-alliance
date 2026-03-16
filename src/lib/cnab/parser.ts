/**
 * Parser de arquivos CNAB 240 (retorno bancario)
 *
 * Le o arquivo de retorno enviado pelo banco e extrai informacoes
 * de cada pagamento processado.
 */

import type { BancoSuportado } from '@/types'
import type { RetornoItemParsed } from './types'
import { getLayout } from './generator'
import { extractField } from './utils'

export interface ParseRetornoResult {
  /** Banco identificado no arquivo */
  banco: string
  /** Itens de retorno parseados (apenas segmentos A com dados validos) */
  itens: RetornoItemParsed[]
  /** Total de linhas no arquivo */
  totalLinhas: number
  /** Linhas que nao puderam ser parseadas */
  erros: string[]
}

/**
 * Faz o parse de um arquivo de retorno CNAB 240.
 *
 * @param banco - Banco esperado (para selecionar o layout correto)
 * @param conteudo - Conteudo do arquivo como string
 */
export function parseRetorno(banco: BancoSuportado, conteudo: string): ParseRetornoResult {
  const layout = getLayout(banco)
  const linhas = conteudo.split(/\r?\n/).filter((l) => l.length >= 240)
  const itens: RetornoItemParsed[] = []
  const erros: string[] = []

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]

    // Verificar se e um detalhe (tipo registro = 3)
    const tipoRegistro = extractField(linha, 8, 1)
    if (tipoRegistro !== '3') continue

    // Verificar se e segmento A (os dados de pagamento)
    const segmento = extractField(linha, 14, 1)
    if (segmento !== 'A') continue

    try {
      const item = layout.parseRetornoDetalhe(linha)
      if (item && item.nossoNumero) {
        itens.push(item)
      }
    } catch {
      erros.push(`Linha ${i + 1}: Erro ao parsear detalhe`)
    }
  }

  return {
    banco: layout.nome,
    itens,
    totalLinhas: linhas.length,
    erros,
  }
}

/**
 * Le um arquivo de retorno como texto (encoding Windows-1252).
 * Retorna uma Promise com o conteudo do arquivo.
 */
export function readRetornoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Erro ao ler arquivo de retorno'))
    // Ler com encoding Windows-1252 (padrao CNAB)
    reader.readAsText(file, 'windows-1252')
  })
}
