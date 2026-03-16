import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  ClipboardList,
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
import { formatBRL, formatDate } from '@/lib/formatters'
import {
  useSolicitacoesNF,
  STATUS_SOL_LABELS,
  STATUS_SOL_VARIANT,
  type SolicitacaoNFFilters,
} from './useSolicitacoesNF'
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import HelpButton from '@/components/HelpButton'
import SolicitacaoNFDialog from './SolicitacaoNFDialog'

const PAGE_SIZE = 20

export default function SolicitacoesNFPage() {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [buId, setBuId] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)

  const filters: SolicitacaoNFFilters = useMemo(() => ({
    busca: busca || undefined,
    status: (statusFilter || 'todos') as any,
    bu_id: buId || undefined,
    page,
    pageSize: PAGE_SIZE,
  }), [busca, buId, statusFilter, page])

  const { data: result, isLoading } = useSolicitacoesNF(filters)
  const { data: bus } = useBusinessUnitsSelect()

  const totalPages = result ? Math.ceil(result.count / PAGE_SIZE) : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Solicitacoes de NF</h1>
          <p className="text-sm text-slate-500">
            {result ? `${result.count} registro${result.count !== 1 ? 's' : ''}` : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="solicitacoes-nf" />
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Nova Solicitacao
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por descricao..."
            value={busca}
            onChange={(e) => { setBusca(e.target.value); setPage(1) }}
            className="pl-9"
          />
        </div>

        <Select value={buId} onValueChange={(v) => { setBuId(v === '_all' ? '' : v); setPage(1) }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="BU" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">Todas BUs</SelectItem>
            {bus?.map((bu) => (
              <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v === '_all' ? '' : v); setPage(1) }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">Todos</SelectItem>
            <SelectItem value="pendente">Pendente</SelectItem>
            <SelectItem value="em_andamento">Em Andamento</SelectItem>
            <SelectItem value="emitida">Emitida</SelectItem>
            <SelectItem value="rejeitada">Rejeitada</SelectItem>
            <SelectItem value="cancelada">Cancelada</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[100px]">Data</TableHead>
              <TableHead>Solicitante</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Projeto</TableHead>
              <TableHead>Descricao</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-center">Parcelas</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                </TableRow>
              ))
            ) : !result?.data.length ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center text-slate-500">
                  <div className="flex flex-col items-center gap-2">
                    <ClipboardList className="h-10 w-10 text-slate-300" />
                    <p>Nenhuma solicitacao encontrada.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              result.data.map((sol) => (
                <TableRow
                  key={sol.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/solicitacoes-nf/${sol.id}`)}
                >
                  <TableCell className="text-sm text-slate-600">
                    {formatDate(sol.created_at)}
                  </TableCell>
                  <TableCell className="text-sm text-slate-700">
                    {sol.users?.nome || '\u2014'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-700">
                    {sol.clientes?.razao_social || '\u2014'}
                  </TableCell>
                  <TableCell className="text-sm text-slate-700">
                    {sol.projetos?.nome || '\u2014'}
                  </TableCell>
                  <TableCell>
                    <p className="max-w-[250px] truncate text-sm text-slate-700">
                      {sol.descricao && sol.descricao.length > 60
                        ? sol.descricao.slice(0, 60) + '...'
                        : sol.descricao}
                    </p>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatBRL(sol.valor_total)}
                  </TableCell>
                  <TableCell className="text-center text-sm text-slate-500">
                    {'\u2014'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_SOL_VARIANT[sol.status]}>
                      {STATUS_SOL_LABELS[sol.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/solicitacoes-nf/${sol.id}`)}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver detalhes
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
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
              Pagina {page} de {totalPages} ({result?.count} resultado{result?.count !== 1 ? 's' : ''})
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

      {/* Dialog Nova Solicitacao */}
      <SolicitacaoNFDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}
