import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import {
  Search,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  Pencil,
  Scale,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
import { formatBRL, formatCNPJ } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import HelpButton from '@/components/HelpButton'

import { useProjetosLei, type ProjetoLeiFilters } from './useLeiIncentivo'
import { useProponentes, type ProponenteFilters } from './useProponentes'
import { usePatrocinadores, type PatrocinadorFilters } from './usePatrocinadores'
import ProponenteDialog from './ProponenteDialog'
import PatrocinadorDialog from './PatrocinadorDialog'

// ---------- Status config ----------

const STATUS_LABELS: Record<string, string> = {
  inscrito: 'Inscrito',
  aprovado: 'Aprovado',
  prestacao_contas: 'Prest. Contas',
  finalizado: 'Finalizado',
}

const STATUS_VARIANT: Record<string, 'warning' | 'secondary' | 'default' | 'success'> = {
  inscrito: 'warning',
  aprovado: 'secondary',
  prestacao_contas: 'default',
  finalizado: 'success',
}

const PAGE_SIZE = 20

type TabId = 'projetos-lei' | 'proponentes' | 'patrocinadores'

// ---------- Main Page ----------

export default function LeiIncentivoPage() {
  const [activeTab, setActiveTab] = useState<TabId>('projetos-lei')

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'projetos-lei', label: 'Projetos de Lei' },
    { id: 'proponentes', label: 'Proponentes' },
    { id: 'patrocinadores', label: 'Patrocinadores' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Lei de Incentivo</h1>
          <p className="text-sm text-slate-500">
            Gerenciamento de projetos de lei, proponentes e patrocinadores
          </p>
        </div>
        <HelpButton pageId="lei-incentivo" />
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
      {activeTab === 'projetos-lei' && <ProjetosLeiTab />}
      {activeTab === 'proponentes' && <ProponentesTab />}
      {activeTab === 'patrocinadores' && <PatrocinadoresTab />}
    </div>
  )
}

// ---------- Projetos de Lei Tab ----------

function ProjetosLeiTab() {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<string>('todos')
  const [modalidadeFiltro, setModalidadeFiltro] = useState<string>('todos')
  const [page, setPage] = useState(1)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: ProjetoLeiFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      status: statusFiltro === 'todos' ? 'todos' : statusFiltro as ProjetoLeiFilters['status'],
      modalidade: modalidadeFiltro === 'todos' ? 'todos' : modalidadeFiltro as ProjetoLeiFilters['modalidade'],
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, statusFiltro, modalidadeFiltro, page]
  )

  const { data, isLoading, error } = useProjetosLei(filters)
  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  return (
    <div className="space-y-4">
      {/* Ações */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nome ou nº CA..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select value={modalidadeFiltro} onValueChange={(v) => { setModalidadeFiltro(v); setPage(1) }}>
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Modalidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas</SelectItem>
              <SelectItem value="ICMS">ICMS</SelectItem>
              <SelectItem value="IR">IR</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFiltro} onValueChange={(v) => { setStatusFiltro(v); setPage(1) }}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="inscrito">Inscrito</SelectItem>
              <SelectItem value="aprovado">Aprovado</SelectItem>
              <SelectItem value="prestacao_contas">Prest. Contas</SelectItem>
              <SelectItem value="finalizado">Finalizado</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => navigate('/lei-incentivo/novo')}>
          <Plus className="h-4 w-4" />
          Novo Projeto de Lei
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar projetos de lei: {error.message}
        </div>
      )}

      {/* Cards Resumo */}
      {data?.data && data.data.length > 0 && (() => {
        const totalInscrito = data.data.reduce((s: number, pl: any) => s + (pl.valor_inscrito || 0), 0)
        const totalCaptado = data.data.reduce((s: number, pl: any) => s + (pl.valor_captado || 0), 0)
        const totalDisponivel = totalInscrito - totalCaptado
        const pctCaptado = totalInscrito > 0 ? ((totalCaptado / totalInscrito) * 100).toFixed(1) : '0'
        return (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs font-medium text-slate-500 uppercase">Total Aprovado</p>
              <p className="text-xl font-bold text-slate-800 mt-1">{formatBRL(totalInscrito)}</p>
              <p className="text-xs text-slate-400">{data.data.length} projeto(s) de lei</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs font-medium text-slate-500 uppercase">Total Captado</p>
              <p className="text-xl font-bold text-green-600 mt-1">{formatBRL(totalCaptado)}</p>
              <p className="text-xs text-slate-400">{pctCaptado}% do aprovado</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-xs font-medium text-slate-500 uppercase">Disponivel para Captacao</p>
              <p className="text-xl font-bold text-blue-600 mt-1">{formatBRL(totalDisponivel)}</p>
            </div>
          </div>
        )
      })()}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Proponente</TableHead>
              <TableHead>Modalidade</TableHead>
              <TableHead className="text-right">Inscrito</TableHead>
              <TableHead className="text-right">Captado</TableHead>
              <TableHead className="text-right">%</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Projeto</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center text-slate-500">
                  <div className="flex flex-col items-center gap-2">
                    <Scale className="h-8 w-8 text-slate-300" />
                    <p>Nenhum projeto de lei cadastrado.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((pl) => {
                const pctCaptado = pl.valor_inscrito > 0
                  ? ((pl.valor_captado / pl.valor_inscrito) * 100).toFixed(1)
                  : '0.0'

                return (
                  <TableRow
                    key={pl.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/lei-incentivo/${pl.id}`)}
                  >
                    <TableCell>
                      <div>
                        <p className="font-medium text-slate-800">{pl.nome}</p>
                        {pl.numero_ca && (
                          <p className="text-xs text-slate-500">CA: {pl.numero_ca}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {pl.proponentes?.nome ?? '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={pl.modalidade === 'ICMS' ? 'default' : 'secondary'}>
                        {pl.modalidade}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {formatBRL(pl.valor_inscrito)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-emerald-600">
                      {formatBRL(pl.valor_captado)}
                    </TableCell>
                    <TableCell className={cn(
                      'text-right text-sm font-semibold',
                      Number(pctCaptado) >= 100 ? 'text-emerald-600' : 'text-amber-600'
                    )}>
                      {pctCaptado}%
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[pl.status] || 'default'}>
                        {STATUS_LABELS[pl.status] || pl.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {pl.projetos?.nome ?? '-'}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/lei-incentivo/${pl.id}`) }}>
                            <Eye className="mr-2 h-4 w-4" />
                            Visualizar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/lei-incentivo/${pl.id}/editar`) }}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-500">
              Pagina {page} de {totalPages} ({data?.count} resultado{data?.count !== 1 ? 's' : ''})
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft className="h-4 w-4" /> Anterior
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                Proxima <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- Proponentes Tab ----------

function ProponentesTab() {
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>()

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: ProponenteFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      ativo: 'todos',
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, page]
  )

  const { data, isLoading, error } = useProponentes(filters)
  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  function handleEdit(id: string) {
    setEditingId(id)
    setDialogOpen(true)
  }

  function handleNew() {
    setEditingId(undefined)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nome ou CNPJ..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={handleNew}>
          <Plus className="h-4 w-4" />
          Novo Proponente
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro: {error.message}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>CNPJ</TableHead>
              <TableHead>Contato</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                  Nenhum proponente cadastrado.
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-slate-800">{p.nome}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.cnpj ? formatCNPJ(p.cnpj) : '-'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {p.contato?.responsavel && <p className="text-slate-700">{p.contato.responsavel}</p>}
                    {p.contato?.email && <p className="text-xs text-slate-500">{p.contato.email}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.ativo ? 'success' : 'outline'}>
                      {p.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(p.id)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-500">Pagina {page} de {totalPages}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft className="h-4 w-4" /> Anterior
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                Proxima <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <ProponenteDialog open={dialogOpen} onOpenChange={setDialogOpen} editId={editingId} />
    </div>
  )
}

// ---------- Patrocinadores Tab ----------

function PatrocinadoresTab() {
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>()

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: PatrocinadorFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      ativo: 'todos',
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, page]
  )

  const { data, isLoading, error } = usePatrocinadores(filters)
  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  // Buscar total captado por patrocinador
  const { data: totaisCaptados } = useQuery({
    queryKey: ['patrocinadores-totais-captados'],
    queryFn: async () => {
      const { data: alocs } = await (supabase as any)
        .from('alocacoes_incentivo')
        .select('patrocinador_id, valor')
      const map = new Map<string, number>()
      for (const a of (alocs ?? []) as any[]) {
        map.set(a.patrocinador_id, (map.get(a.patrocinador_id) || 0) + (a.valor || 0))
      }
      return map
    },
  })

  function handleEdit(id: string) {
    setEditingId(id)
    setDialogOpen(true)
  }

  function handleNew() {
    setEditingId(undefined)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por razao social ou CNPJ..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={handleNew}>
          <Plus className="h-4 w-4" />
          Novo Patrocinador
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro: {error.message}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Razao Social</TableHead>
              <TableHead>CNPJ</TableHead>
              <TableHead>Contato</TableHead>
              <TableHead className="text-right">Total Captado</TableHead>
              <TableHead>Cliente Vinculado</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-slate-500">
                  Nenhum patrocinador cadastrado.
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-slate-800">{p.razao_social}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.cnpj ? formatCNPJ(p.cnpj) : '-'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {p.contato?.responsavel && <p className="text-slate-700">{p.contato.responsavel}</p>}
                    {p.contato?.email && <p className="text-xs text-slate-500">{p.contato.email}</p>}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {totaisCaptados?.get(p.id) ? formatBRL(totaisCaptados.get(p.id)!) : '—'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {p.clientes?.razao_social ?? '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.ativo ? 'success' : 'outline'}>
                      {p.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(p.id)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-500">Pagina {page} de {totalPages}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft className="h-4 w-4" /> Anterior
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                Proxima <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <PatrocinadorDialog open={dialogOpen} onOpenChange={setDialogOpen} editId={editingId} />
    </div>
  )
}
