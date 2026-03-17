import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Plus, Search, RefreshCw, Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { useBusinessUnitsSelect } from '@/modules/contas-a-pagar/useContasPagar'
import HelpButton from '@/components/HelpButton'
import { useDespesasRecorrentes, useGeracoesMensais } from './useDespesasRecorrentes'
import GerarLancamentosDialog from './GerarLancamentosDialog'

type TabAtiva = 'cadastros' | 'historico'

const TIPO_LABELS: Record<string, string> = {
  fixa: 'Fixa',
  fixa_variavel: 'Fixa Var.',
  variavel: 'Variavel',
}

const TIPO_COLORS: Record<string, string> = {
  fixa: 'info',
  fixa_variavel: 'warning',
  variavel: 'secondary',
}

const FREQUENCIA_LABELS: Record<string, string> = {
  mensal: 'Mensal',
  bimestral: 'Bimestral',
  trimestral: 'Trimestral',
  semestral: 'Semestral',
  anual: 'Anual',
}

const PAGE_SIZE = 50


export default function DespesasRecorrentesPage() {
  const navigate = useNavigate()

  const [tabAtiva, setTabAtiva] = useState<TabAtiva>('cadastros')
  const [busca, setBusca] = useState('')
  const [buscaDebounced, setBuscaDebounced] = useState('')
  const [buFiltro, setBuFiltro] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleBuscaChange(value: string) {
    setBusca(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setBuscaDebounced(value)
      setPage(1)
    }, 400)
  }

  const filters = useMemo(() => ({
    busca: buscaDebounced || undefined,
    bu_id: buFiltro || undefined,
    ativa: undefined,
    page,
    pageSize: PAGE_SIZE,
  }), [buscaDebounced, buFiltro, page])

  const { data, isLoading, error } = useDespesasRecorrentes(filters)
  const { data: geracoes, isLoading: loadingGeracoes } = useGeracoesMensais()
  const { data: businessUnits } = useBusinessUnitsSelect()

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Despesas Recorrentes</h1>
          <p className="text-sm text-slate-500">
            {data ? `${data.count} cadastro${data.count !== 1 ? 's' : ''}` : 'Carregando...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpButton pageId="despesas-recorrentes" />
          <Button onClick={() => setDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-700">
            <RefreshCw className="h-4 w-4" />
            Gerar Lancamentos do Mes
          </Button>
          <Button onClick={() => navigate('/despesas-recorrentes/nova')}>
            <Plus className="h-4 w-4" />
            Nova Despesa
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant={tabAtiva === 'cadastros' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTabAtiva('cadastros')}
        >
          Despesas cadastradas
        </Button>
        <Button
          variant={tabAtiva === 'historico' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTabAtiva('historico')}
        >
          <Calendar className="h-4 w-4" />
          Historico Geracao
        </Button>
      </div>

      {tabAtiva === 'cadastros' && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[250px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Buscar por nome..."
                value={busca}
                onChange={(e) => handleBuscaChange(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={buFiltro} onValueChange={(v) => { setBuFiltro(v === '_all' ? '' : v); setPage(1) }}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Todas BUs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">Todas BUs</SelectItem>
                {businessUnits?.map((bu) => (
                  <SelectItem key={bu.id} value={bu.id}>{bu.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              Erro ao carregar despesas: {error.message}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="w-[100px]">Tipo</TableHead>
                  <TableHead>Plano de Contas</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead className="text-right">Valor Base</TableHead>
                  <TableHead className="w-[110px]">Frequencia</TableHead>
                  <TableHead className="w-[90px]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-14" /></TableCell>
                    </TableRow>
                  ))
                ) : !data?.data.length ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-slate-500">
                      {buscaDebounced || buFiltro
                        ? 'Nenhuma despesa encontrada com esses filtros.'
                        : 'Nenhuma despesa recorrente cadastrada.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  data.data.map((despesa: any) => (
                    <TableRow
                      key={despesa.id}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => navigate(`/despesas-recorrentes/${despesa.id}/editar`)}
                    >
                      <TableCell>
                        <p className="font-medium text-slate-800">{despesa.nome}</p>
                        {despesa.business_units?.nome && (
                          <p className="text-xs text-slate-400">{despesa.business_units.nome}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={(TIPO_COLORS[despesa.tipo] || 'secondary') as any}>
                          {TIPO_LABELS[despesa.tipo] || despesa.tipo}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {despesa.plano_contas_admin
                          ? `${despesa.plano_contas_admin.codigo} - ${despesa.plano_contas_admin.nome}`
                          : '-'}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {despesa.fornecedores?.razao_social ?? '-'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {despesa.tipo === 'variavel' ? (
                          <span className="text-slate-400">-</span>
                        ) : (
                          formatBRL(despesa.valor_base ?? 0)
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600">
                        {FREQUENCIA_LABELS[despesa.frequencia] || despesa.frequencia}
                      </TableCell>
                      <TableCell>
                        <Badge variant={despesa.ativa ? 'success' : 'secondary'}>
                          {despesa.ativa ? 'Ativa' : 'Inativa'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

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
        </>
      )}

      {tabAtiva === 'historico' && (
        <div className="rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Competencia</TableHead>
                <TableHead className="text-right">Lancamentos</TableHead>
                <TableHead className="text-right">Valor Total</TableHead>
                <TableHead>Gerado em</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingGeracoes ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  </TableRow>
                ))
              ) : !geracoes?.length ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-slate-500">
                    Nenhuma geracao registrada.
                  </TableCell>
                </TableRow>
              ) : (
                geracoes.map((g: any) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-medium text-slate-800">
                      {g.competencia}
                    </TableCell>
                    <TableCell className="text-right text-sm text-slate-700">
                      {g.total_lancamentos ?? 0}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {g.valor_total != null ? formatBRL(g.valor_total) : '-'}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {g.created_at
                        ? new Date(g.created_at).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <GerarLancamentosDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}
