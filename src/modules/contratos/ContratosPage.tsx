import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  Trash2,
  FileText,
  FilePenLine,
  Send,
  CheckCircle2,
  Settings2,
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
import { Card, CardContent } from '@/components/ui/card'
import { formatBRL, formatDate } from '@/lib/formatters'
import {
  useContratos,
  useDeleteContrato,
  type ContratoFilters,
} from './useContratos'
import {
  useBusinessUnitsWithType,
  useProjetosFiltered,
} from '@/modules/contas-a-pagar/useContasPagar'
import type { StatusContratoDoc, Contrato } from '@/types'

const PAGE_SIZE = 20

const STATUS_CONFIG: Record<StatusContratoDoc, { label: string; variant: 'secondary' | 'warning' | 'success' | 'destructive' }> = {
  rascunho: { label: 'Rascunho', variant: 'secondary' },
  enviado: { label: 'Enviado', variant: 'warning' },
  assinado: { label: 'Assinado', variant: 'success' },
  cancelado: { label: 'Cancelado', variant: 'destructive' },
}

export default function ContratosPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<StatusContratoDoc | ''>('')
  const [buFiltro, setBuFiltro] = useState('')
  const [projetoFiltro, setProjetoFiltro] = useState('')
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

  const filters: ContratoFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      status: statusFiltro || undefined,
      bu_id: buFiltro || undefined,
      projeto_id: projetoFiltro || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, statusFiltro, buFiltro, projetoFiltro, page]
  )

  const { data, isLoading, error } = useContratos(filters)
  const deleteMutation = useDeleteContrato()
  const { data: businessUnits } = useBusinessUnitsWithType()
  const { data: projetos } = useProjetosFiltered(buFiltro || undefined, undefined)

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  // Summary cards
  const summary = useMemo(() => {
    if (!data?.data) return { total: 0, rascunhos: 0, enviados: 0, assinados: 0 }
    return {
      total: data.count,
      rascunhos: data.data.filter((c) => c.status === 'rascunho').length,
      enviados: data.data.filter((c) => c.status === 'enviado').length,
      assinados: data.data.filter((c) => c.status === 'assinado').length,
    }
  }, [data])

  function handleDelete(id: string) {
    if (window.confirm('Deseja realmente excluir este contrato?')) {
      deleteMutation.mutate(id)
    }
  }

  function getAssinaturasLabel(contrato: Contrato) {
    const assinaturas = contrato.assinaturas ?? []
    const assinados = assinaturas.filter((a) => a.status === 'assinado').length
    return `${assinados}/${assinaturas.length}`
  }

  function getParteNome(contrato: Contrato) {
    if (contrato.cliente) {
      return contrato.cliente.nome_fantasia || contrato.cliente.razao_social
    }
    if (contrato.fornecedor) {
      return contrato.fornecedor.nome_fantasia || contrato.fornecedor.razao_social
    }
    return '-'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Contratos</h1>
          <p className="text-sm text-slate-500">
            {data ? `${data.count} contrato${data.count !== 1 ? 's' : ''} cadastrado${data.count !== 1 ? 's' : ''}` : 'Carregando...'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/contratos/modelos')}>
            <Settings2 className="h-4 w-4" />
            Gerenciar Modelos
          </Button>
          <Button onClick={() => navigate('/contratos/novo')}>
            <Plus className="h-4 w-4" />
            Novo Contrato
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                <FileText className="h-5 w-5 text-slate-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-800">{summary.total}</p>
                <p className="text-xs text-slate-500">Total</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                <FilePenLine className="h-5 w-5 text-slate-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-800">{summary.rascunhos}</p>
                <p className="text-xs text-slate-500">Rascunhos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50">
                <Send className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-800">{summary.enviados}</p>
                <p className="text-xs text-slate-500">Enviados</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-800">{summary.assinados}</p>
                <p className="text-xs text-slate-500">Assinados</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por assunto ou numero..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />

          <Select value={statusFiltro} onValueChange={(v) => { setStatusFiltro(v === '_all' ? '' : v as StatusContratoDoc); setPage(1) }}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos</SelectItem>
              <SelectItem value="rascunho">Rascunho</SelectItem>
              <SelectItem value="enviado">Enviado</SelectItem>
              <SelectItem value="assinado">Assinado</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
            </SelectContent>
          </Select>

          <Select value={buFiltro} onValueChange={(v) => { setBuFiltro(v === '_all' ? '' : v); setProjetoFiltro(''); setPage(1) }}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="BU" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todas BUs</SelectItem>
              {businessUnits?.map((bu) => (
                <SelectItem key={bu.id} value={bu.id}>
                  {bu.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {buFiltro && projetos && projetos.length > 0 && (
            <Select value={projetoFiltro} onValueChange={(v) => { setProjetoFiltro(v === '_all' ? '' : v); setPage(1) }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Projeto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">Todos projetos</SelectItem>
                {projetos.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar contratos: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Numero</TableHead>
              <TableHead>Assunto</TableHead>
              <TableHead>BU</TableHead>
              <TableHead>Projeto</TableHead>
              <TableHead>Cliente/Fornecedor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assinaturas</TableHead>
              <TableHead>Data Inicio</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center text-slate-500">
                  {buscaDebounced || statusFiltro || buFiltro
                    ? 'Nenhum contrato encontrado com esses filtros.'
                    : 'Nenhum contrato cadastrado ainda.'}
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((contrato) => {
                const statusCfg = STATUS_CONFIG[contrato.status]
                return (
                  <TableRow
                    key={contrato.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/contratos/${contrato.id}`)}
                  >
                    <TableCell className="font-mono text-xs font-medium">
                      {contrato.numero}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-800">{contrato.assunto}</p>
                      {contrato.valor_centavos > 0 && (
                        <p className="text-xs text-slate-500">{formatBRL(contrato.valor_centavos)}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-slate-600">
                        {contrato.business_unit?.nome ?? '-'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-slate-600">
                        {contrato.projeto?.nome ?? '-'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-slate-600">
                        {getParteNome(contrato)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusCfg.variant}>
                        {statusCfg.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-slate-600">
                        {getAssinaturasLabel(contrato)}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {contrato.data_inicio ? formatDate(contrato.data_inicio) : '-'}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/contratos/${contrato.id}`) }}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver detalhes
                          </DropdownMenuItem>
                          {contrato.status === 'rascunho' && (
                            <DropdownMenuItem
                              onClick={(e) => { e.stopPropagation(); handleDelete(contrato.id) }}
                              className="text-red-600"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Excluir
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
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
    </div>
  )
}
