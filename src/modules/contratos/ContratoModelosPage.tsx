import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Power,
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
import {
  useContratoModelos,
  useToggleContratoModeloAtivo,
  type ContratoModeloFilters,
} from './useContratoModelos'
import { useBusinessUnits } from '@/modules/projetos/useProjetos'
import type { TipoContratoDoc } from '@/types'

const PAGE_SIZE = 20

const TIPO_LABELS: Record<TipoContratoDoc, string> = {
  fornecedor: 'Fornecedor',
  cliente: 'Cliente',
  prestacao_servico: 'Prestacao de Servico',
  outro: 'Outro',
}

export default function ContratoModelosPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState<string>('')
  const [buFiltro, setBuFiltro] = useState<string>('')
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

  const filters: ContratoModeloFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      tipo: (tipoFiltro || undefined) as TipoContratoDoc | undefined,
      bu_id: buFiltro || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, tipoFiltro, buFiltro, page]
  )

  const { data, isLoading, error } = useContratoModelos(filters)
  const toggleAtivo = useToggleContratoModeloAtivo()
  const { data: bus } = useBusinessUnits()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  function handleToggleAtivo(id: string, currentAtivo: boolean) {
    toggleAtivo.mutate({ id, ativo: !currentAtivo })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Modelos de Contrato</h1>
          <p className="text-sm text-slate-500">
            {data
              ? `${data.count} modelo${data.count !== 1 ? 's' : ''} cadastrado${data.count !== 1 ? 's' : ''}`
              : 'Carregando...'}
          </p>
        </div>
        <Button onClick={() => navigate('/contratos/modelos/novo')}>
          <Plus className="h-4 w-4" />
          Novo Modelo
        </Button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por nome ou descricao..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <Select
            value={tipoFiltro}
            onValueChange={(v) => {
              setTipoFiltro(v === '_all' ? '' : v)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos os tipos</SelectItem>
              {(Object.keys(TIPO_LABELS) as TipoContratoDoc[]).map((tipo) => (
                <SelectItem key={tipo} value={tipo}>
                  {TIPO_LABELS[tipo]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={buFiltro}
            onValueChange={(v) => {
              setBuFiltro(v === '_all' ? '' : v)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Business Unit" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todas BUs</SelectItem>
              {bus?.map((bu) => (
                <SelectItem key={bu.id} value={bu.id}>
                  {bu.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar modelos: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>BU</TableHead>
              <TableHead>Variaveis</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                  {buscaDebounced || tipoFiltro || buFiltro
                    ? 'Nenhum modelo encontrado com esses filtros.'
                    : 'Nenhum modelo de contrato cadastrado ainda.'}
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((modelo) => (
                <TableRow key={modelo.id} className="cursor-pointer" onClick={() => navigate(`/contratos/modelos/${modelo.id}`)}>
                  <TableCell>
                    <div>
                      <p className="font-medium text-slate-800">{modelo.nome}</p>
                      {modelo.descricao && (
                        <p className="text-xs text-slate-500 line-clamp-1">
                          {modelo.descricao}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {TIPO_LABELS[modelo.tipo] || modelo.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {modelo.business_unit?.nome || (
                      <span className="text-xs text-slate-400">Todas</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {modelo.campos_variaveis?.length ?? 0}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={modelo.ativo ? 'success' : 'outline'}>
                      {modelo.ativo ? 'Ativo' : 'Inativo'}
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
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/contratos/modelos/${modelo.id}`)
                          }}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation()
                            handleToggleAtivo(modelo.id, modelo.ativo)
                          }}
                        >
                          <Power className="mr-2 h-4 w-4" />
                          {modelo.ativo ? 'Desativar' : 'Ativar'}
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
    </div>
  )
}
