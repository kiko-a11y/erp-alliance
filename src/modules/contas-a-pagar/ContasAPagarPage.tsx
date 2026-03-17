import { useState, useMemo, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Loader2,
  Star,
  StarOff,
  Download,
} from 'lucide-react'
import HelpButton from '@/components/HelpButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import * as XLSX from 'xlsx'
import { formatBRL, formatDate } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import {
  useContasPagar,
  useDeleteContaPagar,
  usePendingContasCount,
  usePendingSummary,
  useBusinessUnitsSelect,
  useProjetosSelect,
  useAprovarContaPagar,
  useToggleTriagem,
  useTotaisPagar,
  fetchContasPagarForExport,
  STATUS_LABELS,
  STATUS_COLORS,
  FORMA_PAGAMENTO_LABELS,
  type ContaPagarFilters,
} from './useContasPagar'

type TabStatus = 'pendentes' | 'aprovadas' | 'processadas' | 'rejeitadas' | 'todas'

const TAB_STATUS_MAP: Record<TabStatus, string[] | undefined> = {
  pendentes: ['pendente'],
  aprovadas: ['aprovado_gerente', 'aprovado_diretoria'],
  processadas: ['processado', 'pago', 'parcial', 'conciliado'],
  rejeitadas: ['rejeitado', 'devolvido'],
  todas: undefined,
}

const PAGE_SIZE = 20

export default function ContasAPagarPage() {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [buFiltro, setBuFiltro] = useState('')
  const [projetoFiltro, setProjetoFiltro] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [tabAtiva, setTabAtiva] = useState<TabStatus>('pendentes')
  const [page, setPage] = useState(1)

  // Approval state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectAction, setRejectAction] = useState<'rejeitado' | 'devolvido'>('rejeitado')
  const [rejectJustificativa, setRejectJustificativa] = useState('')
  const [approvingBatch, setApprovingBatch] = useState(false)

  const [filtroTriado, setFiltroTriado] = useState(false)
  const [exporting, setExporting] = useState(false)

  const canApprove = user?.role === 'gerente' || user?.role === 'diretoria'
  const canTriage = user?.role === 'financeiro' || user?.role === 'diretoria'
  const showApprovalUI = canApprove && tabAtiva === 'pendentes'

  // Determinar nível de aprovação baseado no role do usuario
  const nivelAprovacao: 'gerente' | 'diretoria' = user?.role === 'diretoria' ? 'diretoria' : 'gerente'

  // Debounce da busca
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: ContaPagarFilters = useMemo(() => {
    const statusArray = TAB_STATUS_MAP[tabAtiva]
    return {
      busca: buscaDebounced || undefined,
      status: statusArray?.length === 1 ? (statusArray[0] as ContaPagarFilters['status']) : 'todos',
      bu_id: buFiltro || undefined,
      projeto_id: projetoFiltro || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
      triado: filtroTriado ? true : undefined,
      page,
      pageSize: PAGE_SIZE,
    }
  }, [buscaDebounced, buFiltro, projetoFiltro, dataInicio, dataFim, tabAtiva, filtroTriado, page])

  const { data, isLoading, error } = useContasPagar(filters)
  const deleteMutation = useDeleteContaPagar()
  const aprovarMutation = useAprovarContaPagar()
  const triagemMutation = useToggleTriagem()
  const { data: pendingCount } = usePendingContasCount()
  const summaryFilters = useMemo(() => ({
    bu_id: buFiltro || undefined,
    projeto_id: projetoFiltro || undefined,
    data_inicio: dataInicio || undefined,
    data_fim: dataFim || undefined,
  }), [buFiltro, projetoFiltro, dataInicio, dataFim])
  const { data: summary } = usePendingSummary(summaryFilters)
  const { data: businessUnits } = useBusinessUnitsSelect()
  const { data: projetos } = useProjetosSelect()

  // Totais geral + por BU (visível para todos)
  const totaisFiltersGeral = useMemo(() => {
    const statusArray = TAB_STATUS_MAP[tabAtiva]
    return {
      status: statusArray ?? undefined,
      bu_id: buFiltro || undefined,
      projeto_id: projetoFiltro || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
    }
  }, [tabAtiva, buFiltro, projetoFiltro, dataInicio, dataFim])
  const { data: totaisGeral } = useTotaisPagar(totaisFiltersGeral)

  const filteredData = useMemo(() => {
    if (!data?.data) return []
    const statusArray = TAB_STATUS_MAP[tabAtiva]
    if (!statusArray || statusArray.length <= 1) return data.data
    return data.data.filter((cp) => statusArray.includes(cp.status))
  }, [data, tabAtiva])

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  // Selection helpers
  const allOnPageSelected = filteredData.length > 0 && filteredData.every((c) => selectedIds.has(c.id))

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    if (allOnPageSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredData.map((c) => c.id)))
    }
  }

  // Approval actions
  async function handleInlineApprove(contaId: string) {
    if (!user) return
    await aprovarMutation.mutateAsync({
      contaId,
      nivel: nivelAprovacao,
      acao: 'aprovado',
      aprovadorId: user.id,
    })
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.delete(contaId)
      return next
    })
  }

  async function handleBatchApprove() {
    if (!user || selectedIds.size === 0) return
    setApprovingBatch(true)
    try {
      for (const contaId of selectedIds) {
        await aprovarMutation.mutateAsync({
          contaId,
          nivel: nivelAprovacao,
          acao: 'aprovado',
          aprovadorId: user.id,
        })
      }
      setSelectedIds(new Set())
    } finally {
      setApprovingBatch(false)
    }
  }

  function openRejectDialog(contaId: string, acao: 'rejeitado' | 'devolvido') {
    setRejectingId(contaId)
    setRejectAction(acao)
    setRejectJustificativa('')
  }

  async function handleConfirmReject() {
    if (!user || !rejectingId || !rejectJustificativa.trim()) return
    const contaId = rejectingId
    await aprovarMutation.mutateAsync({
      contaId,
      nivel: nivelAprovacao,
      acao: rejectAction,
      aprovadorId: user.id,
      justificativa: rejectJustificativa.trim(),
    })
    setRejectingId(null)
    setRejectJustificativa('')
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.delete(contaId)
      return next
    })
  }

  function handleDelete(id: string) {
    if (confirm('Tem certeza que deseja excluir esta conta a pagar?')) {
      deleteMutation.mutate(id)
    }
  }

  function handleTabChange(tab: TabStatus) {
    setTabAtiva(tab)
    setPage(1)
    setSelectedIds(new Set())
  }

  const handleExport = useCallback(async () => {
    setExporting(true)
    try {
      const { page: _p, pageSize: _ps, ...rest } = filters
      const contas = await fetchContasPagarForExport(rest)

      const rows = contas.map((c) => ({
        'Nro Programacao': c.numero_programacao ?? '',
        'Fornecedor': c.fornecedores?.razao_social ?? '',
        'CNPJ/CPF': c.fornecedores?.cnpj || c.fornecedores?.cpf || '',
        'BU': c.business_units?.nome ?? '',
        'Projeto': c.projetos?.nome ?? '',
        'Plano Contas': c.plano_contas_admin ? `${c.plano_contas_admin.codigo} - ${c.plano_contas_admin.nome}` : '',
        'Descricao': c.descricao,
        'NF': c.numero_nf ?? '',
        'Qtd': c.quantidade,
        'Valor Unitario': (c.valor_unitario ?? 0) / 100,
        'Valor Total': (c.valor ?? 0) / 100,
        'Valor Pago': (c.valor_pago ?? 0) / 100,
        'Forma Pagamento': FORMA_PAGAMENTO_LABELS[c.forma_pagamento] || c.forma_pagamento,
        'Data Pagamento': c.data_pagamento_desejada ?? '',
        'Data Vencimento': c.data_vencimento ?? '',
        'Status': STATUS_LABELS[c.status] || c.status,
        'Triado': c.triado ? 'Sim' : 'Nao',
        'Programado por': c.users?.nome ?? '',
        'Criado em': c.created_at ? new Date(c.created_at).toLocaleDateString('pt-BR') : '',
      }))

      const ws = XLSX.utils.json_to_sheet(rows)

      // Larguras de coluna
      ws['!cols'] = [
        { wch: 16 }, { wch: 35 }, { wch: 20 }, { wch: 15 }, { wch: 25 },
        { wch: 30 }, { wch: 40 }, { wch: 14 }, { wch: 6 }, { wch: 14 },
        { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
        { wch: 18 }, { wch: 8 }, { wch: 20 }, { wch: 12 },
      ]

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Pagamentos')

      const hoje = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `pagamentos_${hoje}.xlsx`)
    } catch (err) {
      console.error('Erro ao exportar:', err)
      alert('Erro ao exportar os pagamentos. Tente novamente.')
    } finally {
      setExporting(false)
    }
  }, [filters])

  const colCount = showApprovalUI ? 10 : 9

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Contas a Pagar</h1>
          <p className="text-sm text-slate-500">
            {data ? `${data.count} registro${data.count !== 1 ? 's' : ''}` : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="contas-a-pagar" />
          <Button variant="outline" onClick={handleExport} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Exportar
          </Button>
          <Button onClick={() => navigate('/contas-a-pagar/nova')}>
            <Plus className="h-4 w-4" />
            Nova Conta
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <Button
          variant={tabAtiva === 'pendentes' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleTabChange('pendentes')}
        >
          Pendentes
          {(pendingCount ?? 0) > 0 && (
            <Badge variant="warning" className="ml-1.5">
              {pendingCount}
            </Badge>
          )}
        </Button>
        <Button
          variant={tabAtiva === 'aprovadas' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleTabChange('aprovadas')}
        >
          Aprovadas
        </Button>
        <Button
          variant={tabAtiva === 'processadas' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleTabChange('processadas')}
        >
          Processadas
        </Button>
        <Button
          variant={tabAtiva === 'rejeitadas' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleTabChange('rejeitadas')}
        >
          Rejeitadas
        </Button>
        <Button
          variant={tabAtiva === 'todas' ? 'default' : 'outline'}
          size="sm"
          onClick={() => handleTabChange('todas')}
        >
          Todas
        </Button>

        {/* Separador + filtro triagem */}
        {tabAtiva === 'pendentes' && (
          <>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button
              variant={filtroTriado ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setFiltroTriado((v) => !v); setPage(1) }}
              className={filtroTriado ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'border-amber-300 text-amber-700 hover:bg-amber-50'}
            >
              <Star className={`h-4 w-4 ${filtroTriado ? 'fill-white' : 'fill-amber-400'}`} />
              Triados p/ semana
            </Button>
          </>
        )}
      </div>

      {/* Totais Geral + por BU */}
      {totaisGeral && totaisGeral.quantidade > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Card className="bg-slate-800 text-white col-span-2 sm:col-span-1">
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wide opacity-70">Total Geral</p>
              <p className="text-xl font-bold mt-1">{formatBRL(totaisGeral.totalGeral)}</p>
              <p className="text-xs opacity-60">{totaisGeral.quantidade} conta{totaisGeral.quantidade !== 1 ? 's' : ''}</p>
            </CardContent>
          </Card>
          {totaisGeral.porBU.map((bu) => (
            <Card key={bu.buId}>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wide truncate">{bu.buNome}</p>
                <p className="text-lg font-bold text-slate-800 mt-1">{formatBRL(bu.total)}</p>
                <p className="text-xs text-slate-400">{bu.count} conta{bu.count !== 1 ? 's' : ''}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Painel de Resumo (aprovacao) */}
      {showApprovalUI && summary && summary.count > 0 && (
        <div className="space-y-3">
          {/* Cards por BU */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Card className="bg-slate-800 text-white">
              <CardContent className="p-4">
                <p className="text-xs uppercase tracking-wide opacity-70">Total Pendente</p>
                <p className="text-xl font-bold mt-1">{formatBRL(summary.total)}</p>
                <p className="text-xs opacity-60">{summary.count} pagamento{summary.count !== 1 ? 's' : ''}</p>
              </CardContent>
            </Card>
            {summary.byBU.map((bu) => (
              <Card key={bu.nome}>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wide truncate">{bu.nome}</p>
                  <p className="text-lg font-bold text-slate-800 mt-1">{formatBRL(bu.total)}</p>
                  <p className="text-xs text-slate-400">{bu.count} pgto{bu.count !== 1 ? 's' : ''}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Resumo por Projeto e Cliente */}
          <div className="flex flex-wrap gap-4 text-sm">
            {summary.byProjeto.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 uppercase">Projetos:</span>
                {summary.byProjeto.map((p) => (
                  <Badge key={p.nome} variant="outline" className="font-normal">
                    {p.nome} {formatBRL(p.total)} ({p.count})
                  </Badge>
                ))}
              </div>
            )}
            {summary.byCliente.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 uppercase">Clientes:</span>
                {summary.byCliente.map((c) => (
                  <Badge key={c.nome} variant="outline" className="font-normal">
                    {c.nome} {formatBRL(c.total)} ({c.count})
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nro, descricao, fornecedor ou NF..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />

          <Select value={buFiltro} onValueChange={(v) => { setBuFiltro(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="BU" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todas BUs</SelectItem>
              {businessUnits?.map((bu) => (
                <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={projetoFiltro} onValueChange={(v) => { setProjetoFiltro(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Projeto" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos projetos</SelectItem>
              {projetos?.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dataInicio}
            onChange={(e) => { setDataInicio(e.target.value); setPage(1) }}
            className="w-[150px]"
            placeholder="De"
          />
          <span className="text-sm text-slate-400">a</span>
          <Input
            type="date"
            value={dataFim}
            onChange={(e) => { setDataFim(e.target.value); setPage(1) }}
            className="w-[150px]"
            placeholder="Ate"
          />
        </div>
      </div>

      {/* Barra de acoes em lote */}
      {showApprovalUI && selectedIds.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3">
          <span className="text-sm font-medium text-emerald-800">
            {selectedIds.size} selecionado{selectedIds.size !== 1 ? 's' : ''}
          </span>
          <Button
            size="sm"
            onClick={handleBatchApprove}
            disabled={approvingBatch}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {approvingBatch ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Aprovar selecionados
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedIds(new Set())}
            className="text-slate-500"
          >
            Limpar
          </Button>
        </div>
      )}

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar contas: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              {showApprovalUI && (
                <TableHead className="w-[40px]">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected && filteredData.length > 0}
                    onChange={toggleSelectAll}
                    className="accent-slate-800 h-4 w-4"
                  />
                </TableHead>
              )}
              <TableHead className="w-[100px]">Nro</TableHead>
              <TableHead>Fornecedor</TableHead>
              <TableHead>Projeto / Admin</TableHead>
              <TableHead>Programado por</TableHead>
              <TableHead>Descricao</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Pagamento</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className={showApprovalUI ? 'w-[120px]' : 'w-[60px]'} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {showApprovalUI && <TableCell><Skeleton className="h-4 w-4" /></TableCell>}
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colCount} className="h-32 text-center text-slate-500">
                  {buscaDebounced || buFiltro || projetoFiltro || dataInicio || dataFim
                    ? 'Nenhuma conta encontrada com esses filtros.'
                    : tabAtiva === 'pendentes'
                      ? 'Nenhuma conta pendente de aprovacao.'
                      : 'Nenhuma conta a pagar cadastrada.'}
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((conta) => {
                const isTriado = conta.triado === true
                return (
                <TableRow
                  key={conta.id}
                  className={`cursor-pointer ${
                    selectedIds.has(conta.id) ? 'bg-emerald-50/50'
                    : isTriado && tabAtiva === 'pendentes' ? 'bg-amber-50/60 border-l-2 border-l-amber-400'
                    : ''
                  }`}
                  onClick={() => navigate(`/contas-a-pagar/${conta.id}`)}
                >
                  {showApprovalUI && (
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(conta.id)}
                        onChange={() => toggleSelect(conta.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="accent-slate-800 h-4 w-4"
                      />
                    </TableCell>
                  )}
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {isTriado && (
                        <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
                      )}
                      <span className="font-mono text-xs text-slate-500">
                        {conta.numero_programacao ?? '-'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <p className="font-medium text-slate-800">
                        {conta.fornecedores?.razao_social ?? '-'}
                      </p>
                      {conta.is_iss_municipio && (
                        <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300 px-1.5 py-0">
                          ISS
                        </Badge>
                      )}
                      {conta.iss_retido && !conta.is_iss_municipio && conta.iss_valor && conta.iss_valor > 0 && (
                        <span className="text-[10px] text-amber-500" title={`ISS retido: ${formatBRL(conta.iss_valor)}`}>
                          (ISS: {formatBRL(conta.iss_valor)})
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {conta.projetos?.nome ? (
                      <span className="text-sm text-slate-700">{conta.projetos.nome}</span>
                    ) : conta.plano_contas_admin?.nome ? (
                      <span className="text-sm text-slate-500">
                        {conta.plano_contas_admin.codigo} - {conta.plano_contas_admin.nome}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">
                      {conta.users?.nome ?? '-'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <p className="max-w-[250px] truncate text-sm text-slate-700">
                      {conta.descricao}
                    </p>
                    {conta.numero_nf && (
                      <p className="text-xs text-slate-400">NF: {conta.numero_nf}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatBRL(conta.valor)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {formatDate(conta.data_pagamento_desejada)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={(STATUS_COLORS[conta.status] || 'secondary') as 'warning' | 'info' | 'success' | 'secondary'}>
                      {STATUS_LABELS[conta.status] || conta.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      {/* Botao de triagem (financeiro/diretoria em pendentes) */}
                      {canTriage && conta.status === 'pendente' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) return
                            triagemMutation.mutate({ id: conta.id, triado: !isTriado, userId: user.id })
                          }}
                          disabled={triagemMutation.isPending}
                          className={`p-1.5 rounded-md transition-colors disabled:opacity-50 ${
                            isTriado
                              ? 'text-amber-500 hover:bg-amber-100'
                              : 'text-slate-300 hover:bg-slate-100 hover:text-amber-400'
                          }`}
                          title={isTriado ? 'Remover da triagem' : 'Marcar para triagem'}
                        >
                          {isTriado ? (
                            <Star className="h-4 w-4 fill-amber-400" />
                          ) : (
                            <StarOff className="h-4 w-4" />
                          )}
                        </button>
                      )}

                      {/* Botoes de aprovacao (gerente/diretoria em pendentes) */}
                      {showApprovalUI && conta.status === 'pendente' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleInlineApprove(conta.id)}
                            disabled={aprovarMutation.isPending}
                            className="p-1.5 rounded-md hover:bg-emerald-100 text-emerald-600 transition-colors disabled:opacity-50"
                            title="Aprovar"
                          >
                            <CheckCircle2 className="h-4.5 w-4.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openRejectDialog(conta.id, 'devolvido')}
                            className="p-1.5 rounded-md hover:bg-amber-100 text-amber-600 transition-colors"
                            title="Devolver"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openRejectDialog(conta.id, 'rejeitado')}
                            className="p-1.5 rounded-md hover:bg-red-100 text-red-600 transition-colors"
                            title="Rejeitar"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {/* Menu dropdown (para outros status ou quando nao e pendente) */}
                      {!(showApprovalUI && conta.status === 'pendente') && !(canTriage && conta.status === 'pendente') && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/contas-a-pagar/${conta.id}`) }}>
                              <Eye className="mr-2 h-4 w-4" />
                              Visualizar
                            </DropdownMenuItem>
                            {(conta.status === 'pendente' || conta.status === 'devolvido') && (
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/contas-a-pagar/${conta.id}/editar`) }}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Editar
                              </DropdownMenuItem>
                            )}
                            {conta.status === 'pendente' && (
                              <DropdownMenuItem
                                onClick={(e) => { e.stopPropagation(); handleDelete(conta.id) }}
                                className="text-red-600"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Excluir
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>

        {/* Paginacao */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-500">
              Pagina {page} de {totalPages} ({data?.count} resultado{data?.count !== 1 ? 's' : ''})
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Proxima
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Rejeitar / Devolver */}
      <Dialog open={!!rejectingId} onOpenChange={(open) => { if (!open) setRejectingId(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {rejectAction === 'rejeitado' ? 'Rejeitar Pagamento' : 'Devolver Pagamento'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">
              Justificativa *
            </label>
            <Textarea
              value={rejectJustificativa}
              onChange={(e) => setRejectJustificativa(e.target.value)}
              placeholder={rejectAction === 'rejeitado' ? 'Motivo da rejeicao...' : 'Motivo da devolucao...'}
              rows={3}
              autoFocus
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectingId(null)}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmReject}
              disabled={!rejectJustificativa.trim() || aprovarMutation.isPending}
              className={rejectAction === 'rejeitado' ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-600 hover:bg-amber-700'}
            >
              {aprovarMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {rejectAction === 'rejeitado' ? 'Rejeitar' : 'Devolver'}
            </Button>
          </DialogFooter>

          {aprovarMutation.error && (
            <p className="text-sm text-red-600">{aprovarMutation.error.message}</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
