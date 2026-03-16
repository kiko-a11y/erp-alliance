import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  BancoSuportado,
  ContaPagar,
  Remessa,
  RemessaItem,
  Retorno,
  StatusRemessa,
} from '@/types'
import {
  gerarRemessa,
  nomeArquivoRemessa,
  downloadCnabFile,
} from '@/lib/cnab'
import type { EmpresaCnab, PagamentoInput } from '@/lib/cnab'
import { parseRetorno, readRetornoFile } from '@/lib/cnab'
import { onlyDigits } from '@/lib/cnab/utils'
import { gerarComprovantePDF } from '@/lib/gerarComprovantePDF'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder until generated via Supabase CLI
const db = supabase as any

// ---------- Constants ----------

export const STATUS_REMESSA_LABELS: Record<StatusRemessa, string> = {
  gerada: 'Gerada',
  enviada: 'Enviada',
  processada: 'Processada',
}

export const STATUS_REMESSA_COLORS: Record<StatusRemessa, string> = {
  gerada: 'bg-yellow-100 text-yellow-800',
  enviada: 'bg-blue-100 text-blue-800',
  processada: 'bg-green-100 text-green-800',
}

export const BANCO_LABELS: Record<BancoSuportado, string> = {
  santander: 'Santander',
  bradesco: 'Bradesco',
  caixa: 'Caixa Economica',
}

// Mapa de codigo FEBRABAN para BancoSuportado
const CODIGO_TO_BANCO: Record<string, BancoSuportado> = {
  '033': 'santander',
  '237': 'bradesco',
  '104': 'caixa',
}

// ---------- Types ----------

export interface RemessaFilters {
  banco?: BancoSuportado | 'todos'
  status?: StatusRemessa | 'todos'
  page: number
  pageSize: number
}

interface RemessaListResult {
  data: Remessa[]
  count: number
}

interface RetornoListResult {
  data: Retorno[]
  count: number
}

// ---------- API functions ----------

const REMESSA_SELECT = `
  *,
  users:users!remessas_gerado_por_fkey(nome)
`

const REMESSA_DETAIL_SELECT = `
  *,
  users:users!remessas_gerado_por_fkey(nome),
  remessa_itens(
    *,
    contas_pagar(
      *,
      fornecedores(razao_social, cnpj, cpf, dados_bancarios),
      projetos(nome),
      business_units(nome)
    )
  )
`

const RETORNO_SELECT = `
  *,
  users:users!retornos_processado_por_fkey(nome)
`

async function fetchRemessas(filters: RemessaFilters): Promise<RemessaListResult> {
  const { banco, status, page, pageSize } = filters

  let query = db
    .from('remessas')
    .select(REMESSA_SELECT, { count: 'exact' })

  if (banco && banco !== 'todos') {
    query = query.eq('banco', banco)
  }
  if (status && status !== 'todos') {
    query = query.eq('status', status)
  }

  query = query
    .order('created_at', { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)
  return { data: (data ?? []) as Remessa[], count: count ?? 0 }
}

async function fetchRemessa(id: string): Promise<Remessa> {
  const { data, error } = await db
    .from('remessas')
    .select(REMESSA_DETAIL_SELECT)
    .eq('id', id)
    .single()

  if (error) throw new Error(error.message)
  return data as Remessa
}

/** Busca contas a pagar aprovadas para gerar remessa (exclui fornecedor interno e naSala79) */
async function fetchContasAprovadas(): Promise<ContaPagar[]> {
  const query = db
    .from('contas_pagar')
    .select(`
      *,
      fornecedores(razao_social, cnpj, cpf, dados_bancarios, is_nasala79, is_interno),
      projetos(nome),
      business_units(nome)
    `)
    .eq('status', 'aprovado_diretoria')
    .order('data_pagamento_desejada', { ascending: true })

  const { data, error } = await query
  if (error) throw new Error(error.message)

  // Filtrar: excluir fornecedores internos e naSala79 (não geram pagamento real via banco)
  const contas = (data ?? []) as any[]
  return contas.filter((cp) =>
    !cp.fornecedores?.is_nasala79 && !cp.fornecedores?.is_interno
  ) as ContaPagar[]
}

/** Le o sequencial CNAB de um banco na tabela configuracoes */
async function fetchCnabSequence(banco: BancoSuportado): Promise<number> {
  const { data, error } = await db
    .from('configuracoes')
    .select('valor')
    .eq('chave', 'cnab_sequence')
    .single()

  if (error) throw new Error(error.message)
  const sequences = (data?.valor ?? {}) as Record<string, number>
  return sequences[banco] ?? 1
}

/** Incrementa o sequencial CNAB */
async function incrementCnabSequence(banco: BancoSuportado, novoValor: number): Promise<void> {
  // Ler valor atual
  const { data, error: readError } = await db
    .from('configuracoes')
    .select('valor')
    .eq('chave', 'cnab_sequence')
    .single()

  if (readError) throw new Error(readError.message)

  const sequences = (data?.valor ?? {}) as Record<string, number>
  sequences[banco] = novoValor

  const { error: updateError } = await db
    .from('configuracoes')
    .update({ valor: sequences })
    .eq('chave', 'cnab_sequence')

  if (updateError) throw new Error(updateError.message)
}

async function fetchRetornos(page: number, pageSize: number): Promise<RetornoListResult> {
  const { data, error, count } = await db
    .from('retornos')
    .select(RETORNO_SELECT, { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1)

  if (error) throw new Error(error.message)
  return { data: (data ?? []) as Retorno[], count: count ?? 0 }
}

// ---------- Hooks ----------

export function useRemessas(filters: RemessaFilters) {
  return useQuery({
    queryKey: ['remessas', filters],
    queryFn: () => fetchRemessas(filters),
  })
}

export function useRemessa(id: string | undefined) {
  return useQuery({
    queryKey: ['remessa', id],
    queryFn: () => fetchRemessa(id!),
    enabled: !!id,
  })
}

export function useContasAprovadas() {
  return useQuery({
    queryKey: ['contas-aprovadas-remessa'],
    queryFn: fetchContasAprovadas,
  })
}

export function useRetornos(page: number, pageSize: number) {
  return useQuery({
    queryKey: ['retornos', page, pageSize],
    queryFn: () => fetchRetornos(page, pageSize),
  })
}

// ---------- Mutations ----------

interface GerarRemessaInput {
  contaBancariaId: string
  contaBancaria: {
    banco_codigo: string
    banco_nome: string
    agencia: string
    conta: string
    tipo_conta: string
  }
  /** CNPJ da empresa (so digitos) */
  cnpjEmpresa: string
  nomeEmpresa: string
  convenio: string
  contasPagarIds: string[]
  contasPagar: ContaPagar[]
  userId: string
}

export function useGerarRemessa() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: GerarRemessaInput) => {
      const { contaBancaria, cnpjEmpresa, nomeEmpresa, convenio, contasPagar, userId } = input

      // Identificar o banco
      const banco = CODIGO_TO_BANCO[contaBancaria.banco_codigo]
      if (!banco) throw new Error(`Banco ${contaBancaria.banco_codigo} nao suportado para CNAB`)

      // Buscar sequencial
      const sequencial = await fetchCnabSequence(banco)

      // Separar agencia e digito da conta
      const contaStr = contaBancaria.conta.replace(/[^0-9]/g, '')
      const digitoConta = contaStr.slice(-1)
      const contaSemDigito = contaStr.slice(0, -1)

      // Montar dados da empresa
      const empresa: EmpresaCnab = {
        tipoInscricao: '2', // CNPJ
        inscricaoNumero: onlyDigits(cnpjEmpresa),
        convenio,
        agencia: onlyDigits(contaBancaria.agencia),
        conta: contaSemDigito,
        digitoConta,
        nomeEmpresa,
      }

      // Validar: bloquear fornecedores internos (nunca devem gerar pagamento bancário)
      const fornecedoresInternos = contasPagar.filter(
        (cp) => cp.fornecedores?.is_interno || cp.fornecedores?.is_nasala79
      )
      if (fornecedoresInternos.length > 0) {
        const nomes = fornecedoresInternos
          .map((cp) => cp.fornecedores?.razao_social)
          .join(', ')
        throw new Error(
          `Fornecedor(es) interno(s) não podem gerar pagamento CNAB: ${nomes}. Remova-os da seleção.`
        )
      }

      // Validar dados bancários dos fornecedores antes de gerar
      const semDadosBancarios = contasPagar.filter((cp) => {
        const dados = cp.fornecedores?.dados_bancarios
        return !dados?.banco || !dados?.agencia || !dados?.conta
      })
      if (semDadosBancarios.length > 0) {
        const nomes = semDadosBancarios
          .map((cp) => cp.fornecedores?.razao_social || 'Fornecedor sem nome')
          .join(', ')
        throw new Error(
          `Fornecedor(es) sem dados bancários completos (banco, agência e conta): ${nomes}. Atualize o cadastro antes de gerar a remessa.`
        )
      }

      // Montar pagamentos
      let nossoNumeroSeq = sequencial
      const pagamentos: PagamentoInput[] = contasPagar.map((cp) => {
        const fornDados = cp.fornecedores?.dados_bancarios
        const cnpjCpf = cp.fornecedores?.cnpj || cp.fornecedores?.cpf || ''
        const tipoFav = (cp.fornecedores?.cnpj ? '2' : '1') as '1' | '2'
        const bancoDestino = fornDados?.banco || '000'
        const agDestino = fornDados?.agencia || '0'
        const ctDestino = fornDados?.conta?.replace(/[^0-9]/g, '') || '0'
        const digitoCtDestino = ctDestino.slice(-1) || '0'
        const ctSemDigito = ctDestino.slice(0, -1) || '0'
        const nossoNumero = String(nossoNumeroSeq++).padStart(20, '0')

        return {
          contaPagarId: cp.id,
          tipoFavorecido: tipoFav,
          inscricaoFavorecido: onlyDigits(cnpjCpf),
          nomeFavorecido: cp.fornecedores?.razao_social || 'FAVORECIDO',
          bancoDestino: onlyDigits(bancoDestino).padStart(3, '0'),
          agenciaDestino: onlyDigits(agDestino),
          contaDestino: ctSemDigito,
          digitoContaDestino: digitoCtDestino,
          valor: cp.valor,
          dataPagamento: cp.data_pagamento_desejada,
          formaPagamento: cp.forma_pagamento,
          nossoNumero,
          numeroNF: cp.numero_nf,
        }
      })

      // Gerar arquivo CNAB
      const resultado = gerarRemessa(banco, empresa, pagamentos, sequencial)

      // Salvar arquivo no Supabase Storage
      const fileName = nomeArquivoRemessa(banco, sequencial)
      const { error: uploadError } = await supabase.storage
        .from('cnab-remessas')
        .upload(fileName, resultado.conteudo, {
          contentType: 'text/plain',
          upsert: false,
        })

      // Se o bucket nao existir, ignorar erro de storage (arquivo sera gerado localmente)
      const arquivoUrl = uploadError ? undefined : fileName

      // Inserir remessa no banco
      const { data: remessa, error: remessaError } = await db
        .from('remessas')
        .insert({
          banco,
          arquivo_url: arquivoUrl,
          total_registros: resultado.totalRegistros,
          valor_total: resultado.valorTotal,
          status: 'gerada' as const,
          gerado_por: userId,
        })
        .select()
        .single()

      if (remessaError) throw new Error(remessaError.message)

      // Inserir itens da remessa
      const itens = pagamentos.map((p) => ({
        remessa_id: remessa.id,
        conta_pagar_id: p.contaPagarId,
        nosso_numero: p.nossoNumero,
        status: 'pending',
      }))

      const { error: itensError } = await db.from('remessa_itens').insert(itens)
      if (itensError) throw new Error(itensError.message)

      // Atualizar status das contas_pagar para 'processado'
      const ids = contasPagar.map((cp) => cp.id)
      const { error: updateError } = await db
        .from('contas_pagar')
        .update({ status: 'processado' })
        .in('id', ids)

      if (updateError) throw new Error(updateError.message)

      // Incrementar sequencial
      await incrementCnabSequence(banco, nossoNumeroSeq)

      // Fazer download local do arquivo
      downloadCnabFile(resultado.conteudo, fileName)

      return remessa as Remessa
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['remessas'] })
      queryClient.invalidateQueries({ queryKey: ['contas-aprovadas-remessa'] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
    },
  })
}

export function useMarcarEnviada() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (remessaId: string) => {
      const { error } = await db
        .from('remessas')
        .update({ status: 'enviada' })
        .eq('id', remessaId)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['remessas'] })
    },
  })
}

interface ProcessarRetornoInput {
  file: File
  banco: BancoSuportado
  userId: string
}

export function useProcessarRetorno() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: ProcessarRetornoInput) => {
      const { file, banco, userId } = input

      // Ler arquivo
      const conteudo = await readRetornoFile(file)

      // Parsear
      const resultado = parseRetorno(banco, conteudo)

      if (resultado.itens.length === 0) {
        throw new Error('Nenhum pagamento encontrado no arquivo de retorno')
      }

      // Upload do arquivo de retorno para storage
      const retornoFileName = `RET_${banco}_${Date.now()}.ret`
      await supabase.storage
        .from('cnab-retornos')
        .upload(retornoFileName, conteudo, {
          contentType: 'text/plain',
          upsert: false,
        })
        .catch(() => {}) // Ignorar erro de storage

      // Inserir retorno
      const { data: retorno, error: retError } = await db
        .from('retornos')
        .insert({
          banco,
          arquivo_url: retornoFileName,
          processado_em: new Date().toISOString(),
          processado_por: userId,
        })
        .select()
        .single()

      if (retError) throw new Error(retError.message)

      // Buscar remessa_itens para match por nosso_numero
      const nossoNumeros = resultado.itens.map((i) => i.nossoNumero)
      const { data: remessaItens, error: matchError } = await db
        .from('remessa_itens')
        .select('id, nosso_numero, conta_pagar_id')
        .in('nosso_numero', nossoNumeros)

      if (matchError) throw new Error(matchError.message)

      // Criar mapa nosso_numero -> conta_pagar_id
      const nossoNumeroMap = new Map<string, string>()
      for (const ri of (remessaItens ?? []) as RemessaItem[]) {
        nossoNumeroMap.set(ri.nosso_numero, ri.conta_pagar_id)
      }

      // Inserir retorno_itens
      const retornoItens = resultado.itens.map((item) => ({
        retorno_id: retorno.id,
        nosso_numero: item.nossoNumero,
        valor: item.valor,
        data_pagamento: item.dataPagamento || null,
        status_banco: `${item.statusBanco} - ${item.statusDescricao}`,
        conta_pagar_id: nossoNumeroMap.get(item.nossoNumero) || null,
        conciliado: item.pago && nossoNumeroMap.has(item.nossoNumero),
      }))

      const { error: retItensError } = await db.from('retorno_itens').insert(retornoItens)
      if (retItensError) throw new Error(retItensError.message)

      // Atualizar contas_pagar para 'pago' onde o banco confirmou
      const contasParaPagar = resultado.itens
        .filter((item) => item.pago && nossoNumeroMap.has(item.nossoNumero))
        .map((item) => ({
          id: nossoNumeroMap.get(item.nossoNumero)!,
          valor: item.valor,
          dataPagamento: item.dataPagamento,
        }))

      for (const cp of contasParaPagar) {
        const { error: cpUpdateError } = await db
          .from('contas_pagar')
          .update({
            status: 'pago',
            valor_pago: cp.valor,
            data_pagamento_desejada: cp.dataPagamento || undefined,
          })
          .eq('id', cp.id)

        if (cpUpdateError) {
          console.error(`Erro ao atualizar conta ${cp.id}:`, cpUpdateError.message)
        }
      }

      // Gerar comprovantes automáticos (PDF) para contas confirmadas
      if (contasParaPagar.length > 0) {
        const contaIds = contasParaPagar.map((c) => c.id)
        const { data: contasDetalhes } = await db
          .from('contas_pagar')
          .select('id, descricao, valor_pago, data_pagamento_desejada, numero_programacao, numero_nf, fornecedores(razao_social, cnpj, cpf), projetos(nome), business_units(nome)')
          .in('id', contaIds)

        for (const conta of (contasDetalhes || []) as any[]) {
          try {
            const itemRetorno = resultado.itens.find(
              (i) => nossoNumeroMap.get(i.nossoNumero) === conta.id
            )

            const blob = gerarComprovantePDF({
              empresaNome: 'naSala Producoes',
              fornecedorNome: conta.fornecedores?.razao_social || 'Fornecedor',
              fornecedorDoc: conta.fornecedores?.cnpj || conta.fornecedores?.cpf,
              descricao: conta.descricao,
              valorPago: conta.valor_pago,
              dataPagamento: conta.data_pagamento_desejada,
              banco,
              nossoNumero: itemRetorno?.nossoNumero,
              numeroProgramacao: conta.numero_programacao,
              projetoNome: conta.projetos?.nome,
              buNome: conta.business_units?.nome,
              numeroNF: conta.numero_nf,
            })

            const pdfPath = `comprovantes-auto/${conta.id}/${Date.now()}.pdf`
            await supabase.storage
              .from('notas-fiscais')
              .upload(pdfPath, blob, { contentType: 'application/pdf', upsert: true })

            await db
              .from('contas_pagar')
              .update({ comprovante_auto_url: pdfPath })
              .eq('id', conta.id)
          } catch {
            // Não interromper o fluxo se falhar a geração de um comprovante
          }
        }
      }

      // Marcar remessas relacionadas como processadas
      const remessaIds = new Set<string>()
      for (const ri of (remessaItens ?? []) as Array<{ id: string; remessa_id?: string }>) {
        if ((ri as any).remessa_id) remessaIds.add((ri as any).remessa_id)
      }

      return {
        retorno,
        totalItens: resultado.itens.length,
        totalPagos: contasParaPagar.length,
        totalNaoEncontrados: resultado.itens.filter((i) => !nossoNumeroMap.has(i.nossoNumero)).length,
        erros: resultado.erros,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['retornos'] })
      queryClient.invalidateQueries({ queryKey: ['remessas'] })
      queryClient.invalidateQueries({ queryKey: ['contas-pagar'] })
      queryClient.invalidateQueries({ queryKey: ['nfs-recebidas'] })
    },
  })
}
