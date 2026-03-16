/** Tipos para parsing de extratos bancários */

export interface LancamentoParseado {
  data: string         // YYYY-MM-DD
  descricao: string
  valor: number        // centavos (positivo = crédito, negativo = débito)
  tipo: 'credito' | 'debito'
  identificador?: string // fitid no OFX, ou linha no CSV
}

export interface ExtratoParseado {
  banco?: string
  conta?: string
  agencia?: string
  periodoInicio: string  // YYYY-MM-DD
  periodoFim: string     // YYYY-MM-DD
  saldoInicial?: number  // centavos
  saldoFinal?: number    // centavos
  lancamentos: LancamentoParseado[]
}

/** Mapeamento de colunas para import CSV */
export interface CsvColumnMapping {
  data: number        // índice da coluna de data
  descricao: number   // índice da coluna de descrição
  valor: number       // índice da coluna de valor
  tipo?: number       // índice da coluna de tipo (opcional, inferido do sinal)
}
