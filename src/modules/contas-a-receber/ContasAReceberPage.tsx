import { useState, useMemo, useCallback, useRef } from 'react'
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
  Download,
  AlertTriangle,
  DollarSign,
  Trash2,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import HelpButton from '@/components/HelpButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import {
  useContasReceber,
  useContasReceberTotais,
  useTotaisReceberPorBU,
  useClientesSelect,
  useDeleteContaReceber,
  STATUS_CR_LABELS,
  STATUS_CR_VARIANT,
  fetchContasReceberForExport,
  type ContaReceberFilters,
} from './useContasReceber'
import type { StatusContaReceber, ContaReceber } from '@/types'
import RegistrarRecebimentoDialog from './RegistrarRecebimentoDialog'

const PAGE_SIZE = 20

export default function ContasAReceberPage() {
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<StatusContaReceber | 'todos' | 'inadimplente'>('todos')
  const [buFiltro, setBuFiltro] = useState('todos')
  const [clienteFiltro, setClienteFiltro] = useState('todos')
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const [contaParaRecebimento, setContaParaRecebimento] = useState<ContaReceber | null>(null)
  const deleteMut = useDeleteContaReceber()

  // Debounce
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters: ContaReceberFilters = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      status: statusFiltro === 'todos' ? 'todos' : statusFiltro,
      bu_id: buFiltro !== 'todos' ? buFiltro : undefined,
      cliente_id: clienteFiltro !== 'todos' ? clienteFiltro : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [buscaDebounced, statusFiltro, buFiltro, clienteFiltro, page]
  )

  const totaisFilters: Omit<ContaReceberFilters, 'page' | 'pageSize'> = useMemo(
    () => ({
      busca: buscaDebounced || undefined,
      status: statusFiltro,
      bu_id: buFiltro !== 'todos' ? buFiltro : undefined,
      cliente_id: clienteFiltro !== 'todos' ? clienteFiltro : undefined,
    }),
    [buscaDebounced, statusFiltro, buFiltro, clienteFiltro]
  )

  const { data, isLoading, error } = useContasReceber(filters)
  const { data: totais } = useContasReceberTotais(totaisFilters)
  const { data: totaisBU } = useTotaisReceberPorBU(totaisFilters)
  const { data: bus } = useBusinessUnitsSelect()
  const { data: clientes } = useClientesSelect()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  const hoje = new Date().toISOString().split('T')[0]

  // Exportar
  const handleExport = useCallback(async () => {
    setExporting(true)
    try {
      const { page: _p, pageSize: _ps, ...rest } = filters
      const contas = await fetchContasReceberForExport(rest)

      const rows = contas.map((c) => ({
        'Projeto': c.projetos?.nome ?? '',
        'Cliente': c.clientes?.razao_social ?? 'Interno',
        'BU': c.business_units?.nome ?? '',
        'Tipo Receita': c.tipo_receita ?? '',
        'Descricao': c.descricao ?? '',
        'Parcela': c.parcela_numero && c.parcela_total ? `${c.parcela_numero}/${c.parcela_total}` : '',
        'Valor': (c.valor ?? 0) / 100,
        'Valor Recebido': (c.valor_recebido ?? 0) / 100,
        'Saldo': ((c.valor ?? 0) - (c.valor_recebido ?? 0)) / 100,
        'Data Prevista': c.data_prevista ?? '',
        'Data Recebimento': c.data_recebimento ?? '',
        'NF Emitida': c.nf_emitida ? 'Sim' : 'Nao',
        'Numero NF': c.numero_nf ?? '',
        'Status': STATUS_CR_LABELS[c.status] ?? c.status,
        'Observacao': c.observacao ?? '',
      }))

      const ws = XLSX.utils.json_to_sheet(rows)
      ws['!cols'] = [
        { wch: 30 }, { wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 30 },
        { wch: 8 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
        { wch: 12 }, { wch: 15 }, { wch: 10 }, { wch: 12 },
        { wch: 12 }, { wch: 30 },
      ]
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Contas a Receber')
      const hojeStr = new Date().toISOString().split('T')[0]
      XLSX.writeFile(wb, `contas_receber_${hojeStr}.xlsx`)
    } finally {
      setExporting(false)
    }
  }, [filters])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Contas a Receber</h1>
          <p className="text-sm text-slate-500">
            {data
              ? `${data.count} conta${data.count !== 1 ? 's' : ''} cadastrada${data.count !== 1 ? 's' : ''}`
              : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="contas-a-receber" />
          <Button variant="outline" onClick={handleExport} disabled={exporting}>
            <Download className="h-4 w-4" />
            {exporting ? 'Exportando...' : 'Exportar'}
          </Button>
          <Button onClick={() => navigate('/contas-a-receber/nova')}>
            <Plus className="h-4 w-4" />
            Nova Conta a Receber
          </Button>
        </div>
      </div>

      {/* Cards resumo — Total Geral */}
      {totais && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-slate-500 uppercase">Total a Receber</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold text-slate-800 font-mono">{formatBRL(totais.totalValor - totais.totalRecebido)}</p>
              <p className="text-xs text-slate-400">{totais.quantidade} conta{totais.quantidade !== 1 ? 's' : ''}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-slate-500 uppercase">Total Recebido</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold text-green-600 font-mono">{formatBRL(totais.totalRecebido)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-slate-500 uppercase flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 text-red-500" /> Inadimplente
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold text-red-600 font-mono">{formatBRL(totais.totalInadimplente)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-slate-500 uppercase">Quantidade</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-bold text-slate-800">{totais.quantidade}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Totais por BU */}
      {totaisBU && totaisBU.porBU.length > 1 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {totaisBU.porBU.map((bu) => (
            <Card key={bu.buId}>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wide truncate">{bu.buNome}</p>
                <p className="text-lg font-bold text-slate-800 mt-1">{formatBRL(bu.total - bu.recebido)}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-green-600">Rec: {formatBRL(bu.recebido)}</span>
                  {bu.inadimplente > 0 && (
                    <span className="text-xs text-red-500">Inad: {formatBRL(bu.inadimplente)}</span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{bu.count} conta{bu.count !== 1 ? 's' : ''}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por descricao, numero NF..."
            value={busca}
            onChange={(e) => handleBuscaChange(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="h-4 w-4 text-slate-400" />

          {bus && bus.length > 0 && (
            <Select
              value={buFiltro}
              onValueChange={(v) => { setBuFiltro(v); setPage(1) }}
            >
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="BU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas BUs</SelectItem>
                {bus.map((bu) => (
                  <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {clientes && clientes.length > 0 && (
            <Select
              value={clienteFiltro}
              onValueChange={(v) => { setClienteFiltro(v); setPage(1) }}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Cliente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos Clientes</SelectItem>
                {clientes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.razao_social}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select
            value={statusFiltro}
            onValueChange={(v) => {
              setStatusFiltro(v as StatusContaReceber | 'todos' | 'inadimplente')
              setPage(1)
            }}
          >
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="a_faturar">A Faturar</SelectItem>
              <SelectItem value="faturado">Faturado</SelectItem>
              <SelectItem value="a_receber">A Receber</SelectItem>
              <SelectItem value="recebido">Recebido</SelectItem>
              <SelectItem value="conciliado">Conciliado</SelectItem>
              <SelectItem value="inadimplente">Inadimplentes</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Erro ao carregar contas a receber: {error.message}
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Projeto</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Descricao</TableHead>
              <TableHead>Parcela</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">Recebido</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-36" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))
            ) : data?.data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center text-slate-500">
                  {buscaDebounced || statusFiltro !== 'todos' || buFiltro !== 'todos' || clienteFiltro !== 'todos'
                    ? 'Nenhuma conta encontrada com esses filtros.'
                    : 'Nenhuma conta a receber cadastrada ainda.'}
                </TableCell>
              </TableRow>
            ) : (
              data?.data.map((conta) => {
                const vencido =
                  conta.data_prevista &&
                  conta.data_prevista < hoje &&
                  !['recebido', 'conciliado'].includes(conta.status)

                return (
                  <TableRow
                    key={conta.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/contas-a-receber/${conta.id}`)}
                  >
                    <TableCell>
                      <p className="font-medium text-slate-800 max-w-[200px] truncate">
                        {conta.projetos?.nome || '-'}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {conta.clientes?.razao_social || 'Interno'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600 max-w-[200px] truncate">
                      {conta.descricao || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {conta.parcela_numero && conta.parcela_total
                        ? `${conta.parcela_numero}/${conta.parcela_total}`
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {formatBRL(conta.valor)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-green-600">
                      {formatBRL(conta.valor_recebido)}
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className={vencido ? 'text-red-600 font-medium' : 'text-slate-500'}>
                        {conta.data_prevista
                          ? new Date(conta.data_prevista + 'T00:00:00').toLocaleDateString('pt-BR')
                          : '-'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant={STATUS_CR_VARIANT[conta.status] || 'default'}>
                          {STATUS_CR_LABELS[conta.status] || conta.status}
                        </Badge>
                        {vencido && (
                          <Badge variant="destructive" className="text-[10px] px-1">
                            Vencido
                          </Badge>
                        )}
                      </div>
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
                              navigate(`/contas-a-receber/${conta.id}`)
                            }}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            Visualizar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/contas-a-receber/${conta.id}/editar`)
                            }}
                          >
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          {!['recebido', 'conciliado'].includes(conta.status) && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                setContaParaRecebimento(conta)
                              }}
                            >
                              <DollarSign className="mr-2 h-4 w-4" />
                              Registrar Recebimento
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              // setTimeout para rodar depois que o dropdown fechar
                              setTimeout(() => {
                                if (window.confirm('Tem certeza que deseja excluir esta conta a receber?')) {
                                  deleteMut.mutateAsync(conta.id).catch((err) => {
                                    alert(`Erro ao excluir: ${err?.message || 'Erro desconhecido'}`)
                                  })
                                }
                              }, 100)
                            }}
                            className="text-red-600 focus:text-red-600"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Excluir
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

      {/* Dialog registrar recebimento rapido */}
      {contaParaRecebimento && (
        <RegistrarRecebimentoDialog
          open={!!contaParaRecebimento}
          onOpenChange={(open) => {
            if (!open) setContaParaRecebimento(null)
          }}
          conta={contaParaRecebimento}
        />
      )}
    </div>
  )
}
