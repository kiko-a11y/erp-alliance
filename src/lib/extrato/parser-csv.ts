import type { CsvColumnMapping, ExtratoParseado, LancamentoParseado } from './types'

/**
 * Parser de extratos em CSV
 * Suporta separadores ; e , (detectado automaticamente)
 * O usuário mapeia as colunas via CsvColumnMapping
 */

function detectSeparator(content: string): string {
  const firstLines = content.split('\n').slice(0, 5).join('\n')
  const semicolons = (firstLines.match(/;/g) || []).length
  const commas = (firstLines.match(/,/g) || []).length
  return semicolons >= commas ? ';' : ','
}

function parseCSVLine(line: string, separator: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === separator && !inQuotes) {
      fields.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current.trim())
  return fields
}

function parseDate(dateStr: string): string {
  const clean = dateStr.replace(/["']/g, '').trim()

  // DD/MM/YYYY (padrão BR)
  const brMatch = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2].padStart(2, '0')}-${brMatch[1].padStart(2, '0')}`
  }

  // YYYY-MM-DD (ISO)
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (isoMatch) {
    return clean
  }

  // DD/MM/YY
  const shortMatch = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/)
  if (shortMatch) {
    const year = parseInt(shortMatch[3]) > 50 ? `19${shortMatch[3]}` : `20${shortMatch[3]}`
    return `${year}-${shortMatch[2].padStart(2, '0')}-${shortMatch[1].padStart(2, '0')}`
  }

  return clean
}

function parseValue(valueStr: string): number {
  const clean = valueStr.replace(/["']/g, '').trim()

  // Remove R$ e espaços
  let normalized = clean.replace(/R\$\s*/gi, '').replace(/\s/g, '')

  // Detecta formato BR: 1.234,56 → 1234.56
  if (/\d{1,3}(\.\d{3})+,\d{2}$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '').replace(',', '.')
  } else if (/,\d{2}$/.test(normalized)) {
    // Formato: 1234,56 → 1234.56
    normalized = normalized.replace(',', '.')
  }

  const value = parseFloat(normalized)
  if (isNaN(value)) return 0
  return Math.round(value * 100) // centavos
}

/**
 * Faz preview das primeiras linhas para o usuário mapear colunas
 */
export function previewCSV(content: string, maxRows = 5): { headers: string[]; rows: string[][]; separator: string } {
  const separator = detectSeparator(content)
  const lines = content.split('\n').filter((l) => l.trim().length > 0)

  const headers = lines.length > 0 ? parseCSVLine(lines[0], separator) : []
  const rows = lines.slice(1, 1 + maxRows).map((line) => parseCSVLine(line, separator))

  return { headers, rows, separator }
}

/**
 * Parse completo do CSV com mapeamento de colunas fornecido pelo usuário
 */
export function parseCSV(content: string, mapping: CsvColumnMapping): ExtratoParseado {
  const separator = detectSeparator(content)
  const lines = content.split('\n').filter((l) => l.trim().length > 0)

  // Pula header
  const dataLines = lines.slice(1)
  const lancamentos: LancamentoParseado[] = []

  for (let i = 0; i < dataLines.length; i++) {
    const fields = parseCSVLine(dataLines[i], separator)
    if (fields.length <= Math.max(mapping.data, mapping.descricao, mapping.valor)) continue

    const dataStr = fields[mapping.data] || ''
    const descricao = fields[mapping.descricao] || ''
    const valorStr = fields[mapping.valor] || ''

    if (!dataStr || !valorStr) continue

    const data = parseDate(dataStr)
    const valor = parseValue(valorStr)

    if (valor === 0) continue

    // Tipo: se tem coluna mapeada, usa ela; senão, infere do sinal
    let tipo: 'credito' | 'debito' = valor >= 0 ? 'credito' : 'debito'
    if (mapping.tipo !== undefined && fields[mapping.tipo]) {
      const tipoStr = fields[mapping.tipo].toLowerCase().trim()
      if (tipoStr.includes('deb') || tipoStr === 'd' || tipoStr === '-') {
        tipo = 'debito'
      } else if (tipoStr.includes('cred') || tipoStr.includes('créd') || tipoStr === 'c' || tipoStr === '+') {
        tipo = 'credito'
      }
    }

    lancamentos.push({
      data,
      descricao: descricao.substring(0, 500),
      valor: Math.abs(valor),
      tipo,
      identificador: `csv-${i}`,
    })
  }

  // Calcula período
  const datas = lancamentos.map((l) => l.data).sort()
  const periodoInicio = datas.length > 0 ? datas[0] : new Date().toISOString().substring(0, 10)
  const periodoFim = datas.length > 0 ? datas[datas.length - 1] : periodoInicio

  return {
    periodoInicio,
    periodoFim,
    lancamentos,
  }
}
