/**
 * Utilitários de formatação para padrões brasileiros.
 * Valores monetários são armazenados em centavos (inteiros)
 * para evitar problemas de ponto flutuante.
 */

/**
 * Formata input de valor monetário enquanto o usuário digita.
 * Retorna { display: string, centavos: number }
 */
export function formatCentavosInput(value: string | number): { display: string; centavos: number } {
  if (typeof value === 'number') {
    const display = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value / 100)
    return { display, centavos: value }
  }
  const digits = value.replace(/\D/g, '')
  const centavos = parseInt(digits || '0', 10)
  const display = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100)
  return { display, centavos }
}

/**
 * Converte centavos para valor decimal (para cálculos).
 * @example centsToBRL(123456) // 1234.56
 */
export function centsToBRL(cents: number | null | undefined): number {
  if (cents == null || isNaN(cents)) return 0
  return cents / 100
}

/**
 * Formata centavos para string BRL (R$ 1.234,56).
 * @example formatBRL(123456) // "R$ 1.234,56"
 * @example formatBRL(0) // "R$ 0,00"
 * @example formatBRL(-50000) // "-R$ 500,00"
 */
export function formatBRL(centavos: number | null | undefined): string {
  if (centavos == null || isNaN(centavos)) return 'R$ 0,00'
  const isNegative = centavos < 0
  const absolute = Math.abs(centavos)
  const reais = Math.floor(absolute / 100)
  const cents = absolute % 100

  const reaisFormatted = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const centsFormatted = cents.toString().padStart(2, '0')

  return `${isNegative ? '-' : ''}R$ ${reaisFormatted},${centsFormatted}`
}

/**
 * Formata centavos para string compacta (sem R$): 1.234,56
 * Ideal para planilhas onde espaço é limitado.
 * @example formatBRLCompact(123456) // "1.234,56"
 * @example formatBRLCompact(0) // "0,00"
 */
export function formatBRLCompact(centavos: number | null | undefined): string {
  if (centavos == null || isNaN(centavos)) return '0,00'
  const isNegative = centavos < 0
  const absolute = Math.abs(centavos)
  const reais = Math.floor(absolute / 100)
  const cents = absolute % 100

  const reaisFormatted = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const centsFormatted = cents.toString().padStart(2, '0')

  return `${isNegative ? '-' : ''}${reaisFormatted},${centsFormatted}`
}

/**
 * Parseia string BRL para centavos.
 * Aceita formatos como "R$ 1.234,56", "1234,56", "1234.56".
 * @example parseBRL("R$ 1.234,56") // 123456
 * @example parseBRL("1234,56") // 123456
 * @example parseBRL("50") // 5000
 */
export function parseBRL(value: string): number {
  // Remove R$, espaços e pontos de milhar
  let cleaned = value
    .replace(/R\$\s?/g, '')
    .replace(/\s/g, '')
    .trim()

  // Se tem vírgula, trata como separador decimal BR
  if (cleaned.includes(',')) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.')
  }

  const parsed = parseFloat(cleaned)

  if (isNaN(parsed)) {
    return 0
  }

  return Math.round(parsed * 100)
}

/**
 * Formata CNPJ (XX.XXX.XXX/XXXX-XX).
 * Aceita apenas dígitos, formata se tiver 14 dígitos.
 * @example formatCNPJ("12345678000195") // "12.345.678/0001-95"
 */
export function formatCNPJ(cnpj: string): string {
  const digits = cnpj.replace(/\D/g, '')

  if (digits.length !== 14) {
    return cnpj
  }

  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    '$1.$2.$3/$4-$5'
  )
}

/**
 * Formata CPF (XXX.XXX.XXX-XX).
 * Aceita apenas dígitos, formata se tiver 11 dígitos.
 * @example formatCPF("12345678909") // "123.456.789-09"
 */
export function formatCPF(cpf: string): string {
  const digits = cpf.replace(/\D/g, '')

  if (digits.length !== 11) {
    return cpf
  }

  return digits.replace(
    /^(\d{3})(\d{3})(\d{3})(\d{2})$/,
    '$1.$2.$3-$4'
  )
}

/**
 * Formata data para dd/mm/yyyy.
 * Trata strings ISO date-only ("2024-03-15") diretamente,
 * sem new Date(), para evitar shift de timezone.
 * @example formatDate("2024-03-15") // "15/03/2024"
 * @example formatDate(new Date(2024, 2, 15)) // "15/03/2024"
 */
export function formatDate(date: string | Date): string {
  // String ISO date-only (YYYY-MM-DD): parsear direto sem timezone
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [year, month, day] = date.split('-')
    return `${day}/${month}/${year}`
  }

  const d = typeof date === 'string' ? new Date(date) : date

  if (isNaN(d.getTime())) {
    return ''
  }

  const day = d.getDate().toString().padStart(2, '0')
  const month = (d.getMonth() + 1).toString().padStart(2, '0')
  const year = d.getFullYear()

  return `${day}/${month}/${year}`
}

/**
 * Formata data e hora para dd/mm/yyyy HH:mm.
 * @example formatDateTime("2024-03-15T14:30:00") // "15/03/2024 14:30"
 */
export function formatDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date

  if (isNaN(d.getTime())) {
    return ''
  }

  const day = d.getDate().toString().padStart(2, '0')
  const month = (d.getMonth() + 1).toString().padStart(2, '0')
  const year = d.getFullYear()
  const hours = d.getHours().toString().padStart(2, '0')
  const minutes = d.getMinutes().toString().padStart(2, '0')

  return `${day}/${month}/${year} ${hours}:${minutes}`
}

/**
 * Valida CNPJ com dígitos verificadores.
 * Implementa o algoritmo oficial de validação.
 * @example validateCNPJ("12.345.678/0001-95") // true ou false
 * @example validateCNPJ("12345678000195") // true ou false
 */
export function validateCNPJ(cnpj: string): boolean {
  const digits = cnpj.replace(/\D/g, '')

  if (digits.length !== 14) {
    return false
  }

  // Rejeita CNPJs com todos os dígitos iguais
  if (/^(\d)\1{13}$/.test(digits)) {
    return false
  }

  // Validação do primeiro dígito verificador
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  let sum = 0

  for (let i = 0; i < 12; i++) {
    sum += parseInt(digits[i]) * weights1[i]
  }

  let remainder = sum % 11
  const digit1 = remainder < 2 ? 0 : 11 - remainder

  if (parseInt(digits[12]) !== digit1) {
    return false
  }

  // Validação do segundo dígito verificador
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  sum = 0

  for (let i = 0; i < 13; i++) {
    sum += parseInt(digits[i]) * weights2[i]
  }

  remainder = sum % 11
  const digit2 = remainder < 2 ? 0 : 11 - remainder

  if (parseInt(digits[13]) !== digit2) {
    return false
  }

  return true
}

/**
 * Valida CPF com dígitos verificadores.
 * Implementa o algoritmo oficial de validação.
 * @example validateCPF("123.456.789-09") // true ou false
 * @example validateCPF("12345678909") // true ou false
 */
export function validateCPF(cpf: string): boolean {
  const digits = cpf.replace(/\D/g, '')

  if (digits.length !== 11) {
    return false
  }

  // Rejeita CPFs com todos os dígitos iguais
  if (/^(\d)\1{10}$/.test(digits)) {
    return false
  }

  // Validação do primeiro dígito verificador
  let sum = 0

  for (let i = 0; i < 9; i++) {
    sum += parseInt(digits[i]) * (10 - i)
  }

  let remainder = (sum * 10) % 11
  const digit1 = remainder === 10 ? 0 : remainder

  if (parseInt(digits[9]) !== digit1) {
    return false
  }

  // Validação do segundo dígito verificador
  sum = 0

  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits[i]) * (11 - i)
  }

  remainder = (sum * 10) % 11
  const digit2 = remainder === 10 ? 0 : remainder

  if (parseInt(digits[10]) !== digit2) {
    return false
  }

  return true
}
