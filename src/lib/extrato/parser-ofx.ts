import type { ExtratoParseado, LancamentoParseado } from './types'

/**
 * Parser de arquivos OFX (Open Financial Exchange)
 * Formato usado por bancos brasileiros para exportar extratos
 * Suporta tanto OFX/SGML (v1) quanto OFX/XML (v2)
 */

function getTagValue(content: string, tag: string): string | undefined {
  // Formato SGML: <TAG>valor (sem fechamento)
  const sgmlRegex = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i')
  const sgmlMatch = content.match(sgmlRegex)
  if (sgmlMatch) return sgmlMatch[1].trim()

  // Formato XML: <TAG>valor</TAG>
  const xmlRegex = new RegExp(`<${tag}>\\s*([^<]+?)\\s*</${tag}>`, 'i')
  const xmlMatch = content.match(xmlRegex)
  if (xmlMatch) return xmlMatch[1].trim()

  return undefined
}

function parseOfxDate(dateStr: string): string {
  // Formatos: 20240115, 20240115120000, 20240115120000[-3:BRT]
  const clean = dateStr.replace(/\[.*\]/, '').trim()
  const year = clean.substring(0, 4)
  const month = clean.substring(4, 6)
  const day = clean.substring(6, 8)
  return `${year}-${month}-${day}`
}

function parseOfxAmount(amountStr: string): number {
  // Valores OFX: "-150.00" ou "1500,50" (depende do banco)
  const clean = amountStr.replace(/\s/g, '').replace(',', '.')
  const value = parseFloat(clean)
  if (isNaN(value)) return 0
  return Math.round(value * 100) // converte para centavos
}

function extractTransactions(content: string): LancamentoParseado[] {
  const lancamentos: LancamentoParseado[] = []

  // Encontra todos os blocos STMTTRN (transações)
  const transRegex = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>))/gi
  let match: RegExpExecArray | null

  while ((match = transRegex.exec(content)) !== null) {
    const block = match[1]

    const trntype = getTagValue(block, 'TRNTYPE') || ''
    const dtposted = getTagValue(block, 'DTPOSTED') || ''
    const trnamt = getTagValue(block, 'TRNAMT') || '0'
    const fitid = getTagValue(block, 'FITID') || ''
    const memo = getTagValue(block, 'MEMO') || ''
    const name = getTagValue(block, 'NAME') || ''

    if (!dtposted) continue

    const valor = parseOfxAmount(trnamt)
    const descricao = (memo || name || trntype).substring(0, 500)

    lancamentos.push({
      data: parseOfxDate(dtposted),
      descricao,
      valor: Math.abs(valor),
      tipo: valor < 0 ? 'debito' : 'credito',
      identificador: fitid || undefined,
    })
  }

  return lancamentos
}

export function parseOFX(content: string): ExtratoParseado {
  const lancamentos = extractTransactions(content)

  // Período
  const dtstart = getTagValue(content, 'DTSTART')
  const dtend = getTagValue(content, 'DTEND')

  // Saldos
  const balamt = getTagValue(content, 'BALAMT')
  const ledgerbal = content.match(/<LEDGERBAL>([\s\S]*?)(?:<\/LEDGERBAL>|<AVAILBAL>|<\/STMTRS>)/i)
  const saldoFinalStr = ledgerbal ? getTagValue(ledgerbal[1], 'BALAMT') : balamt

  // Dados da conta
  const bankid = getTagValue(content, 'BANKID')
  const branchid = getTagValue(content, 'BRANCHID')
  const acctid = getTagValue(content, 'ACCTID')

  // Calcula período se não tem DTSTART/DTEND
  let periodoInicio = dtstart ? parseOfxDate(dtstart) : ''
  let periodoFim = dtend ? parseOfxDate(dtend) : ''

  if (!periodoInicio && lancamentos.length > 0) {
    const datas = lancamentos.map((l) => l.data).sort()
    periodoInicio = datas[0]
    periodoFim = datas[datas.length - 1]
  }

  return {
    banco: bankid || undefined,
    agencia: branchid || undefined,
    conta: acctid || undefined,
    periodoInicio,
    periodoFim,
    saldoInicial: undefined, // OFX geralmente só tem saldo final
    saldoFinal: saldoFinalStr ? parseOfxAmount(saldoFinalStr) : undefined,
    lancamentos,
  }
}
