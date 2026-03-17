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
  Pencil,
  Power,
  FileSpreadsheet,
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
import { formatCNPJ, formatCPF } from '@/lib/formatters'
import {
  useClientes,
  useToggleClienteAtivo,
  type ClienteFilters,
} from './useClientes'
import ImportarClientesDialog from './ImportarClientesDialog'

const PAGE_SIZE = 20

export default function ClientesPage() {
  const navigate = useNavigate()

  const [importDialogOpen, setImportDialogOpen] = useState(false)
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<'todos' | 'ativo' | 'inativo'>('todos')
  const [page, setPage] = useState(1)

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

  const filters: ClienteFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      ativo: statusFiltro === 'todos' ? 'todos' : statusFiltro === 'ativo',
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, statusFiltro, page]
  )

  const { data, isLoading, error } = useClientes(filters)
  const toggleAtivo = useToggleClienteAtivo()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  function handleToggleAtivo(id: string, currentAtivo: boolean) {
    toggleAtivo.mutate({ id, ativo: !currentAtivo })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Clientes</h1>
          <p className="text-sm text-slate-500">
            {data ? `${data.count} cliente${data.count !== 1 ? 's' : ''} cadastrado${data.count !== 1 ? 's' : ''}` : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="clientes" />
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            <FileSpreadsheet className="h-4 w-4" />
            Importar Planilha
          </Button>
          <Button onClick={() => navigate('/clientes/novo')}>
            <Plus className="h-4 w-4" />
            Novo Cliente
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nome, CNPJ ou CPF..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select value={statusFiltro} onValueChange={(v) => { setStatusFiltro(v as 'todos' | 'ativo' | 'inativo'); setPage(1) }}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="ativo">Ativos</SelectItem>
              <SelectItem value="inativo">Inativos</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar clientes: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Razao Social</TableHead>
              <TableHead>CNPJ / CPF</TableHead>
              <TableHead>Contato</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                  {buscaDebounced || statusFiltro !== 'todos'
                    ? 'Nenhum cliente encontrado com esses filtros.'
                    : 'Nenhum cliente cadastrado ainda.'}
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((cliente) => (
                <TableRow
                  key={cliente.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/clientes/${cliente.id}`)}
                >
                  <TableCell>
                    <div>
                      <p className="font-medium text-slate-800">
                        {cliente.razao_social}
                      </p>
                      {cliente.nome_fantasia && (
                        <p className="text-xs text-slate-500">
                          {cliente.nome_fantasia}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {cliente.cnpj
                      ? formatCNPJ(cliente.cnpj)
                      : cliente.cpf
                        ? formatCPF(cliente.cpf)
                        : '-'}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {cliente.contato?.responsavel && (
                        <p className="text-slate-700">{cliente.contato.responsavel}</p>
                      )}
                      {cliente.contato?.telefone && (
                        <p className="text-xs text-slate-500">{cliente.contato.telefone}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={cliente.ativo ? 'success' : 'outline'}>
                      {cliente.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/clientes/${cliente.id}`) }}>
                          <Eye className="mr-2 h-4 w-4" />
                          Visualizar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/clientes/${cliente.id}/editar`) }}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            handleToggleAtivo(cliente.id, cliente.ativo)
                          }}
                        >
                          <Power className="mr-2 h-4 w-4" />
                          {cliente.ativo ? 'Desativar' : 'Ativar'}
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
      <ImportarClientesDialog open={importDialogOpen} onOpenChange={setImportDialogOpen} />
    </div>
  )
}
