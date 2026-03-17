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
  Upload,
  CheckCircle2,
  XCircle,
  Building2,
  ExternalLink,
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
  useFornecedores,
  useToggleFornecedorAtivo,
  useUpdateStatusCadastro,
  usePendingFornecedoresCount,
  CATEGORIAS_FORNECEDOR,
  type FornecedorFilters,
} from './useFornecedores'
import ImportarFornecedoresDialog from './ImportarFornecedoresDialog'

const PAGE_SIZE = 20

export default function FornecedoresPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [categoria, setCategoria] = useState<string>('')
  const [statusFiltro, setStatusFiltro] = useState<'todos' | 'ativo' | 'inativo'>('todos')
  const [statusCadastro, setStatusCadastro] = useState<'aprovado' | 'pendente'>('aprovado')
  const [page, setPage] = useState(1)
  const [importDialogOpen, setImportDialogOpen] = useState(false)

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

  const filters: FornecedorFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      categoria: categoria || undefined,
      ativo: statusFiltro === 'todos' ? 'todos' : statusFiltro === 'ativo',
      status_cadastro: statusCadastro,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, categoria, statusFiltro, statusCadastro, page]
  )

  const { data, isLoading, error } = useFornecedores(filters)
  const toggleAtivo = useToggleFornecedorAtivo()
  const updateStatus = useUpdateStatusCadastro()
  const { data: pendingCount } = usePendingFornecedoresCount()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  function handleToggleAtivo(id: string, currentAtivo: boolean) {
    toggleAtivo.mutate({ id, ativo: !currentAtivo })
  }

  function handleApprove(id: string) {
    updateStatus.mutate({ id, status_cadastro: 'aprovado', ativo: true })
  }

  function handleReject(id: string) {
    updateStatus.mutate({ id, status_cadastro: 'rejeitado', ativo: false })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Fornecedores</h1>
          <p className="text-sm text-slate-500">
            {data ? `${data.count} fornecedor${data.count !== 1 ? 'es' : ''} cadastrado${data.count !== 1 ? 's' : ''}` : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="fornecedores" />
          <Button
            variant="outline"
            onClick={() => window.open('/cadastro-fornecedor', '_blank')}
          >
            <ExternalLink className="h-4 w-4" />
            Link Cadastro
          </Button>
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            <Upload className="h-4 w-4" />
            Importar Planilha
          </Button>
          <Button onClick={() => navigate('/fornecedores/novo')}>
            <Plus className="h-4 w-4" />
            Novo Fornecedor
          </Button>
        </div>
      </div>

      {/* Tabs Aprovados / Pendentes */}
      <div className="flex items-center gap-2">
        <Button
          variant={statusCadastro === 'aprovado' ? 'default' : 'outline'}
          size="sm"
          onClick={() => { setStatusCadastro('aprovado'); setPage(1) }}
        >
          Aprovados
        </Button>
        <Button
          variant={statusCadastro === 'pendente' ? 'default' : 'outline'}
          size="sm"
          onClick={() => { setStatusCadastro('pendente'); setPage(1) }}
        >
          Pendentes
          {(pendingCount ?? 0) > 0 && (
            <Badge variant="warning" className="ml-1.5">
              {pendingCount}
            </Badge>
          )}
        </Button>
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
          <Select value={categoria} onValueChange={(v) => { setCategoria(v === '_all' ? '' : v); setPage(1) }}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todas categorias</SelectItem>
              {CATEGORIAS_FORNECEDOR.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {statusCadastro === 'aprovado' && (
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
          )}
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar fornecedores: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Razao Social</TableHead>
              <TableHead>CNPJ / CPF</TableHead>
              <TableHead>Categoria</TableHead>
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
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                  {statusCadastro === 'pendente'
                    ? 'Nenhum fornecedor pendente de aprovacao.'
                    : buscaDebounced || categoria || statusFiltro !== 'todos'
                      ? 'Nenhum fornecedor encontrado com esses filtros.'
                      : 'Nenhum fornecedor cadastrado ainda.'}
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((fornecedor) => (
                <TableRow
                  key={fornecedor.id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/fornecedores/${fornecedor.id}`)}
                >
                  <TableCell>
                    <div>
                      <p className="font-medium text-slate-800 flex items-center gap-1.5">
                        {fornecedor.razao_social}
                        {fornecedor.is_interno && (
                          <Badge className="bg-teal-100 text-teal-700 border-teal-200 text-[10px] px-1.5 py-0">
                            <Building2 className="mr-0.5 h-3 w-3" />
                            Interno
                          </Badge>
                        )}
                      </p>
                      {fornecedor.nome_fantasia && (
                        <p className="text-xs text-slate-500">
                          {fornecedor.nome_fantasia}
                        </p>
                      )}
                      {fornecedor.tipo_servico && (
                        <p className="text-xs text-slate-400">
                          {fornecedor.tipo_servico}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {fornecedor.cnpj
                      ? formatCNPJ(fornecedor.cnpj)
                      : fornecedor.cpf
                        ? formatCPF(fornecedor.cpf)
                        : '-'}
                  </TableCell>
                  <TableCell>
                    {fornecedor.categoria ? (
                      <Badge variant="secondary">{fornecedor.categoria}</Badge>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {fornecedor.contato?.responsavel && (
                        <p className="text-slate-700">{fornecedor.contato.responsavel}</p>
                      )}
                      {fornecedor.contato?.telefone && (
                        <p className="text-xs text-slate-500">{fornecedor.contato.telefone}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {statusCadastro === 'pendente' ? (
                      <Badge variant="warning">Pendente</Badge>
                    ) : (
                      <Badge variant={fornecedor.ativo ? 'success' : 'outline'}>
                        {fornecedor.ativo ? 'Ativo' : 'Inativo'}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/fornecedores/${fornecedor.id}`) }}>
                          <Eye className="mr-2 h-4 w-4" />
                          Visualizar
                        </DropdownMenuItem>

                        {statusCadastro === 'pendente' ? (
                          <>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleApprove(fornecedor.id) }}>
                              <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />
                              Aprovar
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleReject(fornecedor.id) }}>
                              <XCircle className="mr-2 h-4 w-4 text-red-500" />
                              Rejeitar
                            </DropdownMenuItem>
                          </>
                        ) : (
                          <>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/fornecedores/${fornecedor.id}/editar`) }}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                handleToggleAtivo(fornecedor.id, fornecedor.ativo)
                              }}
                            >
                              <Power className="mr-2 h-4 w-4" />
                              {fornecedor.ativo ? 'Desativar' : 'Ativar'}
                            </DropdownMenuItem>
                          </>
                        )}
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

      {/* Dialog de Importacao */}
      <ImportarFornecedoresDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
      />
    </div>
  )
}
