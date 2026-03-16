import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  Ticket,
  CheckCircle2,
  Repeat,
  Search,
  Loader2,
  Filter,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { formatBRL } from '@/lib/formatters'
import {
  usePublicoList,
  useEventosSelect,
  useBiEventosKPIs,
  useBiDistribuicaoSexo,
  useBiFaixaEtaria,
  useBiEvolucaoPublico,
  useBiTopEventosFaturamento,
  type CrmEventosFilters,
} from './useCrmEventos'
import { supabase } from '@/lib/supabase'

const PAGE_SIZE = 25

const SEXO_COLORS: Record<string, string> = {
  M: '#3b82f6',
  F: '#ec4899',
  NI: '#94a3b8',
}

const SEXO_LABELS: Record<string, string> = {
  M: 'Masculino',
  F: 'Feminino',
  NI: 'Nao Informado',
}

const MESES_LABEL: Record<string, string> = {
  '01': 'Jan',
  '02': 'Fev',
  '03': 'Mar',
  '04': 'Abr',
  '05': 'Mai',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Ago',
  '09': 'Set',
  '10': 'Out',
  '11': 'Nov',
  '12': 'Dez',
}

function formatCPF(cpf: string): string {
  if (!cpf || cpf.length !== 11) return cpf || '-'
  return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`
}

function formatDate(d: string | null): string {
  if (!d) return '-'
  if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
    const [year, month, day] = d.substring(0, 10).split('-')
    return `${day}/${month}/${year}`
  }
  return d
}

function formatMesLabel(mes: string): string {
  // mes = 'YYYY-MM'
  const parts = mes.split('-')
  if (parts.length !== 2) return mes
  const label = MESES_LABEL[parts[1]] || parts[1]
  return `${label}/${parts[0].slice(2)}`
}

interface BU {
  id: string
  nome: string
}

export default function CrmEventosPage() {
  const navigate = useNavigate()

  // Filters
  const [busca, setBusca] = useState('')
  const [eventoId, setEventoId] = useState('')
  const [buId, setBuId] = useState('')
  const [sexo, setSexo] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [page, setPage] = useState(1)

  // BUs
  const [bus, setBus] = useState<BU[]>([])
  useEffect(() => {
    async function fetchBUs() {
      const { data } = await supabase
        .from('business_units')
        .select('id, nome')
        .order('nome')
      setBus((data ?? []) as BU[])
    }
    fetchBUs()
  }, [])

  const filters: CrmEventosFilters = {
    busca: busca || undefined,
    evento_ids: eventoId ? [eventoId] : undefined,
    bu_id: buId || undefined,
    sexo: sexo || undefined,
    data_inicio: dataInicio || undefined,
    data_fim: dataFim || undefined,
    page,
    pageSize: PAGE_SIZE,
  }

  const biFilters = {
    busca: filters.busca,
    evento_ids: filters.evento_ids,
    bu_id: filters.bu_id,
    sexo: filters.sexo,
    data_inicio: filters.data_inicio,
    data_fim: filters.data_fim,
  }

  // Queries
  const { data: listData, isLoading: listLoading } = usePublicoList(filters)
  const { data: eventos } = useEventosSelect()
  const { data: kpis } = useBiEventosKPIs(biFilters)
  const { data: sexoData } = useBiDistribuicaoSexo(biFilters)
  const { data: faixaData } = useBiFaixaEtaria(biFilters)
  const { data: evolucaoData } = useBiEvolucaoPublico(biFilters)
  const { data: topEventosData } = useBiTopEventosFaturamento(biFilters)

  const publico = listData?.data ?? []
  const total = listData?.count ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)

  // Chart data preparation
  const pieData = (sexoData ?? []).map((s) => ({
    name: SEXO_LABELS[s.sexo] || s.sexo,
    value: s.count,
    sexo: s.sexo,
  }))

  const barFaixaData = faixaData ?? []

  const lineData = (evolucaoData ?? []).map((e) => ({
    ...e,
    label: formatMesLabel(e.mes),
  }))

  const topEventosChart = (topEventosData ?? []).map((e) => ({
    ...e,
    totalBRL: e.total / 100,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">CRM Publico</h1>
        <p className="text-muted-foreground">
          Analise de publico dos eventos
        </p>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="text-sm font-medium mb-1 block">Buscar</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Nome, CPF ou email..."
                  value={busca}
                  onChange={(e) => {
                    setBusca(e.target.value)
                    setPage(1)
                  }}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="min-w-[200px]">
              <label className="text-sm font-medium mb-1 block">Evento</label>
              <Select
                value={eventoId}
                onValueChange={(v) => {
                  setEventoId(v === '__all__' ? '' : v)
                  setPage(1)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos os eventos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos os eventos</SelectItem>
                  {(eventos ?? []).map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>
                      {ev.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-[160px]">
              <label className="text-sm font-medium mb-1 block">BU</label>
              <Select
                value={buId}
                onValueChange={(v) => {
                  setBuId(v === '__all__' ? '' : v)
                  setPage(1)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todas as BUs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todas as BUs</SelectItem>
                  {bus.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-[140px]">
              <label className="text-sm font-medium mb-1 block">Sexo</label>
              <Select
                value={sexo}
                onValueChange={(v) => {
                  setSexo(v === '__all__' ? '' : v)
                  setPage(1)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos</SelectItem>
                  <SelectItem value="M">Masculino</SelectItem>
                  <SelectItem value="F">Feminino</SelectItem>
                  <SelectItem value="NI">Nao Informado</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-[140px]">
              <label className="text-sm font-medium mb-1 block">De</label>
              <Input
                type="date"
                value={dataInicio}
                onChange={(e) => {
                  setDataInicio(e.target.value)
                  setPage(1)
                }}
              />
            </div>

            <div className="min-w-[140px]">
              <label className="text-sm font-medium mb-1 block">Ate</label>
              <Input
                type="date"
                value={dataFim}
                onChange={(e) => {
                  setDataFim(e.target.value)
                  setPage(1)
                }}
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setBusca('')
                setEventoId('')
                setBuId('')
                setSexo('')
                setDataInicio('')
                setDataFim('')
                setPage(1)
              }}
            >
              <Filter className="h-4 w-4 mr-1" />
              Limpar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Publico Unico</p>
                <p className="text-2xl font-bold">
                  {kpis ? kpis.totalPublico.toLocaleString('pt-BR') : '-'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-100 p-2">
                <Ticket className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Ticket Medio</p>
                <p className="text-2xl font-bold">
                  {kpis ? formatBRL(kpis.ticketMedio) : '-'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-100 p-2">
                <CheckCircle2 className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Taxa de Check-in</p>
                <p className="text-2xl font-bold">
                  {kpis ? `${kpis.taxaCheckin}%` : '-'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-100 p-2">
                <Repeat className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Recorrencia Media</p>
                <p className="text-2xl font-bold">
                  {kpis ? `${kpis.recorrenciaMedia} eventos/pessoa` : '-'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Distribuicao por Sexo */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribuicao por Sexo</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={(({ name, percent }: { name: string; percent: number }) =>
                      `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                    ) as any}
                  >
                    {pieData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={SEXO_COLORS[entry.sexo] || '#94a3b8'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={((value: number) => [
                      value.toLocaleString('pt-BR'),
                      'Pessoas',
                    ]) as any}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-muted-foreground">
                Sem dados
              </div>
            )}
          </CardContent>
        </Card>

        {/* Faixa Etaria */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Faixa Etaria</CardTitle>
          </CardHeader>
          <CardContent>
            {barFaixaData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={barFaixaData}
                  layout="vertical"
                  margin={{ left: 40, right: 20, top: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="faixa" type="category" width={50} />
                  <Tooltip
                    formatter={((value: number) => [
                      value.toLocaleString('pt-BR'),
                      'Pessoas',
                    ]) as any}
                  />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-muted-foreground">
                Sem dados
              </div>
            )}
          </CardContent>
        </Card>

        {/* Evolucao de Publico */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Evolucao de Publico</CardTitle>
          </CardHeader>
          <CardContent>
            {lineData.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart
                  data={lineData}
                  margin={{ left: 10, right: 20, top: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip
                    formatter={((value: number) => [
                      value.toLocaleString('pt-BR'),
                      'Publico unico',
                    ]) as any}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-muted-foreground">
                Sem dados
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Eventos por Faturamento */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Eventos por Faturamento</CardTitle>
          </CardHeader>
          <CardContent>
            {topEventosChart.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={topEventosChart}
                  layout="vertical"
                  margin={{ left: 80, right: 20, top: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) =>
                      v.toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                        maximumFractionDigits: 0,
                      })
                    }
                  />
                  <YAxis
                    dataKey="nome"
                    type="category"
                    width={75}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={((value: number) => [
                      value.toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                      }),
                      'Faturamento',
                    ]) as any}
                  />
                  <Bar
                    dataKey="totalBRL"
                    fill="#10b981"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-muted-foreground">
                Sem dados
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabela */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Publico ({total.toLocaleString('pt-BR')} pessoas)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {listLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Carregando...</span>
            </div>
          ) : publico.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Nenhum registro encontrado
            </div>
          ) : (
            <>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>CPF</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead className="text-center">Eventos</TableHead>
                      <TableHead className="text-right">Total Gasto</TableHead>
                      <TableHead>Ultimo Evento</TableHead>
                      <TableHead className="text-center">Recorrente</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {publico.map((row) => (
                      <TableRow
                        key={row.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => navigate(`/crm-eventos/${row.cpf}`)}
                      >
                        <TableCell className="font-mono text-sm">
                          {formatCPF(row.cpf)}
                        </TableCell>
                        <TableCell className="font-medium">
                          {row.nome || '-'}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {row.email || '-'}
                        </TableCell>
                        <TableCell className="text-center">
                          {row.total_ingressos ?? 0}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatBRL(row.total_gasto ?? 0)}
                        </TableCell>
                        <TableCell>
                          {formatDate(row.ultimo_evento_data)}
                        </TableCell>
                        <TableCell className="text-center">
                          {(row.total_ingressos ?? 0) > 1 ? (
                            <Badge className="bg-green-100 text-green-700 border-green-200">
                              Sim
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              Nao
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Paginacao */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Pagina {page} de {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Proximo
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
