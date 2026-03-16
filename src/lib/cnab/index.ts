/**
 * Biblioteca CNAB 240 — Barrel export
 */

export { gerarRemessa, nomeArquivoRemessa, downloadCnabFile, getLayout } from './generator'
export { parseRetorno, readRetornoFile } from './parser'
export type {
  EmpresaCnab,
  PagamentoInput,
  RetornoItemParsed,
  BancoLayout,
} from './types'
