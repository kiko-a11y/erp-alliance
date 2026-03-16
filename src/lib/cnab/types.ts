/**
 * Tipos internos da biblioteca CNAB 240
 */

import type { FormaPagamento } from '@/types'

/** Campo posicional CNAB */
export interface CnabField {
  /** Posição inicial (1-based) */
  posicao: number
  /** Tamanho em caracteres */
  tamanho: number
  /** Tipo: numerico (zeros a esquerda) ou alfanumerico (espacos a direita) */
  tipo: 'num' | 'alfa'
  /** Valor do campo */
  valor: string
}

/** Dados da empresa para o header */
export interface EmpresaCnab {
  tipoInscricao: '1' | '2' // 1=CPF 2=CNPJ
  inscricaoNumero: string // CNPJ sem pontuacao
  convenio: string // Codigo convenio com o banco
  agencia: string
  conta: string
  digitoConta: string
  nomeEmpresa: string
}

/** Dados de um pagamento para gerar detalhe */
export interface PagamentoInput {
  /** ID da conta_pagar (para referencia) */
  contaPagarId: string
  /** Tipo de favorecido: 1=CPF 2=CNPJ */
  tipoFavorecido: '1' | '2'
  /** CPF ou CNPJ do favorecido (so digitos) */
  inscricaoFavorecido: string
  /** Nome/razao social do favorecido */
  nomeFavorecido: string
  /** Banco destino (codigo FEBRABAN 3 digitos) */
  bancoDestino: string
  /** Agencia destino */
  agenciaDestino: string
  /** Conta destino */
  contaDestino: string
  /** Digito da conta destino */
  digitoContaDestino: string
  /** Valor em centavos */
  valor: number
  /** Data de pagamento desejada (YYYY-MM-DD) */
  dataPagamento: string
  /** Forma de pagamento */
  formaPagamento: FormaPagamento
  /** Chave PIX (quando forma=pix) */
  chavePix?: string
  /** Tipo PIX */
  tipoPix?: string
  /** Nosso numero (gerado pelo sistema) */
  nossoNumero: string
  /** Numero da NF (opcional) */
  numeroNF?: string
}

/** Resultado do parsing de uma linha de retorno */
export interface RetornoItemParsed {
  nossoNumero: string
  valor: number // centavos
  dataPagamento: string // YYYY-MM-DD
  statusBanco: string // codigo de ocorrencia original
  statusDescricao: string // descricao legivel
  pago: boolean // se o banco confirmou pagamento com sucesso
}

/** Tipo de registro CNAB (posicao 8) */
export type TipoRegistro =
  | '0' // Header arquivo
  | '1' // Header lote
  | '3' // Detalhe
  | '5' // Trailer lote
  | '9' // Trailer arquivo

/** Tipo de servico do lote */
export type TipoServico = '20' // Pagamento fornecedores

/** Interface que cada layout de banco deve implementar */
export interface BancoLayout {
  codigo: string // Codigo FEBRABAN (033, 237, 104)
  nome: string
  buildHeaderArquivo: (empresa: EmpresaCnab, sequencial: number, dataGeracao: string) => string
  buildHeaderLote: (empresa: EmpresaCnab, sequencialLote: number) => string
  buildDetalheSegmentoA: (pagamento: PagamentoInput, sequencialRegistro: number, sequencialLote: number) => string
  buildDetalheSegmentoB: (pagamento: PagamentoInput, sequencialRegistro: number, sequencialLote: number) => string
  buildTrailerLote: (sequencialLote: number, qtdRegistros: number, valorTotal: number) => string
  buildTrailerArquivo: (qtdLotes: number, qtdRegistros: number) => string
  parseRetornoDetalhe: (linha: string) => RetornoItemParsed | null
}
