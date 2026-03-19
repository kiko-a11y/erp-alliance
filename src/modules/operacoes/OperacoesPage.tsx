import { useState, useMemo, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  useOperacoes,
  useOperacoesStats,
  useTeamMembers,
  useUpdateOperacao,
  type OperacaoFilters,
} from './useOperacoes'
import { STATUS_OPERACAO_MAP, STATUS_BY_QUADRO, QUADRO_OPTIONS, EQUIPE_FIELDS_VALIDOS, statusToGrupo } from './operacoesHelpers'
import OperacaoForm from './OperacaoForm'
import ImportarOperacoesDialog from './ImportarOperacoesDialog'
import type { Operacao, StatusOperacao, QuadroOperacao } from '@/types'
import HelpButton from '@/components/HelpButton'
import {
  Plus,
  List,
  LayoutGrid,
  Upload,
  ChevronDown,
  ChevronRight,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  CalendarDays,
  Sparkles,
  Truck,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ExternalLink,
} from 'lucide-react'

type ViewMode = 'board' | 'lista'
type BoardSort = 'data_evento' | 'data_adicionado' | 'empresa' | 'padrao'

// ---------- Status Multi-Select ----------

function StatusMultiSelect({
  options,
  selected,
  onToggle,
  onClear,
}: {
  options: StatusOperacao[]
  selected: StatusOperacao[]
  onToggle: (s: StatusOperacao) => void
  onClear: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  const label = selected.length === 0
    ? 'Todos Status'
    : selected.length === 1
      ? STATUS_OPERACAO_MAP[selected[0]].label
      : `${selected.length} status`

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex h-9 w-44 items-center justify-between rounded-md border border-slate-200 bg-white px-3 text-sm hover:bg-slate-50"
      >
        <span className={selected.length > 0 ? 'font-medium text-slate-800' : 'text-slate-500'}>
          {label}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute top-10 left-0 z-50 w-52 rounded-md border bg-white py-1 shadow-lg">
          <button
            type="button"
            onClick={() => { onClear(); setOpen(false) }}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-100 ${selected.length === 0 ? 'font-medium text-blue-600' : 'text-slate-600'}`}
          >
            <div className={`flex h-4 w-4 items-center justify-center rounded border ${selected.length === 0 ? 'border-blue-500 bg-blue-500' : 'border-slate-300'}`}>
              {selected.length === 0 && <CheckCircle2 className="h-3 w-3 text-white" />}
            </div>
            Todos Status
          </button>
          <div className="my-1 border-t border-slate-100" />

          {options.map(s => {
            const info = STATUS_OPERACAO_MAP[s]
            const isSelected = selected.includes(s)
            return (
              <button
                key={s}
                type="button"
                onClick={() => onToggle(s)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-100"
              >
                <div className={`flex h-4 w-4 items-center justify-center rounded border ${isSelected ? 'border-blue-500 bg-blue-500' : 'border-slate-300'}`}>
                  {isSelected && (
                    <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <Badge className={`${info.bg} ${info.color} border-0 text-xs`}>
                  {info.label}
                </Badge>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Stats cards (mesmo para todos os fluxos)
const STATS_CONFIG = [
  { key: 'total', label: 'Total', icon: Briefcase, color: 'text-blue-500' },
  { key: 'validacao', label: 'Validação', icon: Sparkles, color: 'text-indigo-500' },
  { key: 'proximo_evento', label: 'Próximos', icon: CalendarDays, color: 'text-cyan-500' },
  { key: 'entregue', label: 'Entregues', icon: Truck, color: 'text-emerald-500' },
  { key: 'atrasados', label: 'Atrasados', icon: AlertTriangle, color: 'text-red-500' },
]

export default function OperacoesPage() {
  const navigate = useNavigate()

  // State
  const [quadro, setQuadro] = useState<QuadroOperacao>('fluxo_nsco')
  const [viewMode, setViewMode] = useState<ViewMode>('board')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editingOperacao, setEditingOperacao] = useState<Operacao | null>(null)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())
  const [boardSort, setBoardSort] = useState<BoardSort>('data_adicionado')

  // Filters
  const [busca, setBusca] = useState('')
  const [statusFilters, setStatusFilters] = useState<StatusOperacao[]>([])
  const [responsavelFilter, setResponsavelFilter] = useState('')
  const [squadFilter, setSquadFilter] = useState('')

  const filters: OperacaoFilters = {
    busca: busca || undefined,
    statuses: statusFilters.length > 0 ? statusFilters : undefined,
    responsavel_id: responsavelFilter || undefined,
    quadro,
    pageSize: 500,
  }

  const { data: result, isLoading } = useOperacoes(filters)
  const { data: stats } = useOperacoesStats(quadro)
  const { data: teamMembers = [] } = useTeamMembers()
  const updateOperacao = useUpdateOperacao()

  const operacoesRaw = result?.data ?? []
  const statusOptions = STATUS_BY_QUADRO[quadro]
  const quadroLabel = QUADRO_OPTIONS.find(q => q.value === quadro)?.label ?? 'Fluxo'

  // Filtro por squad (client-side — equipe é JSONB)
  const operacoes = useMemo(() => {
    if (!squadFilter) return operacoesRaw
    return operacoesRaw.filter(op => {
      // Checar se o nome está em qualquer campo de equipe
      if (op.equipe) {
        for (const nomes of Object.values(op.equipe)) {
          if (Array.isArray(nomes) && nomes.some(n => typeof n === 'string' && n.toLowerCase().includes(squadFilter.toLowerCase()))) {
            return true
          }
        }
      }
      // Checar se é o responsável
      const resNome = teamMembers.find(m => m.id === op.responsavel_id)?.nome
      if (resNome && resNome.toLowerCase().includes(squadFilter.toLowerCase())) return true
      return false
    })
  }, [operacoesRaw, squadFilter, teamMembers])

  // Group by grupo for board view
  const grouped = useMemo(() => {
    const groups: Record<string, Operacao[]> = {}
    for (const op of operacoes) {
      const key = op.grupo || 'SEM GRUPO'
      if (!groups[key]) groups[key] = []
      groups[key].push(op)
    }

    // Sort items within each group
    if (boardSort !== 'padrao') {
      for (const ops of Object.values(groups)) {
        ops.sort((a, b) => {
          switch (boardSort) {
            case 'data_evento': {
              const dA = a.data_evento || a.data_deadline || ''
              const dB = b.data_evento || b.data_deadline || ''
              if (!dA && !dB) return 0
              if (!dA) return 1
              if (!dB) return -1
              return dA.localeCompare(dB)
            }
            case 'data_adicionado': {
              const cA = a.created_at || ''
              const cB = b.created_at || ''
              return cB.localeCompare(cA) // mais recente primeiro
            }
            case 'empresa': {
              const eA = (a.cliente_nome || '').toLowerCase()
              const eB = (b.cliente_nome || '').toLowerCase()
              if (!eA && !eB) return 0
              if (!eA) return 1
              if (!eB) return -1
              return eA.localeCompare(eB)
            }
            default:
              return 0
          }
        })
      }
    }

    const specialOrder = ['VALIDAÇÃO', 'VALIDACAO', 'PROXIMOS EVENTOS']
    const endGroups = ['EVENTOS ENTREGUES', 'STAND BY', 'CANCELADOS']

    const entries = Object.entries(groups)
    entries.sort(([a], [b]) => {
      const aSpecial = specialOrder.findIndex(s => a.toUpperCase().includes(s))
      const bSpecial = specialOrder.findIndex(s => b.toUpperCase().includes(s))
      if (aSpecial >= 0 && bSpecial >= 0) return aSpecial - bSpecial
      if (aSpecial >= 0) return -1
      if (bSpecial >= 0) return 1
      const aEnd = endGroups.some(s => a.toUpperCase().includes(s))
      const bEnd = endGroups.some(s => b.toUpperCase().includes(s))
      if (aEnd && !bEnd) return 1
      if (!aEnd && bEnd) return -1
      return a.localeCompare(b)
    })

    return entries
  }, [operacoes, boardSort])

  function toggleGroup(group: string) {
    setCollapsedGroups(prev => {
      const next = new Set(prev)
      if (next.has(group)) next.delete(group)
      else next.add(group)
      return next
    })
  }

  function handleEdit(op: Operacao) {
    setEditingOperacao(op)
    setFormOpen(true)
  }

  function clearFilters() {
    setBusca('')
    setStatusFilters([])
    setResponsavelFilter('')
  }

  function toggleStatusFilter(s: StatusOperacao) {
    setStatusFilters(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    )
  }

  function handleQuadroChange(q: QuadroOperacao) {
    setQuadro(q)
    setStatusFilters([])
    setResponsavelFilter('')
    setBusca('')
    setCollapsedGroups(new Set())
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{quadroLabel}</h1>
          <p className="text-sm text-slate-500">Gestão de operações e projetos</p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="operacoes" />
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="mr-1 h-4 w-4" /> Importar
          </Button>
          <Button size="sm" onClick={() => { setEditingOperacao(null); setFormOpen(true) }}>
            <Plus className="mr-1 h-4 w-4" /> Nova Operação
          </Button>
          <div className="ml-2 flex rounded-md border">
            <Button
              variant={viewMode === 'board' ? 'default' : 'ghost'}
              size="sm"
              className="rounded-r-none"
              onClick={() => setViewMode('board')}
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'lista' ? 'default' : 'ghost'}
              size="sm"
              className="rounded-l-none"
              onClick={() => setViewMode('lista')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Fluxo Tabs */}
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
        {QUADRO_OPTIONS.map(q => (
          <button
            key={q.value}
            onClick={() => handleQuadroChange(q.value)}
            className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              quadro === q.value
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {STATS_CONFIG.map(({ key, label, icon: Icon, color }) => (
            <Card key={key}>
              <CardContent className="flex items-center gap-3 p-4">
                <Icon className={`h-8 w-8 ${color}`} />
                <div>
                  <p className="text-2xl font-bold">{stats[key] || 0}</p>
                  <p className="text-xs text-slate-500">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <Input
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar por nome, cliente, projeto..."
            className="max-w-md"
          />
        </div>
        <StatusMultiSelect
          options={statusOptions}
          selected={statusFilters}
          onToggle={toggleStatusFilter}
          onClear={() => setStatusFilters([])}
        />
        <Select value={responsavelFilter || 'all'} onValueChange={v => setResponsavelFilter(v === 'all' ? '' : v)}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Responsável" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {teamMembers.map(m => (
              <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={squadFilter || 'all'} onValueChange={v => setSquadFilter(v === 'all' ? '' : v)}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Squad" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos (Squad)</SelectItem>
            {teamMembers.map(m => (
              <SelectItem key={m.id} value={m.nome}>{m.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {viewMode === 'board' && (
          <Select value={boardSort} onValueChange={v => setBoardSort(v as BoardSort)}>
            <SelectTrigger className="w-44">
              <span className="flex items-center gap-1">
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                <SelectValue placeholder="Ordenar por" />
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="padrao">Ordem padrão</SelectItem>
              <SelectItem value="data_evento">Data do evento</SelectItem>
              <SelectItem value="data_adicionado">Data adicionada</SelectItem>
              <SelectItem value="empresa">Empresa (A-Z)</SelectItem>
            </SelectContent>
          </Select>
        )}
        {(busca || statusFilters.length > 0 || responsavelFilter) && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar</Button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      ) : viewMode === 'board' ? (
        <BoardView
          grouped={grouped}
          collapsedGroups={collapsedGroups}
          toggleGroup={toggleGroup}
          onNavigate={id => navigate(`/operacoes/${id}`)}
          onEdit={handleEdit}
          onStatusChange={(op, status) => {
            const resNome = teamMembers.find(m => m.id === op.responsavel_id)?.nome
            updateOperacao.mutate({ id: op.id, status, grupo: statusToGrupo(status, resNome) })
          }}
          teamMembers={teamMembers}
        />
      ) : (
        <ListView
          operacoes={operacoes}
          onNavigate={id => navigate(`/operacoes/${id}`)}
          onEdit={handleEdit}
          teamMembers={teamMembers}
        />
      )}

      {/* Dialogs */}
      <OperacaoForm
        open={formOpen}
        onOpenChange={open => { setFormOpen(open); if (!open) setEditingOperacao(null) }}
        operacao={editingOperacao}
        quadro={quadro}
      />
      <ImportarOperacoesDialog open={importOpen} onOpenChange={setImportOpen} quadro={quadro} />
    </div>
  )
}

// ---------- Board View ----------

function BoardView({
  grouped,
  collapsedGroups,
  toggleGroup,
  onNavigate,
  onEdit: _onEdit,
  onStatusChange: _onStatusChange,
  teamMembers,
}: {
  grouped: [string, Operacao[]][]
  collapsedGroups: Set<string>
  toggleGroup: (g: string) => void
  onNavigate: (id: string) => void
  onEdit: (op: Operacao) => void
  onStatusChange: (op: Operacao, status: StatusOperacao) => void
  teamMembers: { id: string; nome: string }[]
}) {
  if (grouped.length === 0) {
    return <div className="py-16 text-center text-slate-500">Nenhuma operação encontrada.</div>
  }

  const finishedStatuses = ['cancelado', 'entregue']

  return (
    <div className="space-y-4">
      {grouped.map(([grupo, ops]) => {
        const isCollapsed = collapsedGroups.has(grupo)
        const activeCount = ops.filter(o => !finishedStatuses.includes(o.status)).length

        return (
          <div key={grupo} className="rounded-lg border bg-white">
            <button
              onClick={() => toggleGroup(grupo)}
              className="flex w-full items-center gap-2 p-3 text-left hover:bg-slate-50"
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              <h3 className="text-sm font-bold text-slate-700">{grupo}</h3>
              <Badge variant="outline" className="text-xs">
                {activeCount} ativo{activeCount !== 1 ? 's' : ''} / {ops.length} total
              </Badge>
            </button>

            {!isCollapsed && (
              <div className="border-t px-3 pb-3">
                <div className="space-y-2 pt-2">
                  {ops.map(op => (
                    <OperacaoCard
                      key={op.id}
                      operacao={op}
                      onNavigate={onNavigate}
                      teamMembers={teamMembers}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ---------- Operacao Card ----------

function OperacaoCard({
  operacao,
  onNavigate,
  teamMembers,
}: {
  operacao: Operacao
  onNavigate: (id: string) => void
  teamMembers: { id: string; nome: string }[]
}) {
  const statusInfo = STATUS_OPERACAO_MAP[operacao.status]
  const today = new Date().toISOString().split('T')[0]
  const deadline = operacao.data_deadline || operacao.data_evento
  const finishedStatuses = ['cancelado', 'entregue']
  const isOverdue = deadline && deadline < today && !finishedStatuses.includes(operacao.status)
  const responsavelNome = teamMembers.find(m => m.id === operacao.responsavel_id)?.nome?.split(' ')[0]
  const tarefasCount = operacao.tarefas_count || 0
  const tarefasFeitas = operacao.tarefas_feitas || 0

  return (
    <div
      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition hover:bg-slate-50 ${isOverdue ? 'border-red-200 bg-red-50/30' : ''}`}
      onClick={() => onNavigate(operacao.id)}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-700">
          {operacao.cliente_nome && <span className="text-slate-500">{operacao.cliente_nome} | </span>}
          <span>{operacao.projeto_nome || operacao.nome}</span>
        </p>
        {operacao.equipe && (
          <p className="truncate text-xs text-slate-400">
            {Object.entries(operacao.equipe)
              .filter(([k, v]) => v && (v as string[]).length > 0 && (EQUIPE_FIELDS_VALIDOS as readonly string[]).includes(k))
              .map(([k, v]) => `${k}: ${(v as string[]).join(', ')}`)
              .join(' · ')}
          </p>
        )}
        {operacao.link_drive && (
          <a
            href={operacao.link_drive}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700 hover:underline mt-0.5"
          >
            <ExternalLink className="h-3 w-3" /> Drive
          </a>
        )}
      </div>

      {tarefasCount > 0 && (
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{tarefasFeitas}/{tarefasCount}</span>
        </div>
      )}

      {responsavelNome && <span className="shrink-0 text-xs text-slate-400">{responsavelNome}</span>}

      {statusInfo && (
        <Badge className={`${statusInfo.bg} ${statusInfo.color} shrink-0 border-0 text-xs`}>
          {statusInfo.label}
        </Badge>
      )}

      {deadline && (
        <span className={`shrink-0 text-xs ${isOverdue ? 'font-medium text-red-600' : 'text-slate-400'}`}>
          {new Date(deadline + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
        </span>
      )}
    </div>
  )
}

// ---------- Sorting Types ----------

type SortField = 'nome' | 'cliente' | 'atendimento' | 'status' | 'data' | 'extra'
type SortDir = 'asc' | 'desc'

function SortableHead({
  label,
  field,
  currentField,
  currentDir,
  onSort,
}: {
  label: string
  field: SortField
  currentField: SortField | null
  currentDir: SortDir
  onSort: (field: SortField) => void
}) {
  const isActive = currentField === field
  return (
    <TableHead>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="flex items-center gap-1 text-left hover:text-slate-900 transition-colors"
      >
        {label}
        {isActive ? (
          currentDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 text-slate-300" />
        )}
      </button>
    </TableHead>
  )
}

// ---------- List View ----------

function ListView({
  operacoes,
  onNavigate,
  onEdit: _onEdit,
  teamMembers,
}: {
  operacoes: Operacao[]
  onNavigate: (id: string) => void
  onEdit: (op: Operacao) => void
  teamMembers: { id: string; nome: string }[]
}) {
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  const finishedStatuses = ['cancelado', 'entregue']

  const getResponsavelNome = (op: Operacao) => teamMembers.find(m => m.id === op.responsavel_id)?.nome || ''

  const sortedOperacoes = useMemo(() => {
    if (!sortField) return operacoes

    const sorted = [...operacoes].sort((a, b) => {
      let valA = ''
      let valB = ''

      switch (sortField) {
        case 'nome':
          valA = (a.projeto_nome || a.nome).toLowerCase()
          valB = (b.projeto_nome || b.nome).toLowerCase()
          break
        case 'cliente':
          valA = (a.cliente_nome || '').toLowerCase()
          valB = (b.cliente_nome || '').toLowerCase()
          break
        case 'atendimento':
          valA = getResponsavelNome(a).toLowerCase()
          valB = getResponsavelNome(b).toLowerCase()
          break
        case 'status': {
          const labelA = STATUS_OPERACAO_MAP[a.status]?.label || ''
          const labelB = STATUS_OPERACAO_MAP[b.status]?.label || ''
          valA = labelA.toLowerCase()
          valB = labelB.toLowerCase()
          break
        }
        case 'data':
          valA = a.data_evento || ''
          valB = b.data_evento || ''
          break
        case 'extra':
          valA = (a.id_evento || '').toLowerCase()
          valB = (b.id_evento || '').toLowerCase()
          break
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1
      if (valA > valB) return sortDir === 'asc' ? 1 : -1
      return 0
    })

    return sorted
  }, [operacoes, sortField, sortDir, teamMembers])

  if (operacoes.length === 0) {
    return <div className="py-16 text-center text-slate-500">Nenhuma operação encontrada.</div>
  }

  return (
    <div className="rounded-lg border bg-white">
      <Table>
        <TableHeader>
          <TableRow>
            <SortableHead label="Nome" field="nome" currentField={sortField} currentDir={sortDir} onSort={handleSort} />
            <SortableHead label="Cliente" field="cliente" currentField={sortField} currentDir={sortDir} onSort={handleSort} />
            <SortableHead label="Responsável" field="atendimento" currentField={sortField} currentDir={sortDir} onSort={handleSort} />
            <SortableHead label="Status" field="status" currentField={sortField} currentDir={sortDir} onSort={handleSort} />
            <SortableHead label="Data Evento" field="data" currentField={sortField} currentDir={sortDir} onSort={handleSort} />
            <SortableHead label="Tarefas" field="extra" currentField={sortField} currentDir={sortDir} onSort={handleSort} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedOperacoes.map(op => {
            const statusInfo = STATUS_OPERACAO_MAP[op.status]
            const responsavelNome = teamMembers.find(m => m.id === op.responsavel_id)?.nome || '-'
            const today = new Date().toISOString().split('T')[0]
            const deadline = op.data_deadline || op.data_evento
            const isOverdue = deadline && deadline < today && !finishedStatuses.includes(op.status)
            const tarefasCount = op.tarefas_count || 0
            const tarefasFeitas = op.tarefas_feitas || 0

            return (
              <TableRow key={op.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onNavigate(op.id)}>
                <TableCell className="max-w-xs">
                  <p className="truncate text-sm font-medium">{op.projeto_nome || op.nome}</p>
                </TableCell>
                <TableCell className="text-sm">{op.cliente_nome || '-'}</TableCell>
                <TableCell className="text-sm">{responsavelNome}</TableCell>
                <TableCell>
                  {statusInfo && (
                    <Badge className={`${statusInfo.bg} ${statusInfo.color} border-0 text-xs`}>
                      {statusInfo.label}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className={`text-sm ${isOverdue ? 'font-medium text-red-600' : ''}`}>
                  {op.data_evento ? new Date(op.data_evento + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}
                </TableCell>
                <TableCell className="text-sm">
                  {tarefasCount > 0 ? `${tarefasFeitas}/${tarefasCount}` : '-'}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
