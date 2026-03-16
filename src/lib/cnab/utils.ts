/**
 * Utilitarios para geracao e parsing de arquivos CNAB 240
 */

import type { CnabField } from './types'

/** Preenche com zeros a esquerda (campos numericos) */
export function padLeft(value: string | number, length: number, char = '0'): string {
  const str = String(value)
  if (str.length >= length) return str.slice(0, length)
  return char.repeat(length - str.length) + str
}

/** Preenche com espacos a direita (campos alfanumericos) */
export function padRight(value: string, length: number, char = ' '): string {
  const str = value.slice(0, length)
  if (str.length >= length) return str
  return str + char.repeat(length - str.length)
}

/** Extrai apenas digitos de uma string */
export function onlyDigits(str: string): string {
  return str.replace(/\D/g, '')
}

/** Remove acentos e caracteres especiais (CNAB usa ASCII puro) */
export function removeAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '') // remove qualquer char fora do ASCII printavel
}

/** Converte data ISO (YYYY-MM-DD) para formato CNAB (DDMMAAAA) */
export function formatCnabDate(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return '00000000'
  const parts = isoDate.split('-')
  if (parts.length < 3) return '00000000'
  return `${parts[2]}${parts[1]}${parts[0]}`
}

/** Converte data CNAB (DDMMAAAA) para ISO (YYYY-MM-DD) */
export function parseCnabDate(cnabDate: string): string {
  if (!cnabDate || cnabDate.length < 8 || cnabDate === '00000000') return ''
  const dd = cnabDate.slice(0, 2)
  const mm = cnabDate.slice(2, 4)
  const yyyy = cnabDate.slice(4, 8)
  return `${yyyy}-${mm}-${dd}`
}

/** Formata valor em centavos para string CNAB (sem pontos, preenchido com zeros) */
export function formatCnabValue(centavos: number, length: number): string {
  return padLeft(Math.abs(Math.round(centavos)), length)
}

/** Converte string CNAB de valor para centavos */
export function parseCnabValue(str: string): number {
  return parseInt(str, 10) || 0
}

/** Data atual no formato CNAB (DDMMAAAA) */
export function todayCnab(): string {
  const now = new Date()
  const dd = padLeft(now.getDate(), 2)
  const mm = padLeft(now.getMonth() + 1, 2)
  const yyyy = now.getFullYear()
  return `${dd}${mm}${yyyy}`
}

/** Hora atual no formato CNAB (HHMMSS) */
export function nowTimeCnab(): string {
  const now = new Date()
  return padLeft(now.getHours(), 2) + padLeft(now.getMinutes(), 2) + padLeft(now.getSeconds(), 2)
}

/**
 * Monta uma linha CNAB de 240 caracteres a partir de campos posicionais.
 * Campos nao cobertos sao preenchidos com espacos.
 */
export function buildLine(fields: CnabField[]): string {
  const line = new Array(240).fill(' ')

  for (const field of fields) {
    const start = field.posicao - 1 // converter 1-based para 0-based
    const formatted =
      field.tipo === 'num'
        ? padLeft(onlyDigits(field.valor), field.tamanho)
        : padRight(removeAccents(field.valor), field.tamanho)

    for (let i = 0; i < field.tamanho; i++) {
      if (start + i < 240) {
        line[start + i] = formatted[i] || (field.tipo === 'num' ? '0' : ' ')
      }
    }
  }

  return line.join('')
}

/**
 * Extrai um campo de uma linha CNAB dado posicao e tamanho (1-based).
 */
export function extractField(line: string, posicao: number, tamanho: number): string {
  return line.slice(posicao - 1, posicao - 1 + tamanho)
}
