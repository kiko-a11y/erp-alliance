import { useState, useMemo, useEffect, useRef, useCallback, Fragment } from 'react'
import {
  Loader2,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  PieChart,
  ChevronDown,
  ChevronUp,
  GripVertical,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatBRL, formatCNPJ, formatCPF } from '@/lib/formatters'
import HelpButton from '@/components/HelpButton'
import {
  useBusinessUnitsSelect,
  useProjetosSelect,
  useSearchFornecedores,
  STATUS_LABELS,
  STATUS_COLORS,
} from '@/modules/contas-a-pagar/useContasPagar'
import {
  useBiPagamentos,
  useBiTotals,
  useGrupoNamesSelect,
  useSubgrupoNamesSelect,
  useClientesSelectBI,
  useAnosDisponiveis,
  type BiPagamentosFilters,
  type BiPagamentoRow,
} from './useBiPagamentos'

const PAGE_SIZE = 25

const MESES = [
  { value: '01', label: 'Jan' },
  { value: '02', label: 'Fev' },
  { value: '03', label: 'Mar' },
  { value: '04', label: 'Abr' },
  { value: '05', label: 'Mai' },
  { value: '06', label: 'Jun' },
  { value: '07', label: 'Jul' },
  { value: '08', label: 'Ago' },
  { value: '09', label: 'Set' },
  { value: '10', label: 'Out' },
  { value: '11', label: 'Nov' },
  { value: '12', label: 'Dez' },
]

function getMesLabel(m?: string): string {
  if (!m) return '-'
  return MESES.find((me) => me.value === m)?.label ?? m
}

function parseCompetencia(comp?: string): { mes: string; ano: string } {
  if (!comp) return { mes: '-', ano: '-' }
  const [y, m] = comp.split('-')
  return { mes: getMesLabel(m), ano: y || '-' }
}

// ---------- Column definitions ----------

type ColumnKey = 'bu' | 'cliente' | 'projeto' | 'fornecedor' | 'cnpj' | 'grupo' | 'subgrupo' | 'valor' | 'mes' | 'ano' | 'programado_por'

type SortField = 'data' | 'valor' | 'fornecedor' | 'projeto' | 'bu' | 'grupo' | 'competencia'

interface ColumnDef {
  key: ColumnKey
  label: string
  sortField?: SortField
  minWidth: number
  defaultWidth: number
}

const ALL_COLUMNS: ColumnDef[] = [
  { key: 'bu', label: 'BU', sortField: 'bu', minWidth: 80, defaultWidth: 120 },
  { key: 'cliente', label: 'Cliente', minWidth: 100, defaultWidth: 150 },
  { key: 'projeto', label: 'Projeto', sortField: 'projeto', minWidth: 120, defaultWidth: 180 },
  { key: 'fornecedor', label: 'Fornecedor', sortField: 'fornecedor', minWidth: 120, defaultWidth: 180 },
  { key: 'cnpj', label: 'CNPJ/CPF', minWidth: 130, defaultWidth: 160 },
  { key: 'grupo', label: 'Grupo', sortField: 'grupo', minWidth: 80, defaultWidth: 140 },
  { key: 'subgrupo', label: 'Subgrupo', minWidth: 80, defaultWidth: 140 },
  { key: 'valor', label: 'Valor', sortField: 'valor', minWidth: 100, defaultWidth: 130 },
  { key: 'mes', label: 'Mes', sortField: 'competencia', minWidth: 50, defaultWidth: 70 },
  { key: 'ano', label: 'Ano', minWidth: 50, defaultWidth: 70 },
  { key: 'programado_por', label: 'Programado por', minWidth: 100, defaultWidth: 140 },
]

const DEFAULT_COLUMN_ORDER: ColumnKey[] = ALL_COLUMNS.map((c) => c.key)

function getColumnDef(key: ColumnKey): ColumnDef {
  return ALL_COLUMNS.find((c) => c.key === key)!
}

function getCellContent(row: BiPagamentoRow, key: ColumnKey): React.ReactNode {
  switch (key) {
    case 'bu':
      return <span className="text-slate-600">{row.business_units?.nome || '-'}</span>
    case 'cliente':
      return <span className="text-slate-600">{row.projetos?.clientes?.razao_social || 'Interno'}</span>
    case 'projeto':
      return <span className="text-slate-700">{row.projetos?.nome || (row.plano_contas_admin ? `${row.plano_contas_admin.codigo} - ${row.plano_contas_admin.nome}` : '-')}</span>
    case 'fornecedor':
      return <span className="font-medium text-slate-700">{row.fornecedores?.razao_social || '-'}</span>
    case 'cnpj':
      return (
        <span className="text-xs font-mono text-slate-500">
          {row.fornecedores?.cnpj
            ? formatCNPJ(row.fornecedores.cnpj)
            : row.fornecedores?.cpf
              ? formatCPF(row.fornecedores.cpf)
              : '-'}
        </span>
      )
    case 'grupo':
      return <span className="text-slate-600">{row.projeto_subgrupos?.projeto_grupos?.nome || '-'}</span>
    case 'subgrupo':
      return <span className="text-slate-500">{row.projeto_subgrupos?.nome || '-'}</span>
    case 'valor':
      return <span className="font-mono font-medium text-slate-800 text-right block">{formatBRL(row.valor)}</span>
    case 'mes': {
      const { mes } = parseCompetencia(row.projetos?.competencia)
      return <span className="text-slate-600">{mes}</span>
    }
    case 'ano': {
      const { ano } = parseCompetencia(row.projetos?.competencia)
      return <span className="text-slate-600">{ano}</span>
    }
    case 'programado_por':
      return <span className="text-slate-600">{row.users?.nome || '-'}</span>
    default:
      return '-'
  }
}

// ---------- Sort header (unused – sort integrated into draggable headers) ----------

// ---------- Expanded row ----------

function ExpandedRow({ row, colSpan }: { row: BiPagamentoRow; colSpan: number }) {
  return (
    <tr className="bg-slate-50/80">
      <td colSpan={colSpan} className="px-5 py-3">
        <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <span className="text-slate-400 text-xs">Descricao</span>
            <p className="text-slate-700">{row.descricao || '-'}</p>
          </div>
          <div>
            <span className="text-slate-400 text-xs">Status</span>
            <div className="mt-0.5">
              <Badge variant={(STATUS_COLORS[row.status] || 'secondary') as 'warning' | 'info' | 'success' | 'secondary'}>
                {STATUS_LABELS[row.status] || row.status}
              </Badge>
            </div>
          </div>
          <div>
            <span className="text-slate-400 text-xs">Valor Pago</span>
            <p className="font-mono text-slate-700">{formatBRL(row.valor_pago)}</p>
          </div>
          <div>
            <span className="text-slate-400 text-xs">Data Pagamento</span>
            <p className="text-slate-700">
              {row.data_pagamento_desejada
                ? new Date(row.data_pagamento_desejada + 'T12:00:00').toLocaleDateString('pt-BR')
                : '-'}
            </p>
          </div>
          <div>
            <span className="text-slate-400 text-xs">Forma Pagamento</span>
            <p className="text-slate-700">{row.forma_pagamento || '-'}</p>
          </div>
          {row.numero_programacao && (
            <div>
              <span className="text-slate-400 text-xs">Nº Programacao</span>
              <p className="text-slate-700">{row.numero_programacao}</p>
            </div>
          )}
        </div>
      </td>
    </tr>
  )
}

// ---------- Main component ----------

export default function BiPagamentosPage() {
  // Filtros
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [buFiltro, setBuFiltro] = useState('')
  const [clienteFiltro, setClienteFiltro] = useState('')
  const [projetoFiltro, setProjetoFiltro] = useState('')
  const [fornecedorId, setFornecedorId] = useState('')
  const [fornecedorLabel, setFornecedorLabel] = useState('')
  const [fornecedorSearch, setFornecedorSearch] = useState('')
  const [fornecedorSearchDebounced, setFornecedorSearchDebounced] = useState('')
  const [showFornecedorDropdown, setShowFornecedorDropdown] = useState(false)
  const [grupoNome, setGrupoNome] = useState('')
  const [subgrupoNome, setSubgrupoNome] = useState('')
  const [mes, setMes] = useState('')
  const [ano, setAno] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [sortField, setSortField] = useState<string>('data')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // Column order & widths
  const [columnOrder, setColumnOrder] = useState<ColumnKey[]>(DEFAULT_COLUMN_ORDER)
  const [columnWidths, setColumnWidths] = useState<Record<ColumnKey, number>>(() => {
    const w: Record<string, number> = {}
    ALL_COLUMNS.forEach((c) => { w[c.key] = c.defaultWidth })
    return w as Record<ColumnKey, number>
  })

  const fornecedorRef = useRef<HTMLDivElement>(null)

  // Drag state for column reorder
  const [dragCol, setDragCol] = useState<ColumnKey | null>(null)
  const [dragOverCol, setDragOverCol] = useState<ColumnKey | null>(null)

  // Resize state
  const resizeRef = useRef<{ col: ColumnKey; startX: number; startWidth: number } | null>(null)

  const handleResizeStart = useCallback((col: ColumnKey, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    resizeRef.current = { col, startX: e.clientX, startWidth: columnWidths[col] }

    const onMouseMove = (ev: MouseEvent) => {
      if (!resizeRef.current) return
      const diff = ev.clientX - resizeRef.current.startX
      const colDef = getColumnDef(resizeRef.current.col)
      const newWidth = Math.max(colDef.minWidth, resizeRef.current.startWidth + diff)
      setColumnWidths((prev) => ({ ...prev, [resizeRef.current!.col]: newWidth }))
    }

    const onMouseUp = () => {
      resizeRef.current = null
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }, [columnWidths])

  // Debounce busca
  useEffect(() => {
    const t = setTimeout(() => setBuscaDebounced(busca), 400)
    return () => clearTimeout(t)
  }, [busca])

  // Debounce fornecedor search
  useEffect(() => {
    const t = setTimeout(() => setFornecedorSearchDebounced(fornecedorSearch), 400)
    return () => clearTimeout(t)
  }, [fornecedorSearch])

  // Fechar dropdown fornecedor ao clicar fora
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (fornecedorRef.current && !fornecedorRef.current.contains(e.target as Node)) {
        setShowFornecedorDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Reset subgrupo ao mudar grupo
  useEffect(() => {
    setSubgrupoNome('')
  }, [grupoNome])

  // Filters
  const filters: BiPagamentosFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      bu_id: buFiltro || undefined,
      cliente_id: clienteFiltro || undefined,
      projeto_id: projetoFiltro || undefined,
      fornecedor_id: fornecedorId || undefined,
      grupo_nome: grupoNome || undefined,
      subgrupo_nome: subgrupoNome || undefined,
      mes: mes || undefined,
      ano: ano || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
      sortField: sortField || undefined,
      sortDirection,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, buFiltro, clienteFiltro, projetoFiltro, fornecedorId, grupoNome, subgrupoNome, mes, ano, dataInicio, dataFim, sortField, sortDirection, page]
  )

  const totalsFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      bu_id: buFiltro || undefined,
      cliente_id: clienteFiltro || undefined,
      projeto_id: projetoFiltro || undefined,
      fornecedor_id: fornecedorId || undefined,
      grupo_nome: grupoNome || undefined,
      subgrupo_nome: subgrupoNome || undefined,
      mes: mes || undefined,
      ano: ano || undefined,
      data_inicio: dataInicio || undefined,
      data_fim: dataFim || undefined,
    }),
    [buscaDebounced, buFiltro, clienteFiltro, projetoFiltro, fornecedorId, grupoNome, subgrupoNome, mes, ano, dataInicio, dataFim]
  )

  // Data
  const { data, isLoading } = useBiPagamentos(filters)
  const { data: totals } = useBiTotals(totalsFilters)
  const { data: businessUnits } = useBusinessUnitsSelect()
  const { data: projetos } = useProjetosSelect()
  const { data: clientes } = useClientesSelectBI()
  const { data: grupoNames } = useGrupoNamesSelect()
  const { data: subgrupoNames } = useSubgrupoNamesSelect(grupoNome || undefined)
  const { data: anosDisponiveis } = useAnosDisponiveis()
  const { data: fornecedorResults } = useSearchFornecedores(fornecedorSearchDebounced)

  const rows = data?.data ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / PAGE_SIZE)

  const temFiltros = buFiltro || clienteFiltro || projetoFiltro || fornecedorId || grupoNome || subgrupoNome || mes || ano || dataInicio || dataFim || busca

  function limparFiltros() {
    setBusca('')
    setBuscaDebounced('')
    setBuFiltro('')
    setClienteFiltro('')
    setProjetoFiltro('')
    setFornecedorId('')
    setFornecedorLabel('')
    setFornecedorSearch('')
    setGrupoNome('')
    setSubgrupoNome('')
    setMes('')
    setAno('')
    setDataInicio('')
    setDataFim('')
    setPage(1)
  }

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
    setPage(1)
  }

  function selectFornecedor(f: { id: string; razao_social: string }) {
    setFornecedorId(f.id)
    setFornecedorLabel(f.razao_social)
    setFornecedorSearch('')
    setShowFornecedorDropdown(false)
    setPage(1)
  }

  function clearFornecedor() {
    setFornecedorId('')
    setFornecedorLabel('')
    setFornecedorSearch('')
    setPage(1)
  }

  // Drag & drop column reorder handlers
  function handleDragStart(col: ColumnKey) {
    setDragCol(col)
  }

  function handleDragOver(col: ColumnKey, e: React.DragEvent) {
    e.preventDefault()
    if (dragCol && col !== dragCol) {
      setDragOverCol(col)
    }
  }

  function handleDrop(targetCol: ColumnKey) {
    if (!dragCol || dragCol === targetCol) {
      setDragCol(null)
      setDragOverCol(null)
      return
    }
    setColumnOrder((prev) => {
      const next = [...prev]
      const fromIdx = next.indexOf(dragCol)
      const toIdx = next.indexOf(targetCol)
      next.splice(fromIdx, 1)
      next.splice(toIdx, 0, dragCol)
      return next
    })
    setDragCol(null)
    setDragOverCol(null)
  }

  function handleDragEnd() {
    setDragCol(null)
    setDragOverCol(null)
  }

  function toggleRow(id: string) {
    setExpandedId((prev) => (prev === id ? null : id))
  }

  // +1 for the expand/collapse indicator column
  const totalColSpan = columnOrder.length + 1

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <PieChart className="h-5 w-5 text-slate-600" />
            <h1 className="text-2xl font-bold text-slate-800">BI Pagamentos</h1>
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            {totalCount} pagamento{totalCount !== 1 ? 's' : ''} aprovado{totalCount !== 1 ? 's' : ''}
          </p>
        </div>
        <HelpButton pageId="bi-pagamentos" />
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={busca}
          onChange={(e) => { setBusca(e.target.value); setPage(1) }}
          placeholder="Buscar por fornecedor, CNPJ, descricao, numero programacao..."
          className="pl-9"
        />
        {busca && (
          <button
            onClick={() => { setBusca(''); setBuscaDebounced(''); setPage(1) }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-end gap-3">
        {/* BU */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">BU</label>
          <Select value={buFiltro || '_all'} onValueChange={(v) => { setBuFiltro(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todas</SelectItem>
              {businessUnits?.map((bu) => (
                <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Cliente */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">Cliente</label>
          <Select value={clienteFiltro || '_all'} onValueChange={(v) => { setClienteFiltro(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              {clientes?.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.razao_social}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Projeto */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">Projeto</label>
          <Select value={projetoFiltro || '_all'} onValueChange={(v) => { setProjetoFiltro(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              {projetos?.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Fornecedor autocomplete */}
        <div className="space-y-1" ref={fornecedorRef}>
          <label className="text-xs font-medium text-slate-500">Fornecedor</label>
          <div className="relative">
            {fornecedorId ? (
              <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
                <span className="truncate max-w-[150px]">{fornecedorLabel}</span>
                <button onClick={clearFornecedor} className="text-slate-400 hover:text-slate-600">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Input
                value={fornecedorSearch}
                onChange={(e) => { setFornecedorSearch(e.target.value); setShowFornecedorDropdown(true) }}
                onFocus={() => fornecedorSearch.length >= 2 && setShowFornecedorDropdown(true)}
                placeholder="Digitar nome..."
                className="w-[180px]"
              />
            )}
            {showFornecedorDropdown && fornecedorSearchDebounced.length >= 2 && fornecedorResults && (
              <div className="absolute z-50 mt-1 w-[280px] rounded-md border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto">
                {fornecedorResults.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-slate-500">Nenhum encontrado</div>
                ) : (
                  fornecedorResults.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => selectFornecedor(f)}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 text-sm border-b border-slate-100 last:border-0"
                    >
                      <div className="font-medium text-slate-700">{f.razao_social}</div>
                      {f.cnpj && <div className="text-xs text-slate-400">{formatCNPJ(f.cnpj)}</div>}
                      {f.cpf && <div className="text-xs text-slate-400">{formatCPF(f.cpf)}</div>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Grupo */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">Grupo</label>
          <Select value={grupoNome || '_all'} onValueChange={(v) => { setGrupoNome(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              {grupoNames?.map((nome) => (
                <SelectItem key={nome} value={nome}>{nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Subgrupo */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">Subgrupo</label>
          <Select value={subgrupoNome || '_all'} onValueChange={(v) => { setSubgrupoNome(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              {subgrupoNames?.map((nome) => (
                <SelectItem key={nome} value={nome}>{nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Mes */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">Mes</label>
          <Select value={mes || '_all'} onValueChange={(v) => { setMes(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              {MESES.map((m) => (
                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Ano */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500">Ano</label>
          <Select value={ano || '_all'} onValueChange={(v) => { setAno(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              {anosDisponiveis?.map((a) => (
                <SelectItem key={a} value={a}>{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Limpar */}
        {temFiltros && (
          <Button variant="ghost" size="sm" onClick={limparFiltros} className="text-slate-500">
            <X className="h-4 w-4" />
            Limpar
          </Button>
        )}
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="bg-slate-800 text-white">
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide opacity-70">Total Valor</p>
            <p className="text-2xl font-bold font-mono mt-1">{formatBRL(totals?.totalValor ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wide">Total Pago</p>
            <p className="text-xl font-bold font-mono text-emerald-700 mt-1">{formatBRL(totals?.totalPago ?? 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wide">Pagamentos</p>
            <p className="text-xl font-bold text-slate-800 mt-1">{totals?.count ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabela */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
          Nenhum pagamento aprovado encontrado com os filtros selecionados.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm" style={{ tableLayout: 'fixed' }}>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {/* Expand indicator column */}
                <th className="w-8 px-1 py-2" />
                {columnOrder.map((colKey) => {
                  const col = getColumnDef(colKey)
                  const isDragOver = dragOverCol === colKey
                  return (
                    <th
                      key={colKey}
                      draggable
                      onDragStart={() => handleDragStart(colKey)}
                      onDragOver={(e) => handleDragOver(colKey, e)}
                      onDrop={() => handleDrop(colKey)}
                      onDragEnd={handleDragEnd}
                      className={`relative px-3 py-2 text-left font-medium text-slate-600 whitespace-nowrap select-none ${
                        col.sortField ? 'cursor-pointer hover:text-slate-900' : ''
                      } ${isDragOver ? 'bg-blue-50' : ''} ${dragCol === colKey ? 'opacity-50' : ''}`}
                      style={{ width: columnWidths[colKey] }}
                      onClick={() => col.sortField && handleSort(col.sortField)}
                    >
                      <span className="inline-flex items-center gap-1">
                        <GripVertical className="h-3 w-3 text-slate-300 shrink-0 cursor-grab" />
                        {col.label}
                        {col.sortField && (
                          sortField === col.sortField ? (
                            sortDirection === 'asc' ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : (
                              <ArrowDown className="h-3 w-3" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-30" />
                          )
                        )}
                      </span>
                      {/* Resize handle */}
                      <div
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-blue-400/40"
                        onMouseDown={(e) => handleResizeStart(colKey, e)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isExpanded = expandedId === row.id
                return (
                  <Fragment key={row.id}>
                    <tr
                      onClick={() => toggleRow(row.id)}
                      className={`border-b border-slate-100 last:border-0 hover:bg-slate-50 cursor-pointer ${isExpanded ? 'bg-slate-50' : ''}`}
                    >
                      <td className="w-8 px-1 py-2 text-center text-slate-400">
                        {isExpanded ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />}
                      </td>
                      {columnOrder.map((colKey) => (
                        <td
                          key={colKey}
                          className="px-3 py-2 whitespace-nowrap overflow-hidden text-ellipsis"
                          style={{ width: columnWidths[colKey], maxWidth: columnWidths[colKey] }}
                        >
                          {getCellContent(row, colKey)}
                        </td>
                      ))}
                    </tr>
                    {isExpanded && <ExpandedRow row={row} colSpan={totalColSpan} />}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Paginacao */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">
            Pagina {page} de {totalPages} ({totalCount} resultados)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Proxima
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
