import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Loader2,
  Pencil,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Save,
  FolderOpen,
  DollarSign,
  Building2,
  CalendarDays,
  FileSpreadsheet,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Users2,
  BarChart3,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { supabase } from '@/lib/supabase'
import { formatBRL, parseBRL } from '@/lib/formatters'
import type {
  StatusProjeto,
  ProjetoGrupo,
  ProjetoReceita,
  ReceitaDetalhes,
  ReceitaDetalhesPublico,
  ReceitaDetalhesPatrocinio,
  ReceitaPatrocinadorItem,
  LoteItem,
} from '@/types'
import type { RealizadoMap } from './useProjetos'
import {
  RECEITAS_PUBLICO,
  RECEITAS_PATROCINIO,
  useProjeto,
  useProjetoDatas,
  useProjetoGrupos,
  useProjetoReceitas,
  useProjetoRealizados,
  useProjetoSocios,
  useUpdateProjetoStatus,
  useToggleFechamento,
  useCreateProjetoReceita,
  useUpdateProjetoReceita,
  useDeleteProjetoReceita,
  useDeleteProjeto,
} from './useProjetos'
import { useItensOrcamento, calcTotal, useOrcamentoPagos } from './useOrcamento'
import ProjetoMembrosCard from './components/ProjetoMembrosCard'
import ProjetoArquivosSection from './components/ProjetoArquivosSection'

// ---------- Status config ----------

const STATUS_LABELS: Record<StatusProjeto, string> = {
  em_orcamento: 'Em Orcamento',
  aprovado: 'Aprovado',
  em_execucao: 'Em Execucao',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
}

const STATUS_VARIANT: Record<
  StatusProjeto,
  'warning' | 'secondary' | 'default' | 'success' | 'destructive'
> = {
  em_orcamento: 'warning',
  aprovado: 'secondary',
  em_execucao: 'default',
  finalizado: 'success',
  cancelado: 'destructive',
}

// Transicoes validas de status
const STATUS_TRANSITIONS: Record<StatusProjeto, StatusProjeto[]> = {
  em_orcamento: ['aprovado', 'cancelado'],
  aprovado: ['em_execucao', 'cancelado'],
  em_execucao: ['finalizado', 'cancelado'],
  finalizado: [],
  cancelado: [],
}

// ---------- Helpers ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  return formatBRL(parseInt(digits, 10))
}

function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

function formatCompetencia(comp: string): string {
  if (!comp) return '-'
  const [y, m] = comp.split('-')
  const meses = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  return `${meses[parseInt(m)]}/${y}`
}

// ---------- Component ----------

export default function ProjetoDetail() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { id } = useParams<{ id: string }>()
  const isConvidado = user?.role === 'convidado'

  const { data: projeto, isLoading, error } = useProjeto(id)
  const { data: projetoDatas } = useProjetoDatas(id)
  const { data: grupos } = useProjetoGrupos(id)
  const { data: itensOrcamento } = useItensOrcamento(id)
  const { data: pagosMap } = useOrcamentoPagos(id, itensOrcamento)
  const { data: realizados } = useProjetoRealizados(id)
  const { data: receitas } = useProjetoReceitas(id)
  const { data: sociosData } = useProjetoSocios(id)
  const updateStatus = useUpdateProjetoStatus()
  const toggleFechamento = useToggleFechamento()

  // Dialog de receita
  const [receitaDialog, setReceitaDialog] = useState(false)
  const [editingReceita, setEditingReceita] = useState<ProjetoReceita | null>(null)
  const [receitaForm, setReceitaForm] = useState({
    tipo_receita: '',
    descricao: '',
    valor_previsto: '',
    valor_realizado: '',
  })
  // Detalhes: público (pessoas × TM)
  const [publicoPrev, setPublicoPrev] = useState({ pessoas: '', ticket_medio: '' })
  const [publicoReal, setPublicoReal] = useState({ pessoas: '', ticket_medio: '' })
  // Detalhes: lotes de ingressos
  const [usarLotes, setUsarLotes] = useState(false)
  const [lotesPrev, setLotesPrev] = useState<{ nome: string; quantidade: string; preco: string }[]>([])
  const [lotesReal, setLotesReal] = useState<{ nome: string; quantidade: string; preco: string }[]>([])
  // Detalhes: patrocínio (lista de empresas)
  const [patrocinadores, setPatrocinadores] = useState<{ nome: string; valor_previsto: string; valor_realizado: string }[]>([])
  // Detalhes: por data (para multi-data + receitas público)
  const [dadosPorData, setDadosPorData] = useState<{ data_id: string; data: string; pessoas_prev: string; tm_prev: string; pessoas_real: string; tm_real: string }[]>([])

  const createReceita = useCreateProjetoReceita()
  const updateReceita = useUpdateProjetoReceita()
  const deleteReceita = useDeleteProjetoReceita()
  const deleteProjeto = useDeleteProjeto()

  // Dialog de confirmacao para apagar projeto
  const [deleteDialog, setDeleteDialog] = useState(false)

  // Imposto real editável
  const [editingImpostoReal, setEditingImpostoReal] = useState(false)
  const [impostoRealInput, setImpostoRealInput] = useState('')

  const updateImpostoReal = useMutation({
    mutationFn: async (percentual: number) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: err } = await (supabase as any)
        .from('projetos')
        .update({ imposto_real_percentual: percentual })
        .eq('id', id)
      if (err) throw err
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projeto', id] })
      queryClient.invalidateQueries({ queryKey: ['projeto-dashboard', id] })
      setEditingImpostoReal(false)
    },
  })

  function handleSaveImpostoReal() {
    const val = parseFloat(impostoRealInput.replace(',', '.'))
    if (isNaN(val) || val < 0 || val > 100) return
    updateImpostoReal.mutate(val)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (error || !projeto) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/projetos')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-700">
          {error ? error.message : 'Projeto nao encontrado.'}
        </div>
      </div>
    )
  }

  // Captura para closures (TS nao faz narrowing em closures)
  const proj = projeto

  const podeFinalizar = proj.fechamento_operacional && proj.fechamento_financeiro
  const nextStatuses = STATUS_TRANSITIONS[proj.status].filter(
    (s) => s !== 'finalizado' || podeFinalizar
  )

  function handleStatusChange(newStatus: StatusProjeto) {
    updateStatus.mutate({ id: proj.id, status: newStatus })
  }

  function handleToggleFechamento(campo: 'fechamento_operacional' | 'fechamento_financeiro') {
    const valorAtual = campo === 'fechamento_operacional' ? proj.fechamento_operacional : proj.fechamento_financeiro
    toggleFechamento.mutate({ id: proj.id, campo, valor: !valorAtual })
  }

  function handleDeleteProjeto() {
    deleteProjeto.mutate(proj.id, {
      onSuccess: () => navigate('/projetos'),
    })
  }

  function openReceitaDialog(receita?: ProjetoReceita) {
    if (receita) {
      setEditingReceita(receita)
      setReceitaForm({
        tipo_receita: receita.tipo_receita,
        descricao: receita.descricao || '',
        valor_previsto: receita.valor_previsto ? formatBRL(receita.valor_previsto) : '',
        valor_realizado: receita.valor_realizado ? formatBRL(receita.valor_realizado) : '',
      })
      // Carregar detalhes existentes
      const det = receita.detalhes
      if (det?.tipo === 'publico') {
        setPublicoPrev({ pessoas: String(det.previsto.pessoas || ''), ticket_medio: det.previsto.ticket_medio ? formatBRL(det.previsto.ticket_medio) : '' })
        setPublicoReal({ pessoas: String(det.realizado.pessoas || ''), ticket_medio: det.realizado.ticket_medio ? formatBRL(det.realizado.ticket_medio) : '' })
        // Carregar lotes se existirem
        const hasLotes = (det.lotes_previsto && det.lotes_previsto.length > 0) || (det.lotes_realizado && det.lotes_realizado.length > 0)
        setUsarLotes(!!hasLotes)
        setLotesPrev(
          (det.lotes_previsto || []).map((l) => ({
            nome: l.nome,
            quantidade: String(l.quantidade),
            preco: l.preco ? formatBRL(l.preco) : '',
          }))
        )
        setLotesReal(
          (det.lotes_realizado || []).map((l) => ({
            nome: l.nome,
            quantidade: String(l.quantidade),
            preco: l.preco ? formatBRL(l.preco) : '',
          }))
        )
        setPatrocinadores([])
      } else if (det?.tipo === 'patrocinio') {
        setPatrocinadores(det.empresas.map((e) => ({
          nome: e.nome,
          valor_previsto: e.valor_previsto ? formatBRL(e.valor_previsto) : '',
          valor_realizado: e.valor_realizado ? formatBRL(e.valor_realizado) : '',
        })))
        setPublicoPrev({ pessoas: '', ticket_medio: '' })
        setPublicoReal({ pessoas: '', ticket_medio: '' })
      } else {
        setPublicoPrev({ pessoas: '', ticket_medio: '' })
        setPublicoReal({ pessoas: '', ticket_medio: '' })
        setUsarLotes(false)
        setLotesPrev([])
        setLotesReal([])
        setPatrocinadores([])
      }
    } else {
      setEditingReceita(null)
      setReceitaForm({ tipo_receita: '', descricao: '', valor_previsto: '', valor_realizado: '' })
      setPublicoPrev({ pessoas: '', ticket_medio: '' })
      setPublicoReal({ pessoas: '', ticket_medio: '' })
      setUsarLotes(false)
      setLotesPrev([])
      setLotesReal([])
      setPatrocinadores([])
      setDadosPorData([])
    }
    // Inicializar dadosPorData para projetos multi-data
    if (proj.multiplas_datas && projetoDatas && projetoDatas.length > 0) {
      const tipoRec = receita?.tipo_receita || ''
      if (RECEITAS_PUBLICO.has(tipoRec)) {
        const det = receita?.detalhes
        const porDataExistente = (det as any)?.por_data || []
        setDadosPorData(
          projetoDatas.map((pd) => {
            const existing = porDataExistente.find((e: any) => e.data_id === pd.id)
            return {
              data_id: pd.id,
              data: pd.data,
              pessoas_prev: existing ? String(existing.pessoas_prev || '') : '',
              tm_prev: existing?.tm_prev ? formatBRL(existing.tm_prev) : '',
              pessoas_real: existing ? String(existing.pessoas_real || '') : '',
              tm_real: existing?.tm_real ? formatBRL(existing.tm_real) : '',
            }
          })
        )
      }
    }
    setReceitaDialog(true)
  }

  async function handleReceitaSave() {
    const tipo = receitaForm.tipo_receita
    let valorPrevisto = 0
    let valorRealizado = 0
    let detalhes: ReceitaDetalhes | null = null

    if (RECEITAS_PUBLICO.has(tipo)) {
      // Modo por data (multi-data)
      if (proj.multiplas_datas && dadosPorData.length > 0) {
        const porDataProcessado = dadosPorData.map((dd) => ({
          data_id: dd.data_id,
          data: dd.data,
          pessoas_prev: parseInt(dd.pessoas_prev) || 0,
          tm_prev: parseBRL(dd.tm_prev),
          pessoas_real: parseInt(dd.pessoas_real) || 0,
          tm_real: parseBRL(dd.tm_real),
        }))
        valorPrevisto = porDataProcessado.reduce((s, d) => s + d.pessoas_prev * d.tm_prev, 0)
        valorRealizado = porDataProcessado.reduce((s, d) => s + d.pessoas_real * d.tm_real, 0)
        const pessoasPrevTotal = porDataProcessado.reduce((s, d) => s + d.pessoas_prev, 0)
        const pessoasRealTotal = porDataProcessado.reduce((s, d) => s + d.pessoas_real, 0)
        detalhes = {
          tipo: 'publico',
          previsto: { pessoas: pessoasPrevTotal, ticket_medio: pessoasPrevTotal > 0 ? Math.round(valorPrevisto / pessoasPrevTotal) : 0 },
          realizado: { pessoas: pessoasRealTotal, ticket_medio: pessoasRealTotal > 0 ? Math.round(valorRealizado / pessoasRealTotal) : 0 },
          por_data: porDataProcessado,
        } as any

        const payload = {
          tipo_receita: tipo,
          descricao: receitaForm.descricao || undefined,
          valor_previsto: valorPrevisto,
          valor_realizado: valorRealizado,
          detalhes,
        }

        if (editingReceita) {
          updateReceita.mutate(
            { id: editingReceita.id, projetoId: proj.id, ...payload },
            { onSuccess: () => setReceitaDialog(false) }
          )
        } else {
          createReceita.mutate(
            { projeto_id: proj.id, ...payload },
            { onSuccess: () => setReceitaDialog(false) }
          )
        }
        return
      }

      // Montar lotes se ativo
      const lotesP: LoteItem[] = usarLotes
        ? lotesPrev.filter((l) => l.nome.trim()).map((l) => ({
            nome: l.nome,
            quantidade: parseInt(l.quantidade) || 0,
            preco: parseBRL(l.preco),
          }))
        : []
      const lotesR: LoteItem[] = usarLotes
        ? lotesReal.filter((l) => l.nome.trim()).map((l) => ({
            nome: l.nome,
            quantidade: parseInt(l.quantidade) || 0,
            preco: parseBRL(l.preco),
          }))
        : []

      let pessoasPrev: number
      let tmPrev: number
      let pessoasReal: number
      let tmReal: number

      if (usarLotes && lotesP.length > 0) {
        // Calcular totais a partir dos lotes
        pessoasPrev = lotesP.reduce((s, l) => s + l.quantidade, 0)
        valorPrevisto = lotesP.reduce((s, l) => s + l.quantidade * l.preco, 0)
        tmPrev = pessoasPrev > 0 ? Math.round(valorPrevisto / pessoasPrev) : 0
      } else {
        pessoasPrev = parseInt(publicoPrev.pessoas) || 0
        tmPrev = parseBRL(publicoPrev.ticket_medio)
        valorPrevisto = pessoasPrev * tmPrev
      }

      if (usarLotes && lotesR.length > 0) {
        pessoasReal = lotesR.reduce((s, l) => s + l.quantidade, 0)
        valorRealizado = lotesR.reduce((s, l) => s + l.quantidade * l.preco, 0)
        tmReal = pessoasReal > 0 ? Math.round(valorRealizado / pessoasReal) : 0
      } else {
        pessoasReal = parseInt(publicoReal.pessoas) || 0
        tmReal = parseBRL(publicoReal.ticket_medio)
        valorRealizado = pessoasReal * tmReal
      }

      detalhes = {
        tipo: 'publico',
        previsto: { pessoas: pessoasPrev, ticket_medio: tmPrev },
        realizado: { pessoas: pessoasReal, ticket_medio: tmReal },
        ...(usarLotes ? { lotes_previsto: lotesP, lotes_realizado: lotesR } : {}),
      } as ReceitaDetalhesPublico
    } else if (RECEITAS_PATROCINIO.has(tipo)) {
      const empresas: ReceitaPatrocinadorItem[] = patrocinadores
        .filter((p) => p.nome.trim())
        .map((p) => ({
          nome: p.nome,
          valor_previsto: parseBRL(p.valor_previsto),
          valor_realizado: parseBRL(p.valor_realizado),
        }))
      const manualPrevisto = empresas.reduce((s, e) => s + e.valor_previsto, 0)
      const manualRealizado = empresas.reduce((s, e) => s + e.valor_realizado, 0)

      // Preservar valor que veio de apropriações (patrocínios anuais)
      // O trigger do banco seta valor_previsto/realizado com a soma das apropriações
      // Precisamos somar o manual ao que veio das apropriações
      let apropriadoTotal = 0
      if (editingReceita) {
        try {
          const { data: aprs } = await (supabase as any)
            .from('patrocinio_apropriacoes')
            .select('valor')
            .eq('projeto_id', proj.id)
          apropriadoTotal = (aprs ?? []).reduce((s: number, a: any) => s + (a.valor || 0), 0)
        } catch {
          // silencioso
        }
      }
      valorPrevisto = manualPrevisto + apropriadoTotal
      valorRealizado = manualRealizado + apropriadoTotal
      detalhes = { tipo: 'patrocinio', empresas } as ReceitaDetalhesPatrocinio
    } else {
      valorPrevisto = receitaForm.valor_previsto ? parseBRL(receitaForm.valor_previsto) : 0
      valorRealizado = receitaForm.valor_realizado ? parseBRL(receitaForm.valor_realizado) : 0
    }

    const payload = {
      tipo_receita: tipo,
      descricao: receitaForm.descricao || undefined,
      valor_previsto: valorPrevisto,
      valor_realizado: valorRealizado,
      detalhes,
    }

    if (editingReceita) {
      updateReceita.mutate(
        { id: editingReceita.id, projetoId: proj.id, ...payload },
        { onSuccess: () => setReceitaDialog(false) }
      )
    } else {
      createReceita.mutate(
        { projeto_id: proj.id, ...payload },
        { onSuccess: () => setReceitaDialog(false) }
      )
    }
  }

  function handleReceitaDelete(receitaId: string) {
    deleteReceita.mutate({ id: receitaId, projetoId: proj.id })
  }

  // Totais calculados a partir dos itens da planilha
  const grupoTotaisMap = new Map<string, { orcado: number; realizado: number; pago: number }>()
  const subgrupoTotaisMap = new Map<string, { orcado: number; realizado: number }>()

  for (const item of itensOrcamento ?? []) {
    const orcado = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
    const real = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
    const pago = pagosMap?.get(item.id) ?? 0

    // Grupo
    const g = grupoTotaisMap.get(item.grupo_id) ?? { orcado: 0, realizado: 0, pago: 0 }
    g.orcado += orcado
    g.realizado += real
    g.pago += pago
    grupoTotaisMap.set(item.grupo_id, g)

    // Subgrupo
    const s = subgrupoTotaisMap.get(item.subgrupo_id) ?? { orcado: 0, realizado: 0 }
    s.orcado += orcado
    s.realizado += real
    subgrupoTotaisMap.set(item.subgrupo_id, s)
  }

  const totalOrcadoGeral = Array.from(grupoTotaisMap.values()).reduce((sum, g) => sum + g.orcado, 0)
  const totalRealizadoGeral = Array.from(grupoTotaisMap.values()).reduce((sum, g) => sum + g.realizado, 0)
  const totalPagoGeral = Array.from(grupoTotaisMap.values()).reduce((sum, g) => sum + g.pago, 0)

  const orcamentoTotal = proj.orcamento_previsto
  const percentAlocado = orcamentoTotal > 0 ? Math.min((totalOrcadoGeral / orcamentoTotal) * 100, 100) : 0
  const excedeuOrcamento = totalOrcadoGeral > orcamentoTotal && orcamentoTotal > 0

  // Totais realizados (contas a pagar do projeto)
  const totalPendenteCustos = realizados
    ? Object.values(realizados).reduce((sum, r) => sum + r.pendente, 0)
    : 0
  const totalAprovadoCustos = realizados
    ? Object.values(realizados).reduce((sum, r) => sum + r.aprovado, 0)
    : 0

  // Totais de receitas
  const totalPrevisto = receitas?.reduce((sum, r) => sum + r.valor_previsto, 0) ?? 0
  const totalRealizado = receitas?.reduce((sum, r) => sum + r.valor_realizado, 0) ?? 0

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/projetos')}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-800">
                {projeto.nome}
              </h1>
              <Badge variant={STATUS_VARIANT[projeto.status]}>
                {STATUS_LABELS[projeto.status]}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              Cliente: {projeto.clientes?.razao_social || 'Cliente Interno (grupo naSala)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isConvidado && nextStatuses.length > 0 && (
            <Select
              onValueChange={(v) => handleStatusChange(v as StatusProjeto)}
            >
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Mudar Status" />
              </SelectTrigger>
              <SelectContent>
                {nextStatuses.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            size="sm"
            variant="outline"
            className="text-blue-600 border-blue-200 hover:bg-blue-50"
            onClick={() => navigate(`/projetos/${projeto.id}/orcamento`)}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Orcamento
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
            onClick={() => navigate(`/projetos/${projeto.id}/dashboard`)}
          >
            <BarChart3 className="h-4 w-4" />
            Dashboard
          </Button>
          {!isConvidado && (
            <>
              <Button
                size="sm"
                onClick={() => navigate(`/projetos/${projeto.id}/editar`)}
              >
                <Pencil className="h-4 w-4" />
                Editar
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setDeleteDialog(true)}
              >
                <Trash2 className="h-4 w-4" />
                Apagar
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Resumo */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4" />
            Resumo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <InfoItem
              label="Business Unit"
              value={projeto.business_units?.nome || '-'}
            />
            <InfoItem
              label="Cliente"
              value={projeto.clientes?.razao_social || 'Cliente Interno (grupo naSala)'}
            />
            <InfoItem
              label="Responsavel"
              value={projeto.responsavel?.nome || '-'}
            />
            <InfoItem
              label="Orcamento Previsto"
              value={formatBRL(projeto.orcamento_previsto)}
              mono
            />
            {!projeto.multiplas_datas && (
              <InfoItem
                label="Data do Evento"
                value={
                  projeto.data_inicio
                    ? new Date(projeto.data_inicio + 'T00:00:00').toLocaleDateString('pt-BR')
                    : 'Nao definida'
                }
              />
            )}
            <InfoItem
              label="Competencia"
              value={projeto.competencia ? formatCompetencia(projeto.competencia) : '-'}
            />
            {/* Imposto Real — apenas nSco, inline no grid */}
            {projeto.business_units?.tipo_bu === 'nsco' && (
              <div>
                <dt className="text-xs font-medium text-slate-500">Imposto Real</dt>
                <dd className="mt-0.5">
                  {editingImpostoReal ? (
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={impostoRealInput}
                        onChange={(e) => setImpostoRealInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveImpostoReal()
                          if (e.key === 'Escape') setEditingImpostoReal(false)
                        }}
                        className="h-8 w-20 text-sm text-right"
                        autoFocus
                      />
                      <span className="text-sm text-slate-500">%</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={handleSaveImpostoReal}
                        disabled={updateImpostoReal.isPending}
                      >
                        <Check className="h-4 w-4 text-green-600" />
                      </Button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setImpostoRealInput(String(projeto.imposto_real_percentual ?? 12))
                        setEditingImpostoReal(true)
                      }}
                      className="flex items-center gap-1 text-sm font-medium text-slate-800 hover:text-blue-600 transition-colors"
                    >
                      {projeto.imposto_real_percentual ?? 12}%
                      <Pencil className="h-3 w-3 ml-1 text-slate-400" />
                    </button>
                  )}
                </dd>
              </div>
            )}
          </dl>

          {/* Sócios */}
          {projeto.tem_socios_externos && sociosData && sociosData.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-500 mb-2">Socios do Projeto</p>
              <div className="flex flex-wrap gap-2">
                {sociosData.map((s) => (
                  <span
                    key={s.id}
                    className={`inline-flex items-center rounded-md border px-2.5 py-1 text-sm ${
                      s.tipo === 'interno'
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {s.nome} — {(s.percentual / 100).toFixed(2)}%
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Datas do evento (multiplas datas) */}
          {projeto.multiplas_datas && projetoDatas && projetoDatas.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-500 mb-2">
                Datas do Evento ({projetoDatas.length} data{projetoDatas.length !== 1 ? 's' : ''})
              </p>
              <div className="flex flex-wrap gap-2">
                {projetoDatas.map((d) => (
                  <span
                    key={d.id}
                    className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm text-slate-700"
                  >
                    {formatDateBR(d.data)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Arquivos do Projeto */}
      {!isConvidado && <ProjetoArquivosSection projetoId={proj.id} />}

      {/* Fechamentos (esconder para convidado) */}
      {!isConvidado && <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardCheck className="h-4 w-4" />
            Fechamentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            {/* Fechamento Operacional */}
            <button
              onClick={() => handleToggleFechamento('fechamento_operacional')}
              disabled={toggleFechamento.isPending}
              className="flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {proj.fechamento_operacional ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              ) : (
                <Circle className="h-6 w-6 text-slate-300" />
              )}
              <div className="text-left">
                <p className="text-sm font-medium text-slate-700">Fechamento Operacional</p>
                <p className="text-xs text-slate-500">
                  {proj.fechamento_operacional ? 'Lancamentos finalizados' : 'Pendente — contratacoes'}
                </p>
              </div>
            </button>

            {/* Fechamento Financeiro */}
            <button
              onClick={() => handleToggleFechamento('fechamento_financeiro')}
              disabled={toggleFechamento.isPending}
              className="flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {proj.fechamento_financeiro ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              ) : (
                <Circle className="h-6 w-6 text-slate-300" />
              )}
              <div className="text-left">
                <p className="text-sm font-medium text-slate-700">Fechamento Financeiro</p>
                <p className="text-xs text-slate-500">
                  {proj.fechamento_financeiro ? 'Conferencias finalizadas' : 'Pendente — financeiro'}
                </p>
              </div>
            </button>
          </div>

          {proj.status === 'em_execucao' && !podeFinalizar && (
            <p className="mt-3 text-xs text-amber-600">
              Ambos os fechamentos devem estar concluidos para finalizar o projeto.
            </p>
          )}
        </CardContent>
      </Card>}

      {/* Grupos de Custos */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FolderOpen className="h-4 w-4" />
            Grupos de Custos
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!grupos || grupos.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nenhum grupo de custos instanciado para este projeto.
            </p>
          ) : (
            <div className="space-y-4">
              {/* Barra de resumo do budget */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">
                    Orcado:{' '}
                    <span className={`font-mono font-medium ${excedeuOrcamento ? 'text-red-600' : 'text-slate-800'}`}>
                      {formatBRL(totalOrcadoGeral)}
                    </span>
                    {orcamentoTotal > 0 && (
                      <>
                        {' / '}
                        <span className="font-mono text-slate-500">
                          {formatBRL(orcamentoTotal)}
                        </span>
                      </>
                    )}
                  </span>
                  {orcamentoTotal > 0 && (
                    <span className={`text-xs font-medium ${excedeuOrcamento ? 'text-red-600' : 'text-slate-500'}`}>
                      {Math.round((totalOrcadoGeral / orcamentoTotal) * 100)}%
                    </span>
                  )}
                </div>
                {orcamentoTotal > 0 && (
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${excedeuOrcamento ? 'bg-red-500' : 'bg-emerald-500'}`}
                      style={{ width: `${percentAlocado}%` }}
                    />
                  </div>
                )}
                {excedeuOrcamento && (
                  <p className="text-xs text-red-600">
                    Orcado excede o limite do projeto em {formatBRL(totalOrcadoGeral - orcamentoTotal)}
                  </p>
                )}

                {/* Resumo: Realizado, Pago, Programado, Aprovado */}
                <div className="flex items-center gap-4 pt-1 text-xs flex-wrap">
                  {totalRealizadoGeral > 0 && (
                    <span className={`flex items-center gap-1.5 ${totalRealizadoGeral > totalOrcadoGeral && totalOrcadoGeral > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                      <span className={`h-2 w-2 rounded-full ${totalRealizadoGeral > totalOrcadoGeral && totalOrcadoGeral > 0 ? 'bg-red-500' : 'bg-emerald-500'}`} />
                      Realizado: <span className="font-mono font-medium">{formatBRL(totalRealizadoGeral)}</span>
                    </span>
                  )}
                  {totalPagoGeral > 0 && (
                    <span className="flex items-center gap-1.5 text-amber-700">
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                      Pago: <span className="font-mono font-medium">{formatBRL(totalPagoGeral)}</span>
                    </span>
                  )}
                  {totalPendenteCustos > 0 && (
                    <span className="flex items-center gap-1.5 text-amber-600">
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      Programado: <span className="font-mono font-medium">{formatBRL(totalPendenteCustos)}</span>
                    </span>
                  )}
                  {totalAprovadoCustos > 0 && (
                    <span className="flex items-center gap-1.5 text-emerald-600">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Aprovado: <span className="font-mono font-medium">{formatBRL(totalAprovadoCustos)}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Lista de grupos */}
              <div className="space-y-2">
                {grupos.map((grupo) => (
                  <GrupoAccordion
                    key={grupo.id}
                    grupo={grupo}
                    grupoTotais={grupoTotaisMap.get(grupo.id)}
                    subgrupoTotaisMap={subgrupoTotaisMap}
                    realizados={realizados}
                  />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Receitas (esconder para convidado) */}
      {!isConvidado && <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <DollarSign className="h-4 w-4" />
            Receitas
          </CardTitle>
          <Button size="sm" variant="outline" onClick={() => openReceitaDialog()}>
            <Plus className="h-4 w-4" />
            Adicionar
          </Button>
        </CardHeader>
        <CardContent>
          {!receitas || receitas.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nenhuma receita cadastrada para este projeto.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left">
                      <th className="px-3 py-2 font-medium text-slate-600">
                        Tipo
                      </th>
                      <th className="px-3 py-2 font-medium text-slate-600">
                        Descricao
                      </th>
                      <th className="px-3 py-2 text-right font-medium text-slate-600">
                        Previsto
                      </th>
                      <th className="px-3 py-2 text-right font-medium text-slate-600">
                        Realizado
                      </th>
                      <th className="w-[80px] px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {receitas.map((r) => {
                      const det = r.detalhes
                      let subtextoPrev = ''
                      let subtextoReal = ''
                      const hasLotesPrev = det?.tipo === 'publico' && det.lotes_previsto && det.lotes_previsto.length > 0
                      const hasLotesReal = det?.tipo === 'publico' && det.lotes_realizado && det.lotes_realizado.length > 0
                      if (det?.tipo === 'publico') {
                        if (hasLotesPrev) {
                          subtextoPrev = `${det.lotes_previsto!.length} lote${det.lotes_previsto!.length > 1 ? 's' : ''} · ${det.previsto.pessoas.toLocaleString('pt-BR')} pessoas`
                        } else if (det.previsto.pessoas) {
                          subtextoPrev = `${det.previsto.pessoas.toLocaleString('pt-BR')} pessoas × TM ${formatBRL(det.previsto.ticket_medio)}`
                        }
                        if (hasLotesReal) {
                          subtextoReal = `${det.lotes_realizado!.length} lote${det.lotes_realizado!.length > 1 ? 's' : ''} · ${det.realizado.pessoas.toLocaleString('pt-BR')} pessoas`
                        } else if (det.realizado.pessoas) {
                          subtextoReal = `${det.realizado.pessoas.toLocaleString('pt-BR')} pessoas × TM ${formatBRL(det.realizado.ticket_medio)}`
                        }
                      } else if (det?.tipo === 'patrocinio' && det.empresas.length > 0) {
                        subtextoPrev = `${det.empresas.length} patrocinador${det.empresas.length > 1 ? 'es' : ''}`
                        subtextoReal = subtextoPrev
                      }
                      return (
                      <tr
                        key={r.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="px-3 py-2 font-medium text-slate-700">
                          {r.tipo_receita}
                        </td>
                        <td className="px-3 py-2 text-slate-500">
                          {r.descricao || '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700">
                          <div>{formatBRL(r.valor_previsto)}</div>
                          {subtextoPrev && <div className="text-[10px] text-slate-400 font-sans">{subtextoPrev}</div>}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700">
                          <div>{formatBRL(r.valor_realizado)}</div>
                          {subtextoReal && <div className="text-[10px] text-slate-400 font-sans">{subtextoReal}</div>}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => openReceitaDialog(r)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-500 hover:text-red-700"
                              onClick={() => handleReceitaDelete(r.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-medium">
                      <td colSpan={2} className="px-3 py-2 text-slate-700">
                        Total
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-800">
                        {formatBRL(totalPrevisto)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-800">
                        {formatBRL(totalRealizado)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>}

      {/* Rateio Sócios (apenas se projeto tem sócios e não é convidado) */}
      {!isConvidado && projeto.tem_socios_externos && sociosData && sociosData.length > 0 && (
        <RateioSociosCard
          socios={sociosData}
          totalReceitas={totalRealizado}
          totalCustos={totalRealizadoGeral}
        />
      )}

      {/* Equipe do Projeto */}
      {!isConvidado && <ProjetoMembrosCard projetoId={projeto.id} />}

      <Separator />

      {/* Meta */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>ID: {projeto.id}</span>
        <span className="flex items-center gap-1">
          <CalendarDays className="h-3 w-3" />
          Criado em{' '}
          {new Date(projeto.created_at).toLocaleDateString('pt-BR')}
        </span>
      </div>

      {/* Dialog de Confirmacao - Apagar Projeto */}
      <Dialog open={deleteDialog} onOpenChange={setDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apagar Projeto</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja apagar o projeto <strong>{proj.nome}</strong>?
              Todos os dados vinculados (grupos, subgrupos, receitas, datas) serao removidos permanentemente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteProjeto}
              disabled={deleteProjeto.isPending}
            >
              {deleteProjeto.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              <Trash2 className="h-4 w-4" />
              Apagar
            </Button>
          </DialogFooter>
          {deleteProjeto.error && (
            <p className="text-sm text-red-600">{deleteProjeto.error.message}</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog de Receita */}
      <Dialog open={receitaDialog} onOpenChange={setReceitaDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingReceita ? 'Editar Receita' : 'Nova Receita'}
            </DialogTitle>
            <DialogDescription>
              {editingReceita
                ? 'Altere os dados da receita'
                : 'Preencha os dados da nova receita'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tipo de Receita *</Label>
              <Input
                value={receitaForm.tipo_receita}
                onChange={(e) => {
                  const novoTipo = e.target.value
                  setReceitaForm((prev) => ({ ...prev, tipo_receita: novoTipo }))
                  // Inicializar dadosPorData quando muda pra tipo público em multi-data
                  if (proj.multiplas_datas && projetoDatas && RECEITAS_PUBLICO.has(novoTipo) && dadosPorData.length === 0) {
                    setDadosPorData(projetoDatas.map((pd) => ({
                      data_id: pd.id, data: pd.data,
                      pessoas_prev: '', tm_prev: '', pessoas_real: '', tm_real: '',
                    })))
                  }
                }}
                placeholder="Ex: Fee, Producao, Midia"
                disabled={!!editingReceita}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Descricao</Label>
              <Input
                value={receitaForm.descricao}
                onChange={(e) =>
                  setReceitaForm((prev) => ({
                    ...prev,
                    descricao: e.target.value,
                  }))
                }
              />
            </div>

            {/* PÚBLICO: pessoas × TM ou Lotes */}
            {RECEITAS_PUBLICO.has(receitaForm.tipo_receita) ? (
              <div className="space-y-3">
                {/* Toggle: Modo simples vs Lotes */}
                {receitaForm.tipo_receita === 'Bilheteria' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUsarLotes(!usarLotes)}
                      className={cn(
                        'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                        usarLotes ? 'bg-blue-600' : 'bg-slate-300'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform',
                          usarLotes ? 'translate-x-4.5' : 'translate-x-0.5'
                        )}
                      />
                    </button>
                    <Label className="text-xs cursor-pointer" onClick={() => setUsarLotes(!usarLotes)}>
                      Usar lotes de ingressos
                    </Label>
                  </div>
                )}

                {/* MODO POR DATA (multi-data) */}
                {projeto.multiplas_datas && dadosPorData.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-500">Valores por data do evento</p>
                    <div className="space-y-2">
                      {dadosPorData.map((dd, idx) => {
                        const prevTotal = (parseInt(dd.pessoas_prev) || 0) * parseBRL(dd.tm_prev)
                        const realTotal = (parseInt(dd.pessoas_real) || 0) * parseBRL(dd.tm_real)
                        return (
                          <div key={dd.data_id} className="rounded-lg border p-3 space-y-2">
                            <p className="text-xs font-medium text-slate-700">{formatDateBR(dd.data)}</p>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="rounded bg-blue-50/50 p-2 space-y-1">
                                <p className="text-[10px] font-semibold text-blue-600">Previsto</p>
                                <div className="grid grid-cols-3 gap-1.5 items-end">
                                  <div>
                                    <Label className="text-[10px]">Pessoas</Label>
                                    <Input type="number" value={dd.pessoas_prev} className="h-7 text-xs"
                                      onChange={(e) => { const n = [...dadosPorData]; n[idx] = { ...n[idx], pessoas_prev: e.target.value }; setDadosPorData(n) }} />
                                  </div>
                                  <div>
                                    <Label className="text-[10px]">TM</Label>
                                    <Input value={dd.tm_prev} className="h-7 text-xs"
                                      onChange={(e) => { const n = [...dadosPorData]; n[idx] = { ...n[idx], tm_prev: maskBRL(e.target.value) }; setDadosPorData(n) }} />
                                  </div>
                                  <p className="text-[10px] text-right font-medium pb-1">= {formatBRL(prevTotal)}</p>
                                </div>
                              </div>
                              <div className="rounded bg-green-50/50 p-2 space-y-1">
                                <p className="text-[10px] font-semibold text-green-600">Realizado</p>
                                <div className="grid grid-cols-3 gap-1.5 items-end">
                                  <div>
                                    <Label className="text-[10px]">Pessoas</Label>
                                    <Input type="number" value={dd.pessoas_real} className="h-7 text-xs"
                                      onChange={(e) => { const n = [...dadosPorData]; n[idx] = { ...n[idx], pessoas_real: e.target.value }; setDadosPorData(n) }} />
                                  </div>
                                  <div>
                                    <Label className="text-[10px]">TM</Label>
                                    <Input value={dd.tm_real} className="h-7 text-xs"
                                      onChange={(e) => { const n = [...dadosPorData]; n[idx] = { ...n[idx], tm_real: maskBRL(e.target.value) }; setDadosPorData(n) }} />
                                  </div>
                                  <p className="text-[10px] text-right font-medium pb-1">= {formatBRL(realTotal)}</p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className="flex justify-between text-sm font-medium pt-1">
                      <span>Total Previsto: {formatBRL(dadosPorData.reduce((s, d) => s + (parseInt(d.pessoas_prev) || 0) * parseBRL(d.tm_prev), 0))}</span>
                      <span>Total Realizado: {formatBRL(dadosPorData.reduce((s, d) => s + (parseInt(d.pessoas_real) || 0) * parseBRL(d.tm_real), 0))}</span>
                    </div>
                  </div>
                ) : usarLotes ? (
                  /* ── MODO LOTES ── */
                  <>
                    {/* Lotes Previsto */}
                    <div className="rounded-lg border bg-blue-50/50 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-blue-700">Previsto — Lotes</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 text-[10px] px-2"
                          onClick={() => setLotesPrev((p) => [...p, { nome: `${p.length + 1}º Lote`, quantidade: '', preco: '' }])}
                        >
                          <Plus className="h-3 w-3" />
                          Lote
                        </Button>
                      </div>
                      {lotesPrev.length === 0 ? (
                        <p className="text-[10px] text-slate-400">Nenhum lote adicionado.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {lotesPrev.map((lote, idx) => (
                            <div key={idx} className="grid grid-cols-[1fr_80px_100px_auto_70px] gap-2 items-end">
                              <div className="space-y-0.5">
                                {idx === 0 && <Label className="text-[10px]">Nome</Label>}
                                <Input
                                  value={lote.nome}
                                  onChange={(e) => { const n = [...lotesPrev]; n[idx] = { ...n[idx], nome: e.target.value }; setLotesPrev(n) }}
                                  placeholder="1º Lote"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="space-y-0.5">
                                {idx === 0 && <Label className="text-[10px]">Qtd</Label>}
                                <Input
                                  type="number"
                                  value={lote.quantidade}
                                  onChange={(e) => { const n = [...lotesPrev]; n[idx] = { ...n[idx], quantidade: e.target.value }; setLotesPrev(n) }}
                                  placeholder="0"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="space-y-0.5">
                                {idx === 0 && <Label className="text-[10px]">Preco (R$)</Label>}
                                <Input
                                  value={lote.preco}
                                  onChange={(e) => { const n = [...lotesPrev]; n[idx] = { ...n[idx], preco: maskBRL(e.target.value) }; setLotesPrev(n) }}
                                  placeholder="R$ 0,00"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="text-right text-[10px] font-medium text-slate-600 whitespace-nowrap pt-1">
                                = {formatBRL((parseInt(lote.quantidade) || 0) * parseBRL(lote.preco))}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-400 hover:text-red-600"
                                onClick={() => setLotesPrev((p) => p.filter((_, i) => i !== idx))}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                          <div className="flex justify-between text-xs font-medium text-blue-700 px-1 pt-1 border-t border-blue-200 mt-1">
                            <span>{lotesPrev.reduce((s, l) => s + (parseInt(l.quantidade) || 0), 0).toLocaleString('pt-BR')} pessoas</span>
                            <span>Total: {formatBRL(lotesPrev.reduce((s, l) => s + (parseInt(l.quantidade) || 0) * parseBRL(l.preco), 0))}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Lotes Realizado */}
                    <div className="rounded-lg border bg-green-50/50 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-green-700">Realizado — Lotes</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 text-[10px] px-2"
                          onClick={() => setLotesReal((p) => [...p, { nome: `${p.length + 1}º Lote`, quantidade: '', preco: '' }])}
                        >
                          <Plus className="h-3 w-3" />
                          Lote
                        </Button>
                      </div>
                      {lotesReal.length === 0 ? (
                        <p className="text-[10px] text-slate-400">Nenhum lote adicionado.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {lotesReal.map((lote, idx) => (
                            <div key={idx} className="grid grid-cols-[1fr_80px_100px_auto_70px] gap-2 items-end">
                              <div className="space-y-0.5">
                                {idx === 0 && <Label className="text-[10px]">Nome</Label>}
                                <Input
                                  value={lote.nome}
                                  onChange={(e) => { const n = [...lotesReal]; n[idx] = { ...n[idx], nome: e.target.value }; setLotesReal(n) }}
                                  placeholder="1º Lote"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="space-y-0.5">
                                {idx === 0 && <Label className="text-[10px]">Qtd</Label>}
                                <Input
                                  type="number"
                                  value={lote.quantidade}
                                  onChange={(e) => { const n = [...lotesReal]; n[idx] = { ...n[idx], quantidade: e.target.value }; setLotesReal(n) }}
                                  placeholder="0"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="space-y-0.5">
                                {idx === 0 && <Label className="text-[10px]">Preco (R$)</Label>}
                                <Input
                                  value={lote.preco}
                                  onChange={(e) => { const n = [...lotesReal]; n[idx] = { ...n[idx], preco: maskBRL(e.target.value) }; setLotesReal(n) }}
                                  placeholder="R$ 0,00"
                                  className="h-8 text-xs"
                                />
                              </div>
                              <div className="text-right text-[10px] font-medium text-slate-600 whitespace-nowrap pt-1">
                                = {formatBRL((parseInt(lote.quantidade) || 0) * parseBRL(lote.preco))}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-400 hover:text-red-600"
                                onClick={() => setLotesReal((p) => p.filter((_, i) => i !== idx))}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ))}
                          <div className="flex justify-between text-xs font-medium text-green-700 px-1 pt-1 border-t border-green-200 mt-1">
                            <span>{lotesReal.reduce((s, l) => s + (parseInt(l.quantidade) || 0), 0).toLocaleString('pt-BR')} pessoas</span>
                            <span>Total: {formatBRL(lotesReal.reduce((s, l) => s + (parseInt(l.quantidade) || 0) * parseBRL(l.preco), 0))}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  /* ── MODO SIMPLES (pessoas × TM) ── */
                  <>
                    <div className="rounded-lg border bg-blue-50/50 p-3 space-y-2">
                      <p className="text-xs font-semibold text-blue-700">Previsto</p>
                      <div className="grid grid-cols-3 gap-3 items-end">
                        <div className="space-y-1">
                          <Label className="text-xs">Pessoas</Label>
                          <Input
                            type="number"
                            value={publicoPrev.pessoas}
                            onChange={(e) => setPublicoPrev((p) => ({ ...p, pessoas: e.target.value }))}
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">TM (R$)</Label>
                          <Input
                            value={publicoPrev.ticket_medio}
                            onChange={(e) => setPublicoPrev((p) => ({ ...p, ticket_medio: maskBRL(e.target.value) }))}
                            placeholder="R$ 0,00"
                          />
                        </div>
                        <div className="text-right text-sm font-medium text-slate-700">
                          = {formatBRL((parseInt(publicoPrev.pessoas) || 0) * parseBRL(publicoPrev.ticket_medio))}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-lg border bg-green-50/50 p-3 space-y-2">
                      <p className="text-xs font-semibold text-green-700">Realizado</p>
                      <div className="grid grid-cols-3 gap-3 items-end">
                        <div className="space-y-1">
                          <Label className="text-xs">Pessoas</Label>
                          <Input
                            type="number"
                            value={publicoReal.pessoas}
                            onChange={(e) => setPublicoReal((p) => ({ ...p, pessoas: e.target.value }))}
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">TM (R$)</Label>
                          <Input
                            value={publicoReal.ticket_medio}
                            onChange={(e) => setPublicoReal((p) => ({ ...p, ticket_medio: maskBRL(e.target.value) }))}
                            placeholder="R$ 0,00"
                          />
                        </div>
                        <div className="text-right text-sm font-medium text-slate-700">
                          = {formatBRL((parseInt(publicoReal.pessoas) || 0) * parseBRL(publicoReal.ticket_medio))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : RECEITAS_PATROCINIO.has(receitaForm.tipo_receita) ? (
              /* PATROCÍNIO: lista de empresas */
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Patrocinadores</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPatrocinadores((p) => [...p, { nome: '', valor_previsto: '', valor_realizado: '' }])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar
                  </Button>
                </div>
                {patrocinadores.length === 0 ? (
                  <p className="text-xs text-slate-400">Nenhum patrocinador adicionado.</p>
                ) : (
                  <div className="space-y-2">
                    {patrocinadores.map((pat, idx) => (
                      <div key={idx} className="rounded-lg border p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <Input
                            value={pat.nome}
                            onChange={(e) => {
                              const next = [...patrocinadores]
                              next[idx] = { ...next[idx], nome: e.target.value }
                              setPatrocinadores(next)
                            }}
                            placeholder="Nome da empresa"
                            className="flex-1"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-700"
                            onClick={() => setPatrocinadores((p) => p.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Previsto</Label>
                            <Input
                              value={pat.valor_previsto}
                              onChange={(e) => {
                                const next = [...patrocinadores]
                                next[idx] = { ...next[idx], valor_previsto: maskBRL(e.target.value) }
                                setPatrocinadores(next)
                              }}
                              placeholder="R$ 0,00"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Realizado</Label>
                            <Input
                              value={pat.valor_realizado}
                              onChange={(e) => {
                                const next = [...patrocinadores]
                                next[idx] = { ...next[idx], valor_realizado: maskBRL(e.target.value) }
                                setPatrocinadores(next)
                              }}
                              placeholder="R$ 0,00"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-between text-sm font-medium text-slate-700 px-1 pt-1">
                      <span>Total Previsto: {formatBRL(patrocinadores.reduce((s, p) => s + parseBRL(p.valor_previsto), 0))}</span>
                      <span>Total Realizado: {formatBRL(patrocinadores.reduce((s, p) => s + parseBRL(p.valor_realizado), 0))}</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* PADRÃO: valor digitado */
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Valor Previsto</Label>
                  <Input
                    value={receitaForm.valor_previsto}
                    onChange={(e) =>
                      setReceitaForm((prev) => ({
                        ...prev,
                        valor_previsto: maskBRL(e.target.value),
                      }))
                    }
                    placeholder="R$ 0,00"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Valor Realizado</Label>
                  <Input
                    value={receitaForm.valor_realizado}
                    onChange={(e) =>
                      setReceitaForm((prev) => ({
                        ...prev,
                        valor_realizado: maskBRL(e.target.value),
                      }))
                    }
                    placeholder="R$ 0,00"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReceitaDialog(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleReceitaSave}
              disabled={
                !receitaForm.tipo_receita.trim() ||
                createReceita.isPending ||
                updateReceita.isPending
              }
            >
              {(createReceita.isPending || updateReceita.isPending) && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---------- Helpers ----------

function InfoItem({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd
        className={`mt-0.5 text-sm text-slate-800 ${mono ? 'font-mono' : ''}`}
      >
        {value}
      </dd>
    </div>
  )
}

function RateioSociosCard({
  socios,
  totalReceitas,
  totalCustos,
}: {
  socios: Array<{ id: string; nome: string; tipo: string; percentual: number }>
  totalReceitas: number
  totalCustos: number
}) {
  const margem = totalReceitas - totalCustos
  const socioInterno = socios.find((s) => s.tipo === 'interno')
  const sociosExternos = socios.filter((s) => s.tipo === 'externo')

  const margemNaSala = socioInterno
    ? Math.round((margem * socioInterno.percentual) / 10000)
    : margem

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users2 className="h-4 w-4" />
          Rateio Socios
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Resumo da margem */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Receita Total</span>
              <span className="font-mono font-medium text-slate-800">{formatBRL(totalReceitas)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Custos Totais</span>
              <span className="font-mono font-medium text-slate-800">{formatBRL(totalCustos)}</span>
            </div>
            <Separator className="my-1" />
            <div className="flex items-center justify-between text-sm font-medium">
              <span className={margem >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                Margem de Contribuicao
              </span>
              <span className={`font-mono ${margem >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatBRL(margem)}
              </span>
            </div>
          </div>

          {/* Rateio por sócio */}
          <div className="rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left">
                  <th className="px-3 py-2 font-medium text-slate-600">Socio</th>
                  <th className="px-3 py-2 text-right font-medium text-slate-600">%</th>
                  <th className="px-3 py-2 text-right font-medium text-slate-600">Valor</th>
                </tr>
              </thead>
              <tbody>
                {sociosExternos.map((s) => {
                  const valor = Math.round((margem * s.percentual) / 10000)
                  return (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="px-3 py-2 text-slate-700">
                        {s.nome}
                        <span className="ml-1.5 text-[10px] text-slate-400">Externo</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-600">
                        {(s.percentual / 100).toFixed(2)}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-red-600">
                        -{formatBRL(valor)}
                      </td>
                    </tr>
                  )
                })}
                {socioInterno && (
                  <tr className="bg-blue-50/50 font-medium">
                    <td className="px-3 py-2 text-blue-700">
                      {socioInterno.nome}
                      <span className="ml-1.5 rounded bg-blue-100 px-1 py-0.5 text-[10px] text-blue-600">
                        BU
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-blue-600">
                      {(socioInterno.percentual / 100).toFixed(2)}%
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-blue-700">
                      {formatBRL(margemNaSala)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function GrupoAccordion({
  grupo,
  grupoTotais,
  subgrupoTotaisMap,
  realizados,
}: {
  grupo: ProjetoGrupo
  grupoTotais?: { orcado: number; realizado: number; pago: number } | undefined
  subgrupoTotaisMap: Map<string, { orcado: number; realizado: number }> | undefined
  realizados?: RealizadoMap
}) {
  const [open, setOpen] = useState(false)

  const orcado = grupoTotais?.orcado ?? 0
  const realizado = grupoTotais?.realizado ?? 0
  const pago = grupoTotais?.pago ?? 0
  const faltaPagar = Math.max(realizado - pago, 0)

  // Totais de contas a pagar (programado/aprovado)
  const grupoRealizado = grupo.subgrupos?.reduce(
    (acc, sub) => {
      const r = realizados?.[sub.id]
      return {
        pendente: acc.pendente + (r?.pendente ?? 0),
        aprovado: acc.aprovado + (r?.aprovado ?? 0),
      }
    },
    { pendente: 0, aprovado: 0 }
  ) ?? { pendente: 0, aprovado: 0 }

  const temPagamentos = grupoRealizado.pendente > 0 || grupoRealizado.aprovado > 0

  return (
    <div className="rounded-lg border border-slate-200">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOpen(!open) }}
        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50 cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded bg-slate-100 text-xs font-bold text-slate-600">
            {grupo.numero}
          </span>
          <span className="text-sm font-medium text-slate-700">
            {grupo.nome}
          </span>
          {grupo.subgrupos && (
            <span className="text-xs text-slate-400">
              ({grupo.subgrupos.length} subgrupo
              {grupo.subgrupos.length !== 1 ? 's' : ''})
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm font-mono font-medium text-blue-700">
            {formatBRL(orcado)}
          </span>
          {realizado > 0 && (
            <span className={`text-xs font-mono ${realizado > orcado && orcado > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {formatBRL(realizado)}
            </span>
          )}
          {open ? (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" />
          )}
        </div>
      </div>

      {/* Barra de pagamentos do grupo (mostrar quando fechado) */}
      {temPagamentos && !open && (
        <div className="border-t border-slate-100 px-4 py-1.5 flex items-center gap-3 text-xs">
          {grupoRealizado.pendente > 0 && (
            <span className="flex items-center gap-1 text-amber-600">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Prog: <span className="font-mono font-medium">{formatBRL(grupoRealizado.pendente)}</span>
            </span>
          )}
          {grupoRealizado.aprovado > 0 && (
            <span className="flex items-center gap-1 text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Aprov: <span className="font-mono font-medium">{formatBRL(grupoRealizado.aprovado)}</span>
            </span>
          )}
        </div>
      )}

      {open && grupo.subgrupos && grupo.subgrupos.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50/50 px-4 py-2">
          <ul className="space-y-1">
            {grupo.subgrupos.map((sub) => {
              const subTotais = subgrupoTotaisMap?.get(sub.id)
              const subOrcado = subTotais?.orcado ?? 0
              const subRealizado = subTotais?.realizado ?? 0
              const subReal = realizados?.[sub.id]

              return (
                <li
                  key={sub.id}
                  className="flex items-center justify-between py-1 text-sm text-slate-600"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                    {sub.nome}
                    {sub.requer_descricao && (
                      <span className="text-[10px] text-slate-400">
                        (requer descricao)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    {subOrcado > 0 && (
                      <span className="font-mono text-blue-600">{formatBRL(subOrcado)}</span>
                    )}
                    {subRealizado > 0 && (
                      <span className={`font-mono ${subRealizado > subOrcado && subOrcado > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        {formatBRL(subRealizado)}
                      </span>
                    )}
                    {(subReal?.pendente ?? 0) > 0 && (
                      <span className="flex items-center gap-1 text-amber-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        <span className="font-mono">{formatBRL(subReal!.pendente)}</span>
                      </span>
                    )}
                    {(subReal?.aprovado ?? 0) > 0 && (
                      <span className="flex items-center gap-1 text-emerald-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="font-mono">{formatBRL(subReal!.aprovado)}</span>
                      </span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Total do grupo quando expandido */}
          <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-500">Total do grupo</span>
            <div className="flex items-center gap-3">
              <span className="font-mono font-medium text-blue-700">Orc: {formatBRL(orcado)}</span>
              {realizado > 0 && (
                <span className={`font-mono font-medium ${realizado > orcado && orcado > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  Real: {formatBRL(realizado)}
                </span>
              )}
              {pago > 0 && (
                <span className="font-mono font-medium text-amber-700">
                  Pago: {formatBRL(pago)}
                </span>
              )}
              {faltaPagar > 0 && (
                <span className="font-mono font-medium text-orange-600">
                  Falta: {formatBRL(faltaPagar)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
