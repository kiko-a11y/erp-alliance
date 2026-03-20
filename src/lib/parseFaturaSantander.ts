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
  transporte: ['UBER', '99POP', '99APP', 'TAXI', 'CABIFY'],
  alimentacao: ['IFOOD', 'RAPPI', 'RESTAURANTE', 'LANCHONETE', 'PADARIA', 'STARBUCKS', 'MCDONALDS', 'BURGER', 'PIZZA'],
  combustivel: ['SHELL', 'BR DISTRIBUIDORA', 'IPIRANGA', 'POSTO', 'AUTO POSTO'],
  hospedagem: ['HOTEL', 'AIRBNB', 'BOOKING', 'POUSADA'],
  tecnologia: ['GOOGLE', 'APPLE', 'MICROSOFT', 'AMAZON AWS', 'ANTHROPIC', 'OPENAI', 'CLAUDE', 'GITHUB', 'FACEBK', 'META ADS'],
  material: ['PAPELARIA', 'KALUNGA', 'LEROY', 'CASA & VIDEO'],
  assinatura: ['NETFLIX', 'SPOTIFY', 'DEEZER', 'DISNEY', 'ANUIDADE'],
  marketing: ['FACEBK', 'FACEBOOK', 'INSTAGRAM', 'GOOGLE ADS', 'TIKTOK', 'LINKEDIN'],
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
 *
 * Formato real do Santander (extraido do PDF):
 * O texto vem como uma string continua onde as transacoes seguem o padrao:
 * DD/MM/AAAA DESCRICAO VALOR 0,00 COTACAO
 *
 * Exemplo:
 * 01/02/2026 GOOGLE ADS9374644352 5,92 0,00 5,543
 * 13/02/2026 FACEBK *RPKZBC9J62 450,19 0,00 5,477
 */
export async function parseFaturaSantanderPDF(file: File): Promise<FaturaParseada> {
  // Import pdfjs-dist dynamically
  const pdfjsLib = await import('pdfjs-dist')

  // Configure worker
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.mjs',
    import.meta.url,
  ).toString()

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

  // Extract text from all pages - preserve positioning
  let fullText = ''
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const textContent = await page.getTextContent()

    // Group items by Y position to reconstruct lines
    const items = textContent.items as Array<{ str: string; transform: number[] }>
    const lineMap = new Map<number, Array<{ x: number; text: string }>>()

    for (const item of items) {
      if (!item.str?.trim()) continue
      const y = Math.round(item.transform[5]) // Y position
      const x = Math.round(item.transform[4]) // X position
      if (!lineMap.has(y)) lineMap.set(y, [])
      lineMap.get(y)!.push({ x, text: item.str })
    }

    // Sort lines by Y (top to bottom = descending Y) and items by X
    const sortedLines = [...lineMap.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) =>
        items.sort((a, b) => a.x - b.x).map(i => i.text).join(' ')
      )

    fullText += sortedLines.join('\n') + '\n'
  }

  // Parse using the reconstructed text
  return parseFaturaTexto(fullText)
}

/**
 * Parseia fatura a partir de texto (funciona tanto de PDF quanto texto puro).
 */
export function parseFaturaTexto(text: string, mesRef?: string): FaturaParseada {
  const lines = text.split(/\n/)

  // Extrair data de vencimento
  let dataVencimento: string | null = null
  for (const line of lines) {
    // "Data do Vencimento: 10/03/2026" ou "Vencimento 10/03/2026"
    const vencMatch = line.match(/[Vv]encimento[^\d]*(\d{2})\/(\d{2})\/(\d{4})/)
    if (vencMatch) {
      dataVencimento = `${vencMatch[3]}-${vencMatch[2]}-${vencMatch[1]}`
      break
    }
  }

  // Determinar ano de referencia
  let anoRef = new Date().getFullYear()
  if (mesRef) {
    anoRef = parseInt(mesRef.split('-')[0])
  } else if (dataVencimento) {
    anoRef = parseInt(dataVencimento.split('-')[0])
  }

  // Extrair mes referencia
  let mesReferencia = mesRef || ''
  if (!mesReferencia && dataVencimento) {
    mesReferencia = dataVencimento.slice(0, 7)
  }

  // Parse lancamentos
  const lancamentos: LancamentoCartaoParseado[] = []

  // Padroes para encontrar transacoes:
  // Formato 1: DD/MM/AAAA DESCRICAO VALOR
  // Formato 2: DD/MM DESCRICAO VALOR
  const patterns = [
    // DD/MM/YYYY ... valor com virgula
    /(\d{2})\/(\d{2})\/(\d{4})\s+(.+?)\s+(-?\d[\d.]*,\d{2})/,
    // DD/MM ... valor com virgula (sem ano)
    /^(\d{2})\/(\d{2})\s+(.+?)\s+(-?\d[\d.]*,\d{2})/,
  ]

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    // Tentar padrao com ano completo primeiro
    let match = trimmed.match(patterns[0])
    if (match) {
      const [, dia, mes, ano, descricao, valorStr] = match
      const desc = descricao.trim()

      // Skip linhas de pagamento, total, saldo
      if (skipLine(desc)) continue

      const valor = parseValorBRL(valorStr)
      if (valor === 0) continue

      // Valores negativos sao pagamentos (ex: PAGAMENTO DE FATURA)
      if (valorStr.startsWith('-')) continue

      lancamentos.push({
        data: `${ano}-${mes}-${dia}`,
        descricao: desc,
        valor,
        categoria_auto: categorizarDescricao(desc),
      })
      continue
    }

    // Tentar padrao sem ano
    match = trimmed.match(patterns[1])
    if (match) {
      const [, dia, mes, descricao, valorStr] = match
      const desc = descricao.trim()

      if (skipLine(desc)) continue

      const valor = parseValorBRL(valorStr)
      if (valor === 0) continue
      if (valorStr.startsWith('-')) continue

      lancamentos.push({
        data: `${anoRef}-${mes}-${dia}`,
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

function skipLine(desc: string): boolean {
  const upper = desc.toUpperCase()
  return (
    upper.includes('PAGAMENTO DE FATURA') ||
    upper.includes('SALDO ANTERIOR') ||
    upper.includes('TOTAL DE DESPESAS') ||
    upper.includes('TOTAL DESTA FATURA') ||
    upper.includes('PAGAMENTO MINIMO') ||
    upper.includes('LIMITE DISPONIVEL') ||
    upper.includes('DEMONSTRATIVO') ||
    upper.includes('PARCELAS A VENCER') ||
    upper.includes('PAGAMENTO RECEBIDO') ||
    upper.includes('CREDITO DISPONIVEL') ||
    (upper.includes('TOTAL') && desc.length < 20) ||
    // Descrição é apenas "R$" ou vazia (linha de total capturada errado)
    desc.trim() === 'R$' ||
    desc.trim() === '' ||
    desc.trim().length <= 2
  )
}
