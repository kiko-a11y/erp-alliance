// Roles do sistema
export type UserRole = 'operacional' | 'financeiro' | 'gerente' | 'diretoria' | 'convidado'

// Tipos de BU
export type TipoBU = 'nsco' | 'eventos_cidade' | 'complex'

// Status de pagamento
export type StatusPagamento =
  | 'pendente'
  | 'aprovado_gerente'
  | 'aprovado_diretoria'
  | 'processado'
  | 'pago'
  | 'parcial'
  | 'conciliado'
  | 'rejeitado'
  | 'devolvido'

// Status de projeto
export type StatusProjeto =
  | 'em_orcamento'
  | 'aprovado'
  | 'em_execucao'
  | 'finalizado'
  | 'cancelado'

// Status de conta a receber
export type StatusContaReceber =
  | 'a_faturar'
  | 'faturado'
  | 'a_receber'
  | 'recebido'
  | 'conciliado'

// Forma de pagamento
export type FormaPagamento = 'boleto' | 'ted' | 'pix' | 'gps' | 'darf' | 'concessionaria'

// Forma de recebimento
export type FormaRecebimento = 'boleto' | 'ted' | 'pix' | 'cartao' | 'deposito' | 'outro'

// Status de cadastro de fornecedor
export type StatusCadastro = 'aprovado' | 'pendente' | 'rejeitado'

// Ação de aprovação
export type AcaoAprovacao = 'aprovado' | 'rejeitado' | 'devolvido'

// Nível de aprovação
export type NivelAprovacao = 'gerente' | 'diretoria'

// Frequência de recorrência (contas a pagar)
export type FrequenciaRecorrencia = 'mensal' | 'quinzenal' | 'semanal'

// Tipo de despesa recorrente
export type TipoDespesaRecorrente = 'fixa' | 'fixa_variavel' | 'variavel'

// Frequência de despesa recorrente
export type FrequenciaRecorrente = 'mensal' | 'bimestral' | 'trimestral' | 'semestral' | 'anual'

// Tipo de contrato de funcionário
export type TipoContrato = 'clt' | 'pj' | 'estagiario'

// Status de folha de pagamento
export type StatusFolha = 'rascunho' | 'conferido' | 'aprovado' | 'pago'

// Origem de conta a pagar (manual, recorrente, folha)
export type OrigemContaPagar = 'manual' | 'recorrente' | 'folha'

// Status de item de orcamento
export type StatusItemOrcamento = 'orcando' | 'fechado' | 'cancelado'

// Tipo de sócio do projeto
export type TipoSocio = 'interno' | 'externo'

// Forma de faturamento (modelo nSco)
export type FormaFaturamento =
  | 'pagamento_direto'
  | 'pagamento_via_agencia'
  | 'custo_agencia'
  | 'despesa_comprovar'

// Bancos suportados
export type BancoSuportado = 'santander' | 'bradesco' | 'caixa'

// Regime tributário
export type RegimeTributario = 'simples' | 'presumido' | 'lucro_real'

// Interface base para entidades
export interface BaseEntity {
  id: string
  created_at: string
  updated_at?: string
}

// Empresa (CNPJ do grupo)
export interface Empresa extends BaseEntity {
  razao_social: string
  nome_fantasia?: string
  cnpj: string
  inscricao_estadual?: string
  inscricao_municipal?: string
  regime_tributario: RegimeTributario
  endereco?: {
    logradouro?: string
    numero?: string
    complemento?: string
    bairro?: string
    cidade?: string
    uf?: string
    cep?: string
  }
  ativa: boolean
}

// Business Unit
export interface BusinessUnit extends BaseEntity {
  nome: string
  tipo_bu: TipoBU
  cnpj: string
  cidade: string
  ativo: boolean
  fluxo?: QuadroOperacao | null
}

// Usuário
export interface User extends BaseEntity {
  email: string
  nome: string
  role: UserRole
  ativo: boolean
  avatar_url?: string | null
}

// Fornecedor
export interface Fornecedor extends BaseEntity {
  cnpj?: string
  cpf?: string
  razao_social: string
  nome_fantasia?: string
  endereco: {
    logradouro?: string
    numero?: string
    complemento?: string
    bairro?: string
    cidade?: string
    uf?: string
    cep?: string
  }
  contato: {
    telefone?: string
    email?: string
    responsavel?: string
  }
  dados_bancarios: {
    banco?: string
    agencia?: string
    conta?: string
    tipo_conta?: 'corrente' | 'poupanca'
    pix?: string
    tipo_pix?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'
    condicao_pagamento?: 'pix' | 'ted' | 'boleto'
  }
  categoria?: string
  tipo_servico?: string
  situacao_cadastral?: string
  inscricao_municipal?: string
  inscricao_estadual?: string
  status_cadastro: StatusCadastro
  ativo: boolean
  is_nasala79: boolean
  is_interno: boolean
  subgrupo_padrao?: string
}

// Cliente
export interface Cliente extends BaseEntity {
  cnpj?: string
  cpf?: string
  razao_social: string
  nome_fantasia?: string
  contato: {
    responsavel?: string
    telefone?: string
    email?: string
  }
  ativo: boolean
}

// Projeto
export interface Projeto extends BaseEntity {
  nome: string
  cliente_id?: string
  bu_id: string
  data_inicio?: string
  data_fim?: string
  multiplas_datas: boolean
  competencia?: string // formato YYYY-MM
  fechamento_operacional: boolean
  fechamento_financeiro: boolean
  status: StatusProjeto
  orcamento_previsto: number // em centavos
  responsavel_id?: string
  created_by: string
  tem_socios_externos: boolean
  // nSco: honorários e impostos
  fee_percentual?: number | null    // 15.00 = 15%
  imposto_percentual?: number | null // 16.33 = 16.33%
  imposto_real_percentual?: number | null // 12.00 = 12% (imposto efetivo pago pela nSala)
  // joins opcionais
  clientes?: { razao_social: string } | null
  business_units?: { nome: string; tipo_bu: TipoBU } | null
  responsavel?: { nome: string } | null
}

// Data individual de evento do projeto
export interface ProjetoData {
  id: string
  projeto_id: string
  data: string
  ordem: number
}

// Grupo de custos do projeto (instancia)
export interface ProjetoGrupo extends BaseEntity {
  projeto_id: string
  numero: number
  nome: string
  ordem: number
  orcamento_previsto: number // centavos
  subgrupos?: ProjetoSubgrupo[]
}

// Subgrupo de custos do projeto (instancia)
export interface ProjetoSubgrupo {
  id: string
  grupo_id: string
  nome: string
  requer_descricao: boolean
  ordem: number
}

// Item individual do orcamento do projeto (planilha Monday-style)
export interface ProjetoItemOrcamento extends BaseEntity {
  projeto_id: string
  grupo_id: string
  subgrupo_id: string
  responsavel_id?: string
  fornecedor_id?: string
  projeto_data_id?: string | null
  descricao: string
  // Orcado
  qtd_orcado: number
  dias_orcado: number
  valor_unitario_orcado: number // centavos
  // Realizado
  qtd_realizado: number
  dias_realizado: number
  valor_unitario_realizado: number // centavos
  // Lei incentivo (futuro)
  valor_lei_incentivo: number // centavos
  projeto_lei: string
  // nSco: faturamento e Saving
  forma_faturamento?: FormaFaturamento | null
  tem_saving?: boolean
  saving_valor?: number | null       // centavos (valor absoluto do saving)
  saving_fornecedor_recebe?: boolean  // fornecedor recebe direto do cliente?
  // Baixa direta (pagamento direto pelo cliente ao fornecedor)
  baixa_direta?: boolean
  baixa_direta_em?: string
  baixa_direta_por?: string
  // Meta
  observacao: string
  ordem: number
  is_template_row: boolean
  status_item: string // 'orcando' | 'fechado' | 'cancelado'
  created_by: string
  // Joins
  responsavel?: { nome: string } | null
  fornecedores?: { razao_social: string; is_interno?: boolean } | null
  projeto_subgrupos?: { nome: string } | null
  projeto_datas?: { data: string } | null
  projeto_lei_id?: string
  projetos_lei?: { nome: string } | null
  versao_id?: string | null
  fontes_lei?: ItemOrcamentoFonteLei[]
}

// Fonte de lei para item de orçamento (junction table)
export interface ItemOrcamentoFonteLei {
  id: string
  item_orcamento_id: string
  projeto_lei_id: string
  valor: number
  created_by?: string | null
  projetos_lei?: { nome: string; modalidade?: string; valor_captado?: number } | null
}

// Fonte de pagamento por conta a pagar
export interface ContaPagarFonte {
  id: string
  conta_pagar_id: string
  projeto_lei_id: string | null
  valor: number
  projetos_lei?: { nome: string } | null
}

// Versão de orçamento
export interface ProjetoVersao {
  id: string
  projeto_id: string
  numero: number
  nome: string | null
  status: 'em_edicao' | 'aprovada'
  data_aprovacao: string | null
  aprovada_por: string | null
  aprovada_por_nome?: string | null
  created_by: string | null
  created_by_nome?: string | null
  created_at: string
}

// Template de item de orcamento (configuracao por tipo_bu)
export interface ProjetoItemOrcamentoTemplate {
  id: string
  tipo_bu: string
  grupo_template_id: string
  subgrupo_template_id: string
  descricao: string
  ordem: number
  created_at: string
  updated_at: string
  // Joins
  grupo_template?: { numero: number; nome: string } | null
  subgrupo_template?: { nome: string } | null
}

// Sócio do projeto (interno = BU/naSala, externo = parceiro)
export interface ProjetoSocio extends BaseEntity {
  projeto_id: string
  nome: string
  tipo: TipoSocio
  percentual: number // basis points: 6000 = 60.00%
  ordem: number
}

// Receita do projeto — detalhes

export interface LoteItem {
  nome: string           // "1º Lote", "2º Lote", etc.
  quantidade: number     // número de ingressos
  preco: number          // preço unitário em centavos
}

export interface ReceitaDetalhesPublico {
  tipo: 'publico'
  previsto: { pessoas: number; ticket_medio: number }
  realizado: { pessoas: number; ticket_medio: number }
  /** Lotes de ingressos (opcional — quando presente, os totais são calculados pela soma dos lotes) */
  lotes_previsto?: LoteItem[]
  lotes_realizado?: LoteItem[]
}

export interface ReceitaPatrocinadorItem {
  nome: string
  valor_previsto: number
  valor_realizado: number
}

export interface ReceitaDetalhesPatrocinio {
  tipo: 'patrocinio'
  empresas: ReceitaPatrocinadorItem[]
}

export type ReceitaDetalhes = ReceitaDetalhesPublico | ReceitaDetalhesPatrocinio

export interface ProjetoReceita extends BaseEntity {
  projeto_id: string
  tipo_receita: string
  descricao?: string
  valor_previsto: number // centavos
  valor_realizado: number // centavos
  detalhes?: ReceitaDetalhes | null
}

// Template de grupo de custos
export interface GrupoTemplate {
  id: string
  tipo_bu: string
  numero: number
  nome: string
  ordem: number
  subgrupos?: SubgrupoTemplate[]
}

// Template de subgrupo de custos
export interface SubgrupoTemplate {
  id: string
  grupo_template_id: string
  nome: string
  requer_descricao: boolean
  ordem: number
}

// Template de tipo de receita
export interface ReceitaTipoTemplate {
  id: string
  tipo_bu: string
  nome: string
  ordem: number
}

// Conta a Pagar
export interface ContaPagar extends BaseEntity {
  fornecedor_id: string
  bu_id: string
  projeto_id?: string
  projeto_subgrupo_id?: string
  plano_contas_admin_id?: string
  descricao: string
  valor: number // em centavos
  valor_pago: number // em centavos
  numero_nf?: string
  quantidade: number
  valor_unitario: number // em centavos
  tipo_item?: 'produto' | 'servico'
  numero_programacao?: string
  data_vencimento?: string
  data_pagamento_desejada: string
  forma_pagamento: FormaPagamento
  recorrente?: boolean
  frequencia_recorrencia?: FrequenciaRecorrencia
  status: StatusPagamento
  arquivo_nf_url?: string
  comprovante_url?: string
  comprovante_auto_url?: string
  // Vínculo com NF e retenções tributárias
  nf_recebida_id?: string
  iss_retido?: boolean
  iss_valor?: number // centavos
  is_iss_municipio?: boolean
  irrf_retido?: boolean
  irrf_valor?: number
  pis_retido?: boolean
  pis_valor?: number
  cofins_retido?: boolean
  cofins_valor?: number
  csll_retido?: boolean
  csll_valor?: number
  tipo_retencao?: string // 'iss_municipio' | 'irrf' | 'pis' | 'cofins' | 'csll'
  conta_pagar_principal_id?: string
  triado: boolean
  triado_em?: string
  triado_por?: string
  conta_bancaria_id?: string
  item_orcamento_id?: string
  empresa_id?: string
  origem?: OrigemContaPagar
  created_by: string
  // joins opcionais
  fornecedores?: { razao_social: string; cnpj?: string; cpf?: string; dados_bancarios?: Fornecedor['dados_bancarios']; is_interno?: boolean; is_nasala79?: boolean } | null
  projetos?: { nome: string } | null
  business_units?: { nome: string } | null
  projeto_subgrupos?: { nome: string; grupo_id: string } | null
  plano_contas_admin?: { codigo: string; nome: string } | null
  users?: { nome: string } | null
  contas_bancarias?: { nome: string; banco_nome: string } | null
  empresas?: { razao_social: string; cnpj: string } | null
}

// Aprovacao de conta a pagar
export interface Aprovacao extends BaseEntity {
  conta_pagar_id: string
  aprovador_id: string
  nivel: NivelAprovacao
  acao: AcaoAprovacao
  justificativa?: string
  aprovador?: { nome: string } | null
}

// Faixa de preco por subgrupo (para alertas)
export interface SubgrupoFaixaPreco {
  id: string
  subgrupo_id: string
  valor_minimo: number // centavos
  valor_maximo: number // centavos
  descricao?: string
}

// Plano de contas administrativo
export interface PlanoContasAdmin {
  id: string
  codigo: string
  nome: string
  tipo: 'despesa' | 'receita'
  grupo?: string
  ativo: boolean
  ordem: number
}

// Conta Bancaria (domicilio bancario da empresa)
export interface ContaBancaria extends BaseEntity {
  nome: string
  banco_codigo: string
  banco_nome: string
  agencia: string
  conta: string
  tipo_conta: 'corrente' | 'poupanca'
  pix?: string
  tipo_pix?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'
  empresa_id?: string
  saldo_inicial?: number
  data_saldo_inicial?: string
  ativa: boolean
  // joins
  empresas?: { razao_social: string; cnpj: string } | null
}

// Transferência Bancária
export interface TransferenciaBancaria extends BaseEntity {
  conta_origem_id: string
  conta_destino_id: string
  valor: number
  data_transferencia: string
  descricao?: string
  status: 'pendente' | 'realizada' | 'cancelada'
  empresa_id?: string
  created_by?: string
  // JOINs
  conta_origem?: { nome: string; banco_nome: string }
  conta_destino?: { nome: string; banco_nome: string }
  empresas?: { razao_social: string; cnpj: string } | null
}

// Conta a Receber
export interface ContaReceber extends BaseEntity {
  cliente_id: string
  projeto_id?: string
  bu_id: string
  tipo_receita: string
  descricao: string
  valor: number // em centavos
  valor_recebido: number // em centavos
  data_prevista: string
  nf_emitida: boolean
  numero_nf?: string
  parcela_numero?: number
  parcela_total?: number
  forma_recebimento?: FormaRecebimento
  data_recebimento?: string
  observacao?: string
  empresa_id?: string
  // Retenções tributárias (pelo cliente)
  iss_retido?: boolean
  iss_valor?: number
  irrf_retido?: boolean
  irrf_valor?: number
  pis_retido?: boolean
  pis_valor?: number
  cofins_retido?: boolean
  cofins_valor?: number
  csll_retido?: boolean
  csll_valor?: number
  valor_retencoes?: number
  valor_liquido?: number
  status: StatusContaReceber
  created_by?: string
  // joins opcionais
  clientes?: { razao_social: string } | null
  projetos?: { nome: string } | null
  business_units?: { nome: string } | null
  empresas?: { razao_social: string; cnpj: string } | null
}

// Status de remessa CNAB
export type StatusRemessa = 'gerada' | 'enviada' | 'processada'

// Remessa CNAB
export interface Remessa extends BaseEntity {
  banco: BancoSuportado
  arquivo_url?: string
  total_registros: number
  valor_total: number // centavos
  status: StatusRemessa
  gerado_por: string
  users?: { nome: string } | null
  remessa_itens?: RemessaItem[]
}

// Item de remessa CNAB
export interface RemessaItem {
  id: string
  remessa_id: string
  conta_pagar_id: string
  nosso_numero: string
  status: string
  contas_pagar?: ContaPagar | null
}

// Retorno CNAB
export interface Retorno extends BaseEntity {
  banco: BancoSuportado
  arquivo_url?: string
  processado_em?: string
  processado_por?: string
  users?: { nome: string } | null
  retorno_itens?: RetornoItem[]
}

// Item de retorno CNAB
export interface RetornoItem {
  id: string
  retorno_id: string
  nosso_numero?: string
  valor?: number // centavos
  data_pagamento?: string
  status_banco?: string
  conta_pagar_id?: string
  conciliado: boolean
  contas_pagar?: ContaPagar | null
}

// Status de conciliacao
export type StatusConciliacao = 'pendente' | 'conciliado' | 'ignorado'

// Tipo de lancamento de extrato
export type TipoLancamento = 'credito' | 'debito'

// Extrato bancario importado
export interface ExtratoBancario {
  id: string
  conta_bancaria_id: string
  periodo_inicio: string
  periodo_fim: string
  saldo_inicial: number // centavos
  saldo_final: number // centavos
  arquivo_nome?: string
  total_lancamentos: number
  importado_por?: string
  created_at: string
  // joins
  contas_bancarias?: { nome: string; banco_nome: string } | null
  users?: { nome: string } | null
}

// Lancamento individual de extrato
export interface ExtratoLancamento {
  id: string
  extrato_id: string
  data: string
  descricao: string
  valor: number // centavos
  tipo: TipoLancamento
  identificador?: string
  status: StatusConciliacao
  conta_pagar_id?: string
  conta_receber_id?: string
  conciliado_por?: string
  conciliado_em?: string
  observacao?: string
  created_at: string
  // joins
  contas_pagar?: { descricao: string; valor: number; fornecedores?: { razao_social: string } | null } | null
  contas_receber?: { descricao: string; valor: number; clientes?: { razao_social: string } | null } | null
}

// Recebimento (pagamento parcial/total recebido)
export interface Recebimento {
  id: string
  conta_receber_id: string
  valor: number // em centavos
  data_recebimento: string
  forma: FormaRecebimento
  comprovante_url?: string
  observacao?: string
  conta_bancaria_id?: string
  created_by?: string
  created_at: string
  // joins opcionais
  users?: { nome: string } | null
  contas_bancarias?: { nome: string; banco_nome: string } | null
}

// ============================================================
// Lei de Incentivo a Cultura
// ============================================================

// Status de projeto de lei
export type StatusProjetoLei = 'inscrito' | 'aprovado' | 'prestacao_contas' | 'finalizado'

// Modalidade de lei de incentivo
export type ModalidadeLei = 'IR' | 'ICMS'

// Proponente
export interface Proponente extends BaseEntity {
  nome: string
  cnpj?: string
  contato: {
    telefone?: string
    email?: string
    responsavel?: string
  }
  ativo: boolean
}

// Projeto de Lei
export interface ProjetoLei extends BaseEntity {
  proponente_id: string
  projeto_id: string
  bu_id: string
  numero_ca?: string
  nome: string
  modalidade: ModalidadeLei
  status: StatusProjetoLei
  valor_inscrito: number // centavos
  valor_captado: number  // centavos
  arquivo_planilha_url?: string
  arquivo_pdf_url?: string
  arquivo_prestacao_url?: string
  // joins
  proponentes?: { nome: string } | null
  projetos?: { nome: string } | null
  business_units?: { nome: string } | null
}

// Patrocinador (sponsor)
export interface Patrocinador extends BaseEntity {
  cnpj?: string
  razao_social: string
  contato: {
    telefone?: string
    email?: string
    responsavel?: string
  }
  cliente_id?: string
  ativo: boolean
  // joins
  clientes?: { razao_social: string } | null
}

// Alocacao de Incentivo (patrocinador → projeto de lei)
export interface AlocacaoIncentivo extends BaseEntity {
  patrocinador_id: string
  projeto_lei_id: string
  valor: number // centavos
  observacao?: string
  // joins
  patrocinadores?: { razao_social: string } | null
  projetos_lei?: { nome: string; valor_inscrito: number } | null
}

// ============================================================
// Fiscal / NF-e
// ============================================================

export type StatusNFRecebida = 'pendente' | 'validada' | 'rejeitada' | 'programada'

// Tipo de NF recebida (classificação fiscal)
export type TipoNFRecebida = 'servico' | 'produto' | 'misto'
export type StatusNFEmitida = 'emitida' | 'cancelada'
export type TipoNFEmitida = 'NFS-e' | 'NF-e'

// NF Recebida (de fornecedores para a naSala)
export interface NotaFiscalRecebida {
  id: string
  chave_acesso?: string
  numero_nf?: string
  serie?: string
  emitente_cnpj?: string
  emitente_razao?: string
  destinatario_cnpj?: string
  valor: number // centavos
  data_emissao?: string
  competencia?: string // YYYY-MM
  xml_url?: string
  pdf_url?: string
  status: StatusNFRecebida
  conta_pagar_id?: string
  bu_id?: string
  projeto_id?: string
  created_at: string
  updated_at?: string
  // Campos de impostos (ISS/ICMS/PIS/COFINS)
  tipo_nf?: TipoNFRecebida
  municipio_emitente?: string
  uf_emitente?: string
  iss_aliquota?: number
  iss_valor?: number // centavos
  iss_retido?: boolean
  icms_valor?: number // centavos
  pis_valor?: number // centavos
  cofins_valor?: number // centavos
  irrf_valor?: number // centavos
  csll_valor?: number // centavos
  valor_liquido?: number // centavos (valor - retenções)
  descricao_servico?: string
  fornecedor_id?: string
  itens_json?: unknown
  cfop?: string
  etiqueta?: string
  empresa_id?: string
  // joins
  contas_pagar?: { descricao: string; fornecedores?: { razao_social: string } | null } | null
  business_units?: { nome: string } | null
  projetos?: { nome: string } | null
  fornecedores?: { razao_social: string; cnpj?: string } | null
  empresas?: { razao_social: string; cnpj: string } | null
}

// NF Emitida (pela naSala para clientes)
export interface NotaFiscalEmitida extends BaseEntity {
  numero_nf: string
  serie: string
  tipo: TipoNFEmitida
  valor: number // centavos
  data_emissao: string
  competencia: string // YYYY-MM
  cliente_id?: string
  projeto_id?: string
  bu_id: string
  conta_receber_id?: string
  empresa_id?: string
  status: StatusNFEmitida
  pdf_url?: string
  xml_url?: string
  observacao?: string
  // Campos fiscais
  iss_aliquota?: number
  iss_valor?: number
  pis_valor?: number
  cofins_valor?: number
  irrf_valor?: number
  csll_valor?: number
  valor_liquido?: number
  created_by?: string
  // joins
  clientes?: { razao_social: string } | null
  projetos?: { nome: string } | null
  business_units?: { nome: string } | null
  contas_receber?: { descricao: string; valor: number } | null
  empresas?: { razao_social: string; cnpj: string } | null
}

// Solicitações de NF
export type StatusSolicitacaoNF = 'pendente' | 'em_andamento' | 'emitida' | 'rejeitada' | 'cancelada'

export interface SolicitacaoNFParcela {
  id: string
  solicitacao_nf_id: string
  numero: number
  valor: number
  data_vencimento: string
  observacao?: string
  conta_receber_id?: string
  created_at: string
}

export interface SolicitacaoNF extends BaseEntity {
  cliente_id?: string
  projeto_id?: string
  bu_id: string
  empresa_id?: string
  descricao: string
  valor_total: number
  status: StatusSolicitacaoNF
  motivo_rejeicao?: string
  observacao?: string
  created_by?: string
  processado_por?: string
  processado_em?: string
  // joins
  clientes?: { razao_social: string } | null
  projetos?: { nome: string } | null
  business_units?: { nome: string } | null
  empresas?: { razao_social: string; cnpj: string } | null
  users?: { nome: string } | null
  parcelas?: SolicitacaoNFParcela[]
}

// Audit Log
export type AuditAcao = 'INSERT' | 'UPDATE' | 'DELETE'

export interface AuditLog {
  id: string
  tabela: string
  registro_id: string
  acao: AuditAcao
  dados_anteriores: Record<string, unknown> | null
  dados_novos: Record<string, unknown> | null
  user_id?: string
  created_at: string
  users?: { nome: string; email: string } | null
}

// ============================================================
// Patrocínios Anuais
// ============================================================

export type TipoPatrocinio = 'Verba Direta' | 'Lei ICMS' | 'Lei IR'
export type StatusPatrocinioAnual = 'ativo' | 'encerrado' | 'cancelado'

export interface PatrocinioAnual extends BaseEntity {
  empresa: string
  tipo_patrocinio: TipoPatrocinio
  valor_total: number       // centavos
  valor_recebido: number    // centavos (auto)
  valor_apropriado: number  // centavos (auto)
  data_inicio: string
  data_fim: string
  observacao?: string
  status: StatusPatrocinioAnual
  created_by?: string
}

export interface PatrocinioParcela {
  id: string
  patrocinio_id: string
  parcela_numero: number
  valor: number             // centavos
  data_prevista: string
  conta_receber_id?: string
  created_at: string
  // join
  contas_receber?: { status: string; valor_recebido: number } | null
}

export interface PatrocinioApropriacao {
  id: string
  patrocinio_id: string
  projeto_id: string
  valor: number             // centavos
  data_apropriacao: string
  observacao?: string
  created_by?: string
  created_at: string
  // joins
  projetos?: { nome: string } | null
}

// Share tokens para orçamento público
export interface ProjetoShareToken {
  id: string
  projeto_id: string
  token: string
  criado_por?: string
  ativo: boolean
  expira_em?: string | null
  created_at: string
}

// ============================================================
// Despesas Administrativas
// ============================================================

// Despesa recorrente (template)
export interface DespesaRecorrente extends BaseEntity {
  nome: string
  tipo: TipoDespesaRecorrente
  plano_contas_admin_id: string
  bu_id: string
  fornecedor_id?: string
  empresa_id?: string
  valor_base: number // centavos
  dia_vencimento?: number
  forma_pagamento: FormaPagamento
  frequencia: FrequenciaRecorrente
  ativa: boolean
  observacoes?: string
  created_by: string
  // joins
  plano_contas_admin?: { codigo: string; nome: string } | null
  business_units?: { nome: string } | null
  fornecedores?: { razao_social: string } | null
  empresas?: { razao_social: string } | null
}

// Geração mensal de lançamentos
export interface GeracaoMensal {
  id: string
  competencia: string // YYYY-MM
  gerado_por: string
  total_lancamentos: number
  valor_total: number // centavos
  created_at: string
  // joins
  users?: { nome: string } | null
}

// Item de geração mensal
export interface GeracaoMensalItem {
  id: string
  geracao_id: string
  despesa_recorrente_id: string
  conta_pagar_id: string
  valor_original: number // centavos
  valor_ajustado: number // centavos
  // joins
  despesas_recorrentes?: { nome: string } | null
  contas_pagar?: { numero_programacao: string; status: string } | null
}

// ============================================================
// Funcionários + Folha de Pagamento
// ============================================================

// Funcionário
export interface Funcionario extends BaseEntity {
  nome: string
  cpf?: string
  cargo?: string
  departamento?: string
  area?: string
  nivel?: string
  bu_id: string
  salario_bruto: number // centavos
  data_admissao: string
  data_demissao?: string
  tipo_contrato: TipoContrato
  regime_tributario?: 'simples' | 'presumido' | 'real'
  tem_decimo_terceiro: boolean
  vale_transporte: number // centavos
  vale_refeicao: number // centavos
  vale_alimentacao: number // centavos
  plano_saude: number // centavos
  plano_odontologico: number // centavos
  seguro_vida: number // centavos
  auxilio_home_office: number // centavos
  gympass: number // centavos
  outros_beneficios: number // centavos
  rat_percentual: number // ex: 2.0
  dados_bancarios: {
    banco?: string
    agencia?: string
    conta?: string
    tipo_conta?: 'corrente' | 'poupanca'
    pix?: string
    tipo_pix?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'
  }
  rateio_bus?: Record<string, number> // { bu_id: percentual }
  historico?: FuncionarioHistorico[]
  ativo: boolean
  observacoes?: string
  created_by: string
  // joins
  business_units?: { nome: string } | null
}

export interface FuncionarioHistorico {
  tipo: 'admissao' | 'reajuste_salario' | 'mudanca_cargo' | 'desligamento'
  data: string
  de?: string | number
  para?: string | number
  observacao?: string
}

// Férias de funcionário
export interface FuncionarioFerias {
  id: string
  funcionario_id: string
  data_inicio: string
  data_fim: string
  dias: number
  abono_pecuniario: boolean
  valor_ferias: number // centavos
  valor_terco: number // centavos
  valor_abono: number // centavos
  valor_total: number // centavos
  conta_pagar_id?: string
  status: 'agendada' | 'em_gozo' | 'concluida'
  created_by?: string
  created_at: string
  // joins
  funcionarios?: { nome: string; cargo?: string } | null
}

// Rescisão de funcionário
export type TipoRescisao = 'sem_justa_causa' | 'pedido_demissao' | 'justa_causa' | 'acordo'

export interface FuncionarioRescisao {
  id: string
  funcionario_id: string
  data_rescisao: string
  tipo: TipoRescisao
  saldo_salario: number
  ferias_proporcionais: number
  ferias_vencidas: number
  terco_ferias: number
  decimo_terceiro_proporcional: number
  aviso_previo: number
  multa_fgts: number
  valor_total: number
  observacao?: string
  created_by?: string
  created_at: string
  // joins
  funcionarios?: { nome: string } | null
}

// Folha de pagamento (header mensal)
export interface FolhaPagamento extends BaseEntity {
  competencia: string // YYYY-MM
  bu_id: string
  status: StatusFolha
  total_bruto: number // centavos
  total_liquido: number // centavos
  total_encargos: number // centavos
  total_beneficios: number // centavos
  observacoes?: string
  created_by: string
  aprovado_por?: string
  aprovado_em?: string
  // joins
  business_units?: { nome: string } | null
  users?: { nome: string } | null
  itens?: FolhaItem[]
}

// Item de folha (por funcionário)
export interface FolhaItem extends BaseEntity {
  folha_id: string
  funcionario_id: string
  salario_bruto: number // centavos
  inss_desconto: number
  irrf_desconto: number
  vt_desconto: number
  outros_descontos: number
  outros_descontos_desc?: string
  salario_liquido: number // centavos (calculado: bruto - descontos)
  fgts_empresa: number
  inss_patronal: number
  vale_refeicao: number
  vale_transporte: number
  plano_saude: number
  outros_beneficios: number
  outros_beneficios_desc?: string
  // joins
  funcionarios?: { nome: string; cpf?: string; cargo?: string } | null
}

// ============================================================
// Sympla + CRM Público
// ============================================================

export type SexoPublico = 'M' | 'F' | 'NI'
export type StatusImportacao = 'em_andamento' | 'concluido' | 'erro'

export interface SymplaConfig extends BaseEntity {
  bu_id: string
  s_token: string
  label?: string
  last_sync_at?: string
  ativo: boolean
  created_by?: string
  // joins
  business_units?: { nome: string } | null
}

export interface SymplaEvento extends BaseEntity {
  sympla_event_id: string
  bu_id: string
  config_id: string
  nome: string
  start_date?: string
  end_date?: string
  location?: string
  url?: string
  image?: string
  status?: string
  total_participantes: number
  // joins
  business_units?: { nome: string } | null
}

export interface SymplaImportacao {
  id: string
  sympla_evento_id: string
  started_at: string
  finished_at?: string
  total_participantes: number
  total_novos: number
  total_atualizados: number
  status: StatusImportacao
  erro_mensagem?: string
  importado_por?: string
  created_at: string
  // joins
  sympla_eventos?: { nome: string } | null
}

export interface Publico extends BaseEntity {
  cpf: string
  nome: string
  email?: string
  telefone?: string
  data_nascimento?: string
  sexo?: SexoPublico
  cidade?: string
  estado?: string
  total_ingressos: number
  total_gasto: number // centavos
  primeiro_evento_data?: string
  ultimo_evento_data?: string
  tags: string[]
}

export interface PublicoIngresso {
  id: string
  publico_id: string
  sympla_evento_id: string
  sympla_participant_id: number
  ticket_name?: string
  ticket_price: number // centavos
  order_status?: string
  order_date?: string
  checkin: boolean
  checkin_date?: string
  created_at: string
  // joins
  sympla_eventos?: { nome: string; start_date?: string } | null
}

// ==================== Operacoes / Fluxos ====================

export type StatusOperacao =
  | 'validacao'
  | 'proximo_evento'
  | 'entregue'
  | 'standby'
  | 'cancelado'

export type QuadroOperacao = 'fluxo_nsco' | 'fluxo_ns_eventos' | 'fluxo_cidade'

export interface EquipeOperacao {
  planejamento?: string[]
  criacao?: string[]
  arquitetura?: string[]
  producao?: string[]
  atendimento?: string[]
  squad?: string[]
}

// ==================== Projeto Membros ====================

export type RoleMembro = 'responsavel_geral' | 'planejamento' | 'criacao' | 'arquitetura' | 'producao' | 'squad'

export const ROLE_MEMBRO_LABELS: Record<RoleMembro, string> = {
  responsavel_geral: 'Responsável Geral',
  planejamento: 'Planejamento',
  criacao: 'Criação',
  arquitetura: 'Arquitetura',
  producao: 'Produção',
  squad: 'Squad',
}

export interface ProjetoMembro {
  id: string
  projeto_id: string
  user_id: string
  role: RoleMembro
  created_at: string
  // joins
  users?: { nome: string; avatar_url?: string } | null
}

export type StatusTarefaOperacao =
  | 'a_fazer'
  | 'em_andamento'
  | 'feito'
  | 'aguardando_cliente'
  | 'aguardando_internamente'
  | 'aguardando_fornecedor'
  | 'cancelado'

export interface Operacao {
  id: string
  nome: string
  cliente_id?: string
  bu_id?: string
  responsavel_id?: string
  projeto_id?: string
  escritorio?: string
  cliente_nome?: string
  projeto_nome?: string
  descricao_extra?: string
  status: StatusOperacao
  grupo?: string
  data_deadline?: string
  data_evento?: string
  observacao?: string
  ordem: number
  quadro: QuadroOperacao
  equipe?: EquipeOperacao
  link_drive?: string
  briefing?: string
  briefing_arquivos?: Array<{ nome: string; url: string }>
  id_evento?: string
  data_apresentacao?: string
  created_by?: string
  created_at: string
  updated_at?: string
  // joins
  clientes?: { razao_social: string; nome_fantasia?: string } | null
  business_units?: { nome: string } | null
  responsavel?: { raw_user_meta_data: { nome?: string } } | null
  operacao_tarefas?: OperacaoTarefa[]
  tarefas_count?: number
  tarefas_feitas?: number
}

export interface OperacaoComentario {
  id: string
  operacao_id: string
  autor_id: string
  mensagem?: string | null
  arquivo_url?: string | null
  arquivo_nome?: string | null
  arquivo_tipo?: 'image' | 'pdf' | null
  mencionados?: string[] | null
  created_at: string
  updated_at?: string
  // joins
  autor?: { nome: string; avatar_url?: string | null } | null
}

export interface Notificacao {
  id: string
  usuario_id: string
  tipo: 'mencao_chat'
  titulo: string
  descricao?: string | null
  referencia_id?: string | null
  operacao_id?: string | null
  lido: boolean
  created_at: string
  // joins
  operacao?: { nome: string } | null
}

// ---------- Formularios ----------

export type StatusFormulario = 'rascunho' | 'ativo' | 'encerrado'

export type TipoCampoFormulario =
  | 'texto_curto'
  | 'texto_longo'
  | 'multipla_escolha'
  | 'checkbox'
  | 'nota'
  | 'sim_nao'
  | 'data'
  | 'email'
  | 'telefone'

export interface Formulario {
  id: string
  titulo: string
  descricao?: string | null
  slug: string
  status: StatusFormulario
  created_by: string
  business_unit_id?: string | null
  created_at: string
  updated_at?: string
  // joins
  autor?: { nome: string } | null
  _count_respostas?: number
}

export interface FormularioCampo {
  id: string
  formulario_id: string
  tipo: TipoCampoFormulario
  rotulo: string
  descricao?: string | null
  obrigatorio: boolean
  opcoes?: string[]
  nota_min?: number
  nota_max?: number
  ordem: number
  created_at: string
}

export interface FormularioResposta {
  id: string
  formulario_id: string
  respondente_nome?: string | null
  respondente_email?: string | null
  ip_address?: string | null
  created_at: string
  // joins
  valores?: FormularioRespostaValor[]
}

export interface FormularioRespostaValor {
  id: string
  resposta_id: string
  campo_id: string
  valor?: string | null
  created_at: string
  // joins
  campo?: FormularioCampo | null
}

// ---------- Estoque ----------

export type UnidadeMedida = 'un' | 'cx' | 'pc' | 'kg' | 'g' | 'lt' | 'ml' | 'mt' | 'mt2' | 'par' | 'kit' | 'rl' | 'fl' | 'pct'

export type TipoMovimentacaoEstoque = 'entrada' | 'saida' | 'ajuste'

export interface ProdutoCategoria {
  id: string
  nome: string
  created_at: string
}

export interface Produto {
  id: string
  nome: string
  descricao?: string | null
  codigo?: string | null
  categoria_id?: string | null
  unidade: UnidadeMedida
  estoque_minimo: number
  ativo: boolean
  created_by?: string | null
  created_at: string
  updated_at?: string
  // joins
  produto_categorias?: { nome: string } | null
}

export interface EstoqueMovimentacao {
  id: string
  produto_id: string
  tipo: TipoMovimentacaoEstoque
  quantidade: number
  custo_unitario: number
  custo_total: number
  nota_fiscal?: string | null
  fornecedor_id?: string | null
  projeto_id?: string | null
  observacao?: string | null
  created_by?: string | null
  created_at: string
  // joins
  produtos?: { nome: string; codigo?: string; unidade: string } | null
  fornecedores?: { razao_social: string } | null
  projetos?: { nome: string } | null
  autor?: { nome: string } | null
}

export interface EstoqueSaldo {
  produto_id: string
  produto_nome: string
  produto_codigo?: string | null
  unidade: UnidadeMedida
  categoria_nome?: string | null
  saldo_quantidade: number
  custo_medio: number
  total_entradas_valor: number
  total_saidas_valor: number
  estoque_minimo: number
  abaixo_minimo: boolean
}

export interface CMVProjeto {
  projeto_id: string
  projeto_nome: string
  cmv_total: number
  qtd_produtos: number
  qtd_movimentacoes: number
  primeira_saida?: string
  ultima_saida?: string
}

export interface OperacaoTarefa {
  id: string
  operacao_id: string
  nome: string
  responsavel_id?: string
  status: StatusTarefaOperacao
  data_prazo?: string
  observacao?: string
  grupo?: string
  ordem: number
  created_by?: string
  created_at: string
  updated_at?: string
  // joins
  responsavel?: { raw_user_meta_data: { nome?: string } } | null
}

// ---------- Contratos ----------

// Tipo de contrato (documento) — diferente de TipoContrato de funcionário
export type TipoContratoDoc = 'fornecedor' | 'cliente' | 'prestacao_servico' | 'outro'

// Status de contrato
export type StatusContratoDoc = 'rascunho' | 'enviado' | 'assinado' | 'cancelado'

// Tipo de signatário
export type TipoSignatario = 'contratante' | 'contratada' | 'testemunha'

// Status de assinatura
export type StatusAssinatura = 'pendente' | 'assinado' | 'recusado'

// Campo variável de template
export interface CampoVariavel {
  nome: string
  label: string
  tipo: 'text' | 'date' | 'number' | 'cpf_cnpj' | 'currency' | 'textarea'
  obrigatorio: boolean
}

// Modelo de contrato (template)
export interface ContratoModelo extends BaseEntity {
  nome: string
  descricao?: string
  tipo: TipoContratoDoc
  conteudo_html?: string
  arquivo_docx_url?: string
  campos_variaveis: CampoVariavel[]
  bu_id?: string
  ativo: boolean
  created_by?: string
  // joins
  business_unit?: { nome: string } | null
}

// Contrato (gerado a partir de modelo)
export interface Contrato extends BaseEntity {
  numero: string
  modelo_id?: string
  bu_id: string
  projeto_id?: string
  cliente_id?: string
  fornecedor_id?: string
  assunto: string
  dados_preenchidos: Record<string, string>
  conteudo_final_html?: string
  arquivo_pdf_url?: string
  valor_centavos: number
  data_inicio?: string
  data_fim?: string
  status: StatusContratoDoc
  observacoes?: string
  created_by?: string
  // joins
  business_unit?: { nome: string } | null
  projeto?: { nome: string } | null
  cliente?: { razao_social: string; nome_fantasia?: string } | null
  fornecedor?: { razao_social: string; nome_fantasia?: string } | null
  modelo?: { nome: string } | null
  assinaturas?: ContratoAssinatura[]
}

// ============================================================
// Módulo Alunos
// ============================================================

export type TipoEscola = 'escola' | 'faculdade' | 'universidade' | 'outro'
export type StatusTurma = 'ativa' | 'concluida' | 'cancelada'
export type StatusAluno = 'ativo' | 'inativo' | 'cancelado' | 'formado'
export type StatusParcela = 'pendente' | 'pago' | 'vencido' | 'cancelado'
export type TipoParcela = 'mensalidade' | 'entrada' | 'acessoria'

export interface Escola {
  id: string
  nome: string
  tipo: TipoEscola
  cidade?: string
  estado?: string
  telefone?: string
  email?: string
  ativo: boolean
  observacoes?: string
  created_at: string
  updated_at: string
  // agregados
  turmas_count?: number
}

export interface Turma {
  id: string
  escola_id: string
  nome: string
  curso?: string
  ano_formatura?: number
  data_cerimonia?: string
  local_cerimonia?: string
  status: StatusTurma
  observacoes?: string
  created_at: string
  updated_at: string
  // joins
  escola?: Pick<Escola, 'id' | 'nome' | 'tipo'>
  // agregados
  alunos_count?: number
  inadimplentes_count?: number
}

export interface Aluno {
  id: string
  turma_id: string
  nome: string
  cpf?: string
  rg?: string
  email?: string
  telefone?: string
  data_nascimento?: string
  endereco?: string
  cidade?: string
  estado?: string
  cep?: string
  responsavel_nome?: string
  responsavel_cpf?: string
  responsavel_email?: string
  responsavel_telefone?: string
  valor_pacote: number
  desconto: number
  valor_final: number
  status: StatusAluno
  observacoes?: string
  asaas_customer_id?: string
  created_at: string
  updated_at: string
  // joins
  turma?: Pick<Turma, 'id' | 'nome' | 'curso'> & { escola?: Pick<Escola, 'id' | 'nome'> }
  // agregados
  parcelas?: AlunoParcela[]
  total_pago?: number
  total_pendente?: number
  total_vencido?: number
}

export interface AlunoParcela {
  id: string
  aluno_id: string
  numero: number
  descricao?: string
  tipo: TipoParcela
  valor: number
  data_vencimento: string
  status: StatusParcela
  data_pagamento?: string
  valor_pago?: number
  asaas_charge_id?: string
  asaas_boleto_url?: string
  asaas_boleto_barcode?: string
  asaas_pix_qrcode?: string
  asaas_pix_payload?: string
  asaas_status?: string
  created_at: string
  updated_at: string
}

// Assinatura de contrato
export interface ContratoAssinatura extends BaseEntity {
  contrato_id: string
  nome_signatario: string
  email_signatario?: string
  cpf_signatario?: string
  tipo: TipoSignatario
  token: string
  assinatura_img_url?: string
  ip_address?: string
  user_agent?: string
  assinado_em?: string
  status: StatusAssinatura
}
