import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  Circle,
} from 'lucide-react'
import HelpButton from '@/components/HelpButton'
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
import { formatBRL } from '@/lib/formatters'
import type { StatusProjeto } from '@/types'
import {
  useProjetos,
  useBusinessUnits,
  useProjetosProgramado,
  useDeleteProjeto,
  type ProjetoFilters,
} from './useProjetos'

const PAGE_SIZE = 20

const STATUS_LABELS: Record<StatusProjeto, string> = {
  em_orcamento: 'Em Orcamento',
  aprovado: 'Aprovado',
  em_execucao: 'Em Execucao',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
}

const STATUS_VARIANT: Record<StatusProjeto, 'warning' | 'secondary' | 'default' | 'success' | 'destructive'> = {
  em_orcamento: 'warning',
  aprovado: 'secondary',
  em_execucao: 'default',
  finalizado: 'success',
  cancelado: 'destructive',
}

export default function ProjetosPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<StatusProjeto | 'todos'>('todos')
  const [buFiltro, setBuFiltro] = useState<string>('todos')
  const [page, setPage] = useState(1)
  const deleteMutation = useDeleteProjeto()

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: ProjetoFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      status: statusFiltro === 'todos' ? 'todos' : statusFiltro,
      bu_id: buFiltro !== 'todos' ? buFiltro : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, statusFiltro, buFiltro, page]
  )

  const { data, isLoading, error } = useProjetos(filters)
  const { data: bus } = useBusinessUnits()

  const projetoIds = useMemo(
    () => (data?.data ?? []).map((p) => p.id),
    [data?.data]
  )
  const { data: programadoMap } = useProjetosProgramado(projetoIds)

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Projetos</h1>
          <p className="text-sm text-slate-500">
            {data
              ? `${data.count} projeto${data.count !== 1 ? 's' : ''} cadastrado${data.count !== 1 ? 's' : ''}`
              : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="projetos" />
          <Button onClick={() => navigate('/projetos/novo')}>
            <Plus className="h-4 w-4" />
            Novo Projeto
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nome do projeto..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border overflow-hidden">
            {([
              { value: 'todos', label: 'Todos' },
              { value: 'em_orcamento', label: 'Em Orcamento' },
              { value: 'aprovado', label: 'Aprovados' },
              { value: 'em_execucao', label: 'Em Execucao' },
              { value: 'finalizado', label: 'Finalizados' },
              { value: 'cancelado', label: 'Cancelados' },
            ] as const).map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => { setStatusFiltro(value as StatusProjeto | 'todos'); setPage(1) }}
                className={`px-3 py-1.5 text-xs font-medium transition-colors border-r last:border-r-0 ${
                  statusFiltro === value
                    ? 'bg-slate-800 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {bus && bus.length > 0 && (
            <Select
              value={buFiltro}
              onValueChange={(v) => {
                setBuFiltro(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="BU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas BUs</SelectItem>
                {bus.map((bu) => (
                  <SelectItem key={bu.id} value={bu.id}>
                    {bu.nome}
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
          Erro ao carregar projetos: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>BU</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-center">Oper.</TableHead>
              <TableHead className="text-center">Fin.</TableHead>
              <TableHead className="text-right">Orcamento</TableHead>
              <TableHead className="text-right">Contratado</TableHead>
              <TableHead>Data Evento</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-4 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-4 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="h-32 text-center text-slate-500">
                  {buscaDebounced || statusFiltro !== 'todos' || buFiltro !== 'todos'
                    ? 'Nenhum projeto encontrado com esses filtros.'
                    : 'Nenhum projeto cadastrado ainda.'}
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((projeto) => (
                <TableRow
                  key={projeto.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/projetos/${projeto.id}`)}
                >
                  <TableCell>
                    <p className="font-medium text-slate-800">{projeto.nome}</p>
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {projeto.clientes?.razao_social || 'Cliente Interno'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {projeto.business_units?.nome || '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[projeto.status]}>
                      {STATUS_LABELS[projeto.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    {projeto.fechamento_operacional
                      ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" />
                      : <Circle className="h-4 w-4 text-slate-300 mx-auto" />}
                  </TableCell>
                  <TableCell className="text-center">
                    {projeto.fechamento_financeiro
                      ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" />
                      : <Circle className="h-4 w-4 text-slate-300 mx-auto" />}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatBRL(projeto.orcamento_previsto)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {(() => {
                      const contratado = programadoMap?.[projeto.id] ?? 0
                      const orcamento = projeto.orcamento_previsto ?? 0
                      const overBudget = orcamento > 0 && contratado > orcamento
                      return (
                        <span className={overBudget ? 'text-red-600 font-medium' : ''}>
                          {formatBRL(contratado)}
                        </span>
                      )
                    })()}
                  </TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {projeto.data_inicio
                      ? projeto.multiplas_datas && projeto.data_fim && projeto.data_fim !== projeto.data_inicio
                        ? `${new Date(projeto.data_inicio + 'T00:00:00').toLocaleDateString('pt-BR')} a ${new Date(projeto.data_fim + 'T00:00:00').toLocaleDateString('pt-BR')}`
                        : new Date(projeto.data_inicio + 'T00:00:00').toLocaleDateString('pt-BR')
                      : '-'}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/projetos/${projeto.id}`)
                          }}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Visualizar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/projetos/${projeto.id}/editar`)
                          }}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-red-600 focus:text-red-600"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (window.confirm(`Tem certeza que deseja excluir o projeto "${projeto.nome}"? Esta ação não pode ser desfeita.`)) {
                              deleteMutation.mutate(projeto.id)
                            }
                          }}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Paginacao */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-500">
              Pagina {page} de {totalPages} ({data?.count} resultado
              {data?.count !== 1 ? 's' : ''})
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
