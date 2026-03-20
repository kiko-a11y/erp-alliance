import { useState, useMemo, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import HelpButton from '@/components/HelpButton'
import {
  Search,
  Plus,
  Receipt,
  FileText,
  AlertTriangle,
  DollarSign,
  Download,
  MoreHorizontal,
  Check,
  X,
  Upload,
  CreditCard,
  CheckCircle2,
  Clock,
  Eye,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  PackagePlus,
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'

import {
  useNFsEmitidas,
  useNFsRecebidas,
  useFiscalTotais,
  useUpdateNFRecebida,
  useDeleteNFRecebida,
  getFiscalFileUrl,
  type FiscalFilters,
} from './useFiscal'
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import NFEmitidaDialog from './NFEmitidaDialog'
import NFRecebidaDialog from './NFRecebidaDialog'
import { BulkImportDialog } from './BulkImportDialog'
import { ProgramarPagamentoNFDialog } from './ProgramarPagamentoNFDialog'
import type { NotaFiscalRecebida } from '@/types'
import { QiveConfigPanel } from './QiveConfigPanel'

// ---------- Config ----------

const PAGE_SIZE = 20

type TabId = 'emitidas' | 'recebidas' | 'qive'

// Gera competencias recentes (ultimos 12 meses)
function getCompetencias(): string[] {
  const meses: string[] = []
  const now = new Date()
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    meses.push(`${d.getFullYear()}-${mm}`)
  }
  return meses
}

function formatCompetencia(comp: string): string {
  const [year, month] = comp.split('-')
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  return `${meses[parseInt(month, 10) - 1]}/${year}`
}

// ---------- Main Page ----------

export default function FiscalPage() {
  const [activeTab, setActiveTab] = useState<TabId>('recebidas')
  const [competencia, setCompetencia] = useState<string>('')
  const [buId, setBuId] = useState<string>('')
  const [empresaId, setEmpresaId] = useState<string>('')

  const { data: bus } = useBusinessUnitsSelect()
  const { data: empresas } = useEmpresasSelect()
  const { data: totais, isLoading: loadingTotais } = useFiscalTotais(
    competencia && competencia !== 'todos' ? competencia : undefined,
    buId && buId !== 'todos' ? buId : undefined
  )
  const competencias = useMemo(() => getCompetencias(), [])

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'recebidas', label: 'Inbox NFs Recebidas' },
    { id: 'emitidas', label: 'NFs Emitidas' },
    { id: 'qive', label: 'Qive / Captura Automática' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Fiscal / NF-e</h1>
          <p className="text-sm text-slate-500">
            Controle de notas fiscais emitidas e recebidas
          </p>
        </div>
        <div className="flex items-center gap-3">
          <HelpButton pageId="fiscal" />
          <Select value={competencia} onValueChange={setCompetencia}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Competencia" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas</SelectItem>
              {competencias.map((c) => (
                <SelectItem key={c} value={c}>
                  {formatCompetencia(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {bus && bus.length > 1 && (
            <Select value={buId} onValueChange={setBuId}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="BU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas BUs</SelectItem>
                {bus.map((b: { id: string; nome: string }) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {empresas && empresas.length > 1 && (
            <Select value={empresaId} onValueChange={setEmpresaId}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Empresa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas empresas</SelectItem>
                {empresas.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.razao_social}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Novas (Pendentes)</p>
            </div>
            {loadingTotais ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <p className="text-lg font-bold text-amber-700">
                {totais?.nfsPendentes ?? 0}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
                <Clock className="h-4 w-4 text-blue-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Programadas</p>
            </div>
            {loadingTotais ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <p className="text-lg font-bold text-blue-700">
                {totais?.nfsProgramadas ?? 0}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
                <Receipt className="h-4 w-4 text-blue-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Total Emitido</p>
            </div>
            {loadingTotais ? (
              <Skeleton className="h-7 w-32" />
            ) : (
              <p className="text-lg font-bold text-blue-700">
                {formatBRL(totais?.totalEmitido ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50">
                <DollarSign className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-xs font-medium text-slate-500">Total Recebido (Validado)</p>
            </div>
            {loadingTotais ? (
              <Skeleton className="h-7 w-32" />
            ) : (
              <p className="text-lg font-bold text-emerald-700">
                {formatBRL(totais?.totalRecebido ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <div className="flex gap-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'pb-3 text-sm font-medium transition-colors',
                activeTab === tab.id
                  ? 'border-b-2 border-blue-600 text-blue-600'
                  : 'text-slate-500 hover:text-slate-700'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      {activeTab === 'emitidas' && (
        <NFsEmitidasTab competencia={competencia} buId={buId} empresaId={empresaId} />
      )}
      {activeTab === 'recebidas' && (
        <NFsRecebidasTab competencia={competencia} buId={buId} empresaId={empresaId} />
      )}
      {activeTab === 'qive' && <QiveConfigPanel />}
    </div>
  )
}

// ============================================================
// Tab: NFs Emitidas
// ============================================================

const STATUS_NF_EMITIDA: Record<string, { label: string; variant: 'success' | 'destructive' }> = {
  emitida: { label: 'Emitida', variant: 'success' },
  cancelada: { label: 'Cancelada', variant: 'destructive' },
}

const TIPO_NF_VARIANT: Record<string, 'default' | 'secondary'> = {
  'NFS-e': 'default',
  'NF-e': 'secondary',
}

function NFsEmitidasTab({ competencia, buId, empresaId }: { competencia: string; buId: string; empresaId: string }) {
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<string>('todos')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const filters: FiscalFilters = useMemo(
    () => ({
      busca: buscaDebounced,
      competencia: competencia && competencia !== 'todos' ? competencia : undefined,
      bu_id: buId && buId !== 'todos' ? buId : undefined,
      empresa_id: empresaId && empresaId !== 'todos' ? empresaId : undefined,
      status: statusFiltro !== 'todos' ? statusFiltro : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, competencia, buId, empresaId, statusFiltro, page]
  )

  const { data, isLoading } = useNFsEmitidas(filters)
  const totalPages = Math.ceil((data?.count ?? 0) / PAGE_SIZE)

  function handleBuscaChange(value: string) {
    setBusca(value)
    setPage(1)
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => setBuscaDebounced(value), 300)
  }

  const handleDownloadFile = useCallback(async (path: string, filename: string) => {
    try {
      const url = await getFiscalFileUrl(path)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.target = '_blank'
      a.click()
    } catch {
      alert('Erro ao gerar link do arquivo')
    }
  }, [])

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por numero ou obs..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-3">
          <Select value={statusFiltro} onValueChange={(v) => { setStatusFiltro(v); setPage(1) }}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="emitida">Emitida</SelectItem>
              <SelectItem value="cancelada">Cancelada</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Registrar NF Emitida
          </Button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : data && data.data.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Numero</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Competencia</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Projeto</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.data.map((nf) => (
              <TableRow key={nf.id}>
                <TableCell className="font-mono font-medium text-slate-700">
                  {nf.numero_nf}
                  {nf.serie && nf.serie !== '1' && (
                    <span className="text-xs text-slate-400 ml-1">/{nf.serie}</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={TIPO_NF_VARIANT[nf.tipo] || 'default'}>
                    {nf.tipo}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-mono text-emerald-600">
                  {formatBRL(nf.valor)}
                </TableCell>
                <TableCell className="text-slate-600">
                  {nf.data_emissao
                    ? new Date(nf.data_emissao + 'T00:00:00').toLocaleDateString('pt-BR')
                    : '-'}
                </TableCell>
                <TableCell className="text-slate-600">
                  {nf.competencia ? formatCompetencia(nf.competencia) : '-'}
                </TableCell>
                <TableCell className="text-slate-600 max-w-[160px] truncate">
                  {nf.clientes?.razao_social ?? '-'}
                </TableCell>
                <TableCell className="text-slate-600 max-w-[140px] truncate">
                  {nf.projetos?.nome ?? '-'}
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_NF_EMITIDA[nf.status]?.variant || 'default'}>
                    {STATUS_NF_EMITIDA[nf.status]?.label || nf.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {nf.pdf_url && (
                        <DropdownMenuItem onClick={() => handleDownloadFile(nf.pdf_url!, `NF_${nf.numero_nf}.pdf`)}>
                          <Download className="h-4 w-4 mr-2" />
                          Baixar PDF
                        </DropdownMenuItem>
                      )}
                      {nf.xml_url && (
                        <DropdownMenuItem onClick={() => handleDownloadFile(nf.xml_url!, `NF_${nf.numero_nf}.xml`)}>
                          <FileText className="h-4 w-4 mr-2" />
                          Baixar XML
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="py-12 text-center text-sm text-slate-500">
          Nenhuma NF emitida encontrada.
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            {data?.count ?? 0} registro(s) — Pagina {page} de {totalPages}
          </p>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Proximo
            </Button>
          </div>
        </div>
      )}

      {/* Dialog */}
      <NFEmitidaDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}

// ============================================================
// Tab: NFs Recebidas (INBOX)
// ============================================================

const STATUS_NF_RECEBIDA: Record<string, { label: string; variant: 'warning' | 'success' | 'destructive' | 'default' }> = {
  pendente: { label: 'Nova', variant: 'warning' },
  programada: { label: 'Programada', variant: 'default' },
  validada: { label: 'Validada', variant: 'success' },
  rejeitada: { label: 'Rejeitada', variant: 'destructive' },
}

// ---------- Etiquetas ----------

const ETIQUETAS: Record<string, { label: string; color: string; bg: string }> = {
  'A PAGAR':       { label: 'A PAGAR',       color: 'text-red-700',    bg: 'bg-red-100' },
  'CONFERÊNCIA':   { label: 'CONFERÊNCIA',   color: 'text-indigo-700', bg: 'bg-indigo-100' },
  'DEVOLUÇÃO':     { label: 'DEVOLUÇÃO',     color: 'text-orange-700', bg: 'bg-orange-100' },
  'PAGO':          { label: 'PAGO',          color: 'text-teal-700',   bg: 'bg-teal-100' },
  'RECEBIDA':      { label: 'RECEBIDA',      color: 'text-yellow-700', bg: 'bg-yellow-100' },
  'REVENDA':       { label: 'REVENDA',       color: 'text-amber-700',  bg: 'bg-amber-100' },
  'USO E CONSUMO': { label: 'USO E CONSUMO', color: 'text-green-700',  bg: 'bg-green-100' },
}

function NFsRecebidasTab({ competencia, buId, empresaId }: { competencia: string; buId: string; empresaId: string }) {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<string>('todos')
  const [tipoNfFiltro, setTipoNfFiltro] = useState<string>('todos')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [bulkImportOpen, setBulkImportOpen] = useState(false)
  const [programarNF, setProgramarNF] = useState<NotaFiscalRecebida | null>(null)
  const [detalheNF, setDetalheNF] = useState<NotaFiscalRecebida | null>(null)
  const [sortColumn, setSortColumn] = useState<string | null>('data')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const updateNF = useUpdateNFRecebida()
  const deleteNF = useDeleteNFRecebida()

  const filters: FiscalFilters = useMemo(
    () => ({
      busca: buscaDebounced,
      competencia: competencia && competencia !== 'todos' ? competencia : undefined,
      bu_id: buId && buId !== 'todos' ? buId : undefined,
      empresa_id: empresaId && empresaId !== 'todos' ? empresaId : undefined,
      status: statusFiltro !== 'todos' ? statusFiltro : undefined,
      tipo_nf: tipoNfFiltro !== 'todos' ? tipoNfFiltro : undefined,
      page,
      pageSize: PAGE_SIZE,
      sortColumn: sortColumn || undefined,
      sortDirection: sortDirection,
    }),
    [buscaDebounced, competencia, buId, empresaId, statusFiltro, tipoNfFiltro, page, sortColumn, sortDirection]
  )

  const { data, isLoading } = useNFsRecebidas(filters)
  const totalPages = Math.ceil((data?.count ?? 0) / PAGE_SIZE)

  function handleSort(column: string) {
    if (sortColumn === column) {
      if (sortDirection === 'asc') {
        setSortDirection('desc')
      } else {
        // Terceiro clique: remove ordenação
        setSortColumn(null)
        setSortDirection('asc')
      }
    } else {
      setSortColumn(column)
      setSortDirection('asc')
    }
  }

  // Sort é feito no banco via filtros — dados já vêm ordenados

  function SortIcon({ column }: { column: string }) {
    if (sortColumn !== column) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-40" />
    return sortDirection === 'asc'
      ? <ArrowUp className="h-3 w-3 ml-1 text-blue-600" />
      : <ArrowDown className="h-3 w-3 ml-1 text-blue-600" />
  }

  function handleBuscaChange(value: string) {
    setBusca(value)
    setPage(1)
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => setBuscaDebounced(value), 300)
  }

  const handleDownloadFile = useCallback(async (path: string, filename: string) => {
    try {
      const url = await getFiscalFileUrl(path)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.target = '_blank'
      a.click()
    } catch {
      alert('Erro ao gerar link do arquivo')
    }
  }, [])

  async function handleValidar(id: string) {
    await updateNF.mutateAsync({ id, status: 'validada' })
  }

  async function handleRejeitar(id: string) {
    await updateNF.mutateAsync({ id, status: 'rejeitada' })
  }

  async function handleDeleteNF(id: string) {
    if (!confirm('Tem certeza que deseja excluir esta NF?')) return
    await deleteNF.mutateAsync(id)
  }

  async function handleChangeEtiqueta(id: string, etiqueta: string) {
    await updateNF.mutateAsync({ id, etiqueta })
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por numero, emitente, chave ou descricao..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFiltro} onValueChange={(v) => { setStatusFiltro(v); setPage(1) }}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="pendente">Novas</SelectItem>
              <SelectItem value="programada">Programadas</SelectItem>
              <SelectItem value="validada">Validadas</SelectItem>
              <SelectItem value="rejeitada">Rejeitadas</SelectItem>
            </SelectContent>
          </Select>

          <Select value={tipoNfFiltro} onValueChange={(v) => { setTipoNfFiltro(v); setPage(1) }}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="servico">Servico</SelectItem>
              <SelectItem value="produto">Produto</SelectItem>
              <SelectItem value="misto">Misto</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="outline" onClick={() => setBulkImportOpen(true)}>
            <Upload className="h-4 w-4 mr-1" />
            Importar XMLs
          </Button>

          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Registrar NF
          </Button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : data && data.data.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('numero')}>
                <div className="flex items-center">Numero / Chave <SortIcon column="numero" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('fornecedor')}>
                <div className="flex items-center">Fornecedor <SortIcon column="fornecedor" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('tipo')}>
                <div className="flex items-center">Tipo <SortIcon column="tipo" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50 text-right" onClick={() => handleSort('valor')}>
                <div className="flex items-center justify-end">Valor <SortIcon column="valor" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50 text-right" onClick={() => handleSort('iss')}>
                <div className="flex items-center justify-end">ISS <SortIcon column="iss" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50 text-right" onClick={() => handleSort('icms')}>
                <div className="flex items-center justify-end">ICMS <SortIcon column="icms" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50 text-right" onClick={() => handleSort('pis')}>
                <div className="flex items-center justify-end">PIS <SortIcon column="pis" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50 text-right" onClick={() => handleSort('cofins')}>
                <div className="flex items-center justify-end">COFINS <SortIcon column="cofins" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('cfop')}>
                <div className="flex items-center">CFOP <SortIcon column="cfop" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('data')}>
                <div className="flex items-center">Data <SortIcon column="data" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('etiqueta')}>
                <div className="flex items-center">Etiqueta <SortIcon column="etiqueta" /></div>
              </TableHead>
              <TableHead className="cursor-pointer select-none hover:bg-slate-50" onClick={() => handleSort('status')}>
                <div className="flex items-center">Status <SortIcon column="status" /></div>
              </TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.data ?? []).map((nf) => (
              <TableRow key={nf.id}>
                <TableCell>
                  <div>
                    {nf.numero_nf && (
                      <span className="font-mono font-medium text-slate-700">
                        NF {nf.numero_nf}
                      </span>
                    )}
                    {nf.chave_acesso && (
                      <p className="text-xs text-slate-400 font-mono truncate max-w-[180px]">
                        {nf.chave_acesso}
                      </p>
                    )}
                    {!nf.numero_nf && !nf.chave_acesso && (
                      <span className="text-slate-400">-</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="max-w-[180px]">
                    {nf.fornecedor_id ? (
                      <div className="flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                        <span className="text-sm truncate">
                          {nf.fornecedores?.razao_social || nf.emitente_razao || '-'}
                        </span>
                      </div>
                    ) : nf.emitente_razao ? (
                      <div className="flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span className="text-sm text-amber-700 truncate">
                          {nf.emitente_razao}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                    {nf.emitente_cnpj && (
                      <p className="text-[10px] text-slate-400 font-mono">
                        {nf.emitente_cnpj}
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {nf.tipo_nf ? (
                    <Badge
                      variant={nf.tipo_nf === 'servico' ? 'default' : 'secondary'}
                      className="text-[10px]"
                    >
                      {nf.tipo_nf === 'servico'
                        ? 'Serviço'
                        : nf.tipo_nf === 'misto'
                          ? 'Misto'
                          : 'Produto'}
                    </Badge>
                  ) : (
                    <span className="text-slate-400 text-xs">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-emerald-600">
                  {formatBRL(nf.valor)}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {nf.iss_valor && nf.iss_valor > 0 ? (
                    <span className="text-amber-600">
                      {formatBRL(nf.iss_valor)}
                      {nf.iss_aliquota && (
                        <span className="text-[10px] ml-0.5">
                          ({nf.iss_aliquota}%)
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {nf.icms_valor && nf.icms_valor > 0 ? (
                    <span className="text-blue-600">{formatBRL(nf.icms_valor)}</span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {nf.pis_valor && nf.pis_valor > 0 ? (
                    <span className="text-violet-600">{formatBRL(nf.pis_valor)}</span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono">
                  {nf.cofins_valor && nf.cofins_valor > 0 ? (
                    <span className="text-violet-600">{formatBRL(nf.cofins_valor)}</span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </TableCell>
                <TableCell className="text-slate-600 font-mono text-xs">
                  {nf.cfop || <span className="text-slate-300">—</span>}
                </TableCell>
                <TableCell className="text-slate-600 text-xs">
                  {nf.data_emissao
                    ? new Date(nf.data_emissao + 'T00:00:00').toLocaleDateString('pt-BR')
                    : '-'}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer hover:opacity-80 transition-opacity',
                        ETIQUETAS[nf.etiqueta || 'A PAGAR']?.bg || 'bg-slate-100',
                        ETIQUETAS[nf.etiqueta || 'A PAGAR']?.color || 'text-slate-600',
                      )}>
                        {ETIQUETAS[nf.etiqueta || 'A PAGAR']?.label || nf.etiqueta || 'A PAGAR'}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      {Object.entries(ETIQUETAS).map(([key, { label, color, bg }]) => (
                        <DropdownMenuItem
                          key={key}
                          onClick={() => handleChangeEtiqueta(nf.id, key)}
                          className="flex items-center gap-2"
                        >
                          <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase', bg, color)}>
                            {label}
                          </span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_NF_RECEBIDA[nf.status]?.variant || 'default'}>
                    {STATUS_NF_RECEBIDA[nf.status]?.label || nf.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-0.5">
                    {/* Validar / Rejeitar / Programar — acesso rápido */}
                    {nf.status === 'pendente' && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          onClick={() => setProgramarNF(nf)}
                          title="Programar pagamento"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                          onClick={() => handleValidar(nf.id)}
                          title="Validar"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleRejeitar(nf.id)}
                          title="Rejeitar"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                    {nf.status === 'programada' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        onClick={() => setProgramarNF(nf)}
                        title="Ver pagamento"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                      </Button>
                    )}

                    {/* Menu dropdown com demais ações */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setDetalheNF(nf)}>
                          <Eye className="h-4 w-4 mr-2" />
                          Ver detalhes
                        </DropdownMenuItem>
                      {nf.pdf_url && (
                        <DropdownMenuItem onClick={() => handleDownloadFile(nf.pdf_url!, `NF_${nf.numero_nf || 'recebida'}.pdf`)}>
                          <Download className="h-4 w-4 mr-2" />
                          Baixar PDF
                        </DropdownMenuItem>
                      )}
                      {nf.xml_url && (
                        <DropdownMenuItem onClick={() => handleDownloadFile(nf.xml_url!, `NF_${nf.numero_nf || 'recebida'}.xml`)}>
                          <FileText className="h-4 w-4 mr-2" />
                          Baixar XML
                        </DropdownMenuItem>
                      )}
                      {(nf.tipo_nf === 'produto' || nf.tipo_nf === 'misto') && Array.isArray(nf.itens_json) && nf.itens_json.length > 0 && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => navigate('/estoque/entrada', { state: { preSelectedNfId: nf.id } })}>
                            <PackagePlus className="h-4 w-4 mr-2 text-green-600" />
                            Dar Entrada no Estoque
                          </DropdownMenuItem>
                        </>
                      )}
                      {nf.status === 'pendente' && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleDeleteNF(nf.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="py-12 text-center text-sm text-slate-500">
          Nenhuma NF recebida encontrada.
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            {data?.count ?? 0} registro(s) — Pagina {page} de {totalPages}
          </p>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Proximo
            </Button>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <NFRecebidaDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <BulkImportDialog open={bulkImportOpen} onOpenChange={setBulkImportOpen} />
      <ProgramarPagamentoNFDialog
        nf={programarNF}
        open={!!programarNF}
        onOpenChange={(open) => { if (!open) setProgramarNF(null) }}
      />

      {/* Dialog Detalhes NF — estilo DANFE */}
      {detalheNF && (
        <Dialog open={!!detalheNF} onOpenChange={(open) => { if (!open) setDetalheNF(null) }}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-auto">
            <DialogHeader className="pb-0">
              <div className="flex items-center justify-between">
                <DialogTitle className="text-lg">
                  NF-e n.º {detalheNF.numero_nf || '—'}
                  {detalheNF.serie && <span className="text-sm text-muted-foreground ml-2">Série {detalheNF.serie}</span>}
                </DialogTitle>
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_NF_RECEBIDA[detalheNF.status]?.variant || 'default'}>
                    {STATUS_NF_RECEBIDA[detalheNF.status]?.label || detalheNF.status}
                  </Badge>
                  {detalheNF.etiqueta && (
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase',
                      ETIQUETAS[detalheNF.etiqueta]?.bg || 'bg-slate-100',
                      ETIQUETAS[detalheNF.etiqueta]?.color || 'text-slate-600',
                    )}>
                      {detalheNF.etiqueta}
                    </span>
                  )}
                </div>
              </div>
              <DialogDescription className="sr-only">Detalhes da nota fiscal recebida</DialogDescription>
            </DialogHeader>

            {/* Emitente */}
            <div className="border rounded-lg p-3 space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Identificação do Emitente</p>
              <p className="font-bold text-sm">{detalheNF.emitente_razao || '—'}</p>
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>CNPJ/CPF: <span className="font-mono text-foreground">{detalheNF.emitente_cnpj || '—'}</span></span>
                {detalheNF.municipio_emitente && (
                  <span>{detalheNF.municipio_emitente}{detalheNF.uf_emitente ? ` - ${detalheNF.uf_emitente}` : ''}</span>
                )}
              </div>
            </div>

            {/* Valores */}
            <div className="grid grid-cols-3 gap-3">
              <div className="border rounded-lg p-3 text-center">
                <p className="text-[10px] uppercase text-muted-foreground">Valor Total</p>
                <p className="text-lg font-bold font-mono text-emerald-600">{formatBRL(detalheNF.valor)}</p>
              </div>
              <div className="border rounded-lg p-3 text-center">
                <p className="text-[10px] uppercase text-muted-foreground">Valor Líquido</p>
                <p className="text-lg font-bold font-mono">{detalheNF.valor_liquido ? formatBRL(detalheNF.valor_liquido) : '—'}</p>
              </div>
              <div className="border rounded-lg p-3 text-center">
                <p className="text-[10px] uppercase text-muted-foreground">Data Emissão</p>
                <p className="text-lg font-bold">
                  {detalheNF.data_emissao
                    ? new Date(detalheNF.data_emissao + 'T00:00:00').toLocaleDateString('pt-BR')
                    : '—'}
                </p>
              </div>
            </div>

            {/* Impostos */}
            <div className="border rounded-lg p-3 space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Impostos</p>
              <div className="grid grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-[10px] text-muted-foreground">ICMS</p>
                  <p className="font-mono text-blue-600 font-medium">{detalheNF.icms_valor ? formatBRL(detalheNF.icms_valor) : '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">ISS</p>
                  <p className="font-mono text-amber-600 font-medium">
                    {detalheNF.iss_valor ? formatBRL(detalheNF.iss_valor) : '—'}
                    {detalheNF.iss_aliquota ? <span className="text-[10px] ml-0.5">({detalheNF.iss_aliquota}%)</span> : null}
                    {detalheNF.iss_retido ? <span className="text-[10px] ml-1 text-red-500">Retido</span> : null}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">PIS</p>
                  <p className="font-mono text-violet-600 font-medium">{detalheNF.pis_valor ? formatBRL(detalheNF.pis_valor) : '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">COFINS</p>
                  <p className="font-mono text-violet-600 font-medium">{detalheNF.cofins_valor ? formatBRL(detalheNF.cofins_valor) : '—'}</p>
                </div>
              </div>
            </div>

            {/* Info Fiscal */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="border rounded-lg p-3">
                <p className="text-[10px] uppercase text-muted-foreground">Tipo</p>
                <p className="font-medium capitalize">{detalheNF.tipo_nf || '—'}</p>
              </div>
              <div className="border rounded-lg p-3">
                <p className="text-[10px] uppercase text-muted-foreground">CFOP</p>
                <p className="font-mono font-medium">{detalheNF.cfop || '—'}</p>
              </div>
            </div>

            {/* Chave de Acesso */}
            <div className="border rounded-lg p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Chave de Acesso</p>
              <p className="font-mono text-xs break-all mt-1">{detalheNF.chave_acesso || '—'}</p>
            </div>

            {/* Descrição */}
            {detalheNF.descricao_servico && (
              <div className="border rounded-lg p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Descrição</p>
                <p className="text-xs mt-1 whitespace-pre-wrap">{detalheNF.descricao_servico}</p>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
