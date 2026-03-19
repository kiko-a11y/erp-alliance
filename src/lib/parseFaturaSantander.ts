/**
 * Parser de faturas de cartao de credito Santander (PDF).
 * Usa pdfjs-dist para extrair texto do PDF e parsear lançamentos.
 */

export interface LancamentoCartaoParseado {
  data: string // YYYY-MM-DD
  descricao: string
  valor: number // centavos, always positive
  categoria_auto: string | null // uber, ifood, combustivel, etc
}

export interface FaturaParseada {
  mesReferencia: string // "2026-03"
  dataVencimento: string | null // YYYY-MM-DD
  lancamentos: LancamentoCartaoParseado[]
  valorTotal: number // centavos
}

// Auto-categorization keywords
const CATEGORIAS: Record<string, string[]> = {
  transporte: ['UBER', '99POP', '99APP', 'TAXI'],
  alimentacao: ['IFOOD', 'RAPPI', 'RESTAURANTE', 'LANCHONETE', 'PADARIA', 'STARBUCKS', 'MCDONALDS', 'BURGER'],
  combustivel: ['SHELL', 'BR DISTRIBUIDORA', 'IPIRANGA', 'POSTO', 'AUTO POSTO'],
  hospedagem: ['HOTEL', 'AIRBNB', 'BOOKING', 'POUSADA'],
  tecnologia: ['GOOGLE', 'APPLE', 'MICROSOFT', 'AMAZON AWS', 'ANTHROPIC', 'OPENAI', 'CLAUDE', 'GITHUB'],
  material: ['PAPELARIA', 'KALUNGA', 'LEROY', 'CASA & VIDEO'],
  assinatura: ['NETFLIX', 'SPOTIFY', 'DEEZER', 'DISNEY'],
}

/**
 * Categoriza automaticamente uma descricao de lancamento.
 */
function categorizarDescricao(descricao: string): string | null {
  const upper = descricao.toUpperCase()
  for (const [categoria, keywords] of Object.entries(CATEGORIAS)) {
    for (const keyword of keywords) {
      if (upper.includes(keyword)) {
        return categoria
      }
    }
  }
  return null
}

/**
 * Parseia uma data no formato DD/MM para YYYY-MM-DD.
 * O ano vem do mesReferencia ou do ano atual como fallback.
 */
function parseDateDDMM(ddmm: string, anoRef: number): string {
  const [dia, mes] = ddmm.split('/')
  return `${anoRef}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`
}

/**
 * Parseia um valor monetario brasileiro (ex: "1.234,56") para centavos.
 */
function parseValorBRL(valorStr: string): number {
  const cleaned = valorStr.replace(/\./g, '').replace(',', '.')
  const parsed = parseFloat(cleaned)
  if (isNaN(parsed)) return 0
  return Math.round(Math.abs(parsed) * 100)
}

/**
 * Parseia uma fatura Santander em PDF.
 * Formato tipico: DD/MM DESCRICAO VALOR (com virgula decimal)
 */
export async function parseFaturaSantanderPDF(file: File): Promise<FaturaParseada> {
  // Import pdfjs-dist dynamically
  const pdfjsLib = await import('pdfjs-dist')

  // Configure worker - use bundled worker
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.mjs',
    import.meta.url,
  ).toString()

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

  // Extract text from all pages
  const allLines: string[] = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const textContent = await page.getTextContent()
    const pageText = textContent.items
      .map((item: unknown) => (item as { str?: string }).str ?? '')
      .join(' ')

    // Split by newlines that might be in the text
    const lines = pageText.split(/\n/)
    allLines.push(...lines)
  }

  const fullText = allLines.join('\n')

  // Try to extract mes referencia from text
  // Look for patterns like "MES/ANO", "FATURA DE MARCO/2026", "03/2026" etc
  let mesReferencia = ''
  const mesRefMatch = fullText.match(/(?:FATURA|REFERENCIA|VENCIMENTO)[^\d]*(\d{2})\/(\d{4})/)
    || fullText.match(/(\d{2})\/(\d{4})/)
  if (mesRefMatch) {
    mesReferencia = `${mesRefMatch[2]}-${mesRefMatch[1]}`
  }

  // Try to extract vencimento
  let dataVencimento: string | null = null
  const vencMatch = fullText.match(/VENCIMENTO[^\d]*(\d{2})\/(\d{2})\/(\d{4})/)
  if (vencMatch) {
    dataVencimento = `${vencMatch[3]}-${vencMatch[2]}-${vencMatch[1]}`
  }

  // Determine the reference year for DD/MM dates
  const anoRef = mesReferencia
    ? parseInt(mesReferencia.split('-')[0])
    : new Date().getFullYear()

  // Parse lancamentos
  // Santander format: DD/MM DESCRICAO VALOR
  // Value pattern: digits with optional dots (milhar) and comma (decimal)
  const lancamentos: LancamentoCartaoParseado[] = []

  // Pattern: DD/MM followed by description and a BRL value
  const linePattern = /(\d{2}\/\d{2})\s+(.+?)\s+(-?\d[\d.]*,\d{2})\s*$/
  // Also try splitting fullText by multiple whitespace/newlines
  const textLines = fullText.split(/[\n\r]+/)

  for (const line of textLines) {
    const trimmed = line.trim()
    const match = trimmed.match(linePattern)
    if (match) {
      const [, dataPart, descricao, valorStr] = match
      const desc = descricao.trim()

      // Skip header-like or total lines
      if (desc.toUpperCase().includes('TOTAL') && desc.length < 15) continue
      if (desc.toUpperCase().includes('PAGAMENTO') && desc.length < 15) continue
      if (desc.toUpperCase().includes('SALDO ANTERIOR')) continue

      const valor = parseValorBRL(valorStr)
      if (valor === 0) continue

      lancamentos.push({
        data: parseDateDDMM(dataPart, anoRef),
        descricao: desc,
        valor,
        categoria_auto: categorizarDescricao(desc),
      })
    }
  }

  const valorTotal = lancamentos.reduce((acc, l) => acc + l.valor, 0)

  return {
    mesReferencia: mesReferencia || new Date().toISOString().slice(0, 7),
    dataVencimento,
    lancamentos,
    valorTotal,
  }
}

/**
 * Parseia fatura a partir de texto puro (fallback quando PDF nao funciona).
 * Aceita linhas no formato: DD/MM DESCRICAO VALOR
 */
export function parseFaturaTexto(text: string, mesRef?: string): FaturaParseada {
  const anoRef = mesRef
    ? parseInt(mesRef.split('-')[0])
    : new Date().getFullYear()

  const lancamentos: LancamentoCartaoParseado[] = []
  const linePattern = /(\d{2}\/\d{2})\s+(.+?)\s+(-?\d[\d.]*,\d{2})\s*$/

  for (const line of text.split(/[\n\r]+/)) {
    const trimmed = line.trim()
    const match = trimmed.match(linePattern)
    if (match) {
      const [, dataPart, descricao, valorStr] = match
      const desc = descricao.trim()
      const valor = parseValorBRL(valorStr)
      if (valor === 0) continue

      lancamentos.push({
        data: parseDateDDMM(dataPart, anoRef),
        descricao: desc,
        valor,
        categoria_auto: categorizarDescricao(desc),
      })
    }
  }

  const valorTotal = lancamentos.reduce((acc, l) => acc + l.valor, 0)

  return {
    mesReferencia: mesRef || new Date().toISOString().slice(0, 7),
    dataVencimento: null,
    lancamentos,
    valorTotal,
  }
}
