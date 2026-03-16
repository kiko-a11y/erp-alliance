import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Search, Trash2, Award, DollarSign, PiggyBank, TrendingUp } from 'lucide-react'
import { formatBRL, parseBRL } from '@/lib/formatters'
import HelpButton from '@/components/HelpButton'
import {
  usePatrociniosAnuais,
  useCreatePatrocinioAnual,
  TIPO_PATROCINIO_OPTIONS,
  STATUS_PATROCINIO_LABELS,
  STATUS_PATROCINIO_COLORS,
  type PatrocinioFilters,
  type ParcelaInput,
} from './usePatrociniosAnuais'
import type { TipoPatrocinio, StatusPatrocinioAnual } from '@/types'

// ---------- Helpers ----------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10)
  const reais = Math.floor(num / 100)
  const cents = num % 100
  const reaisStr = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${reaisStr},${cents.toString().padStart(2, '0')}`
}

function formatDateBR(dateStr: string): string {
  if (!dateStr) return ''
  const [year, month, day] = dateStr.split('-')
  return `${day}/${month}/${year}`
}

// ---------- Summary Card ----------

interface SummaryCardProps {
  title: string
  value: number
  icon: React.ReactNode
  color: string
}

function SummaryCard({ title, value, icon, color }: SummaryCardProps) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-6">
        <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{formatBRL(value)}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ---------- Badge helper ----------

function StatusBadge({ status }: { status: StatusPatrocinioAnual }) {
  const colorKey = STATUS_PATROCINIO_COLORS[status]
  const label = STATUS_PATROCINIO_LABELS[status]

  if (colorKey === 'success') {
    return <Badge variant="default" className="bg-green-100 text-green-800">{label}</Badge>
  }
  if (colorKey === 'destructive') {
    return <Badge variant="destructive">{label}</Badge>
  }
  return <Badge variant="secondary">{label}</Badge>
}

// ---------- Parcela row for dialog ----------

interface ParcelaFormRow {
  valor: string
  data_prevista: string
}

// ---------- Page ----------

export default function PatrociniosAnuaisPage() {
  const navigate = useNavigate()

  // Filters
  const [filters, setFilters] = useState<PatrocinioFilters>({
    page: 1,
    pageSize: 20,
  })
  const [busca, setBusca] = useState('')

  const { data: result, isLoading } = usePatrociniosAnuais(filters)
  const items = result?.data ?? []
  const totalCount = result?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / filters.pageSize))

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [empresa, setEmpresa] = useState('')
  const [tipo, setTipo] = useState<TipoPatrocinio>('Verba Direta')
  const [valorTotal, setValorTotal] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [observacao, setObservacao] = useState('')
  const [parcelas, setParcelas] = useState<ParcelaFormRow[]>([])

  const createMutation = useCreatePatrocinioAnual()

  // ---------- Summary ----------

  const totalContratado = items.reduce((acc, p) => acc + p.valor_total, 0)
  const totalRecebido = items.reduce((acc, p) => acc + p.valor_recebido, 0)
  const totalApropriado = items.reduce((acc, p) => acc + p.valor_apropriado, 0)
  const saldoDisponivel = items.reduce((acc, p) => acc + (p.valor_total - p.valor_apropriado), 0)

  // ---------- Search ----------

  function handleSearch() {
    setFilters((f) => ({ ...f, busca: busca || undefined, page: 1 }))
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSearch()
  }

  // ---------- Parcelas ----------

  function addParcela() {
    setParcelas((prev) => [...prev, { valor: '', data_prevista: '' }])
  }

  function removeParcela(index: number) {
    setParcelas((prev) => prev.filter((_, i) => i !== index))
  }

  function updateParcela(index: number, field: keyof ParcelaFormRow, value: string) {
    setParcelas((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const totalParcelas = parcelas.reduce((acc, p) => acc + parseBRL(p.valor), 0)
  const valorTotalCentavos = parseBRL(valorTotal)
  const parcelasExcedem = totalParcelas > valorTotalCentavos && valorTotalCentavos > 0

  // ---------- Dialog ----------

  function resetDialog() {
    setEmpresa('')
    setTipo('Verba Direta')
    setValorTotal('')
    setDataInicio('')
    setDataFim('')
    setObservacao('')
    setParcelas([])
  }

  function openDialog() {
    resetDialog()
    setDialogOpen(true)
  }

  async function handleSave() {
    if (!empresa || !valorTotal || !dataInicio || !dataFim) return

    const parcelasInput: ParcelaInput[] = parcelas
      .filter((p) => p.valor && p.data_prevista)
      .map((p) => ({
        valor: parseBRL(p.valor),
        data_prevista: p.data_prevista,
      }))

    await createMutation.mutateAsync({
      empresa,
      tipo_patrocinio: tipo,
      valor_total: valorTotalCentavos,
      data_inicio: dataInicio,
      data_fim: dataFim,
      observacao: observacao || undefined,
      parcelas: parcelasInput,
    })

    setDialogOpen(false)
    resetDialog()
  }

  // ---------- Render ----------

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Patrocínios Anuais</h1>
        <div className="flex items-center gap-2">
          <HelpButton pageId="patrocinios" />
          <Button onClick={openDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Patrocínio
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total Contratado"
          value={totalContratado}
          icon={<Award className="h-6 w-6 text-blue-600" />}
          color="bg-blue-50"
        />
        <SummaryCard
          title="Total Recebido"
          value={totalRecebido}
          icon={<DollarSign className="h-6 w-6 text-green-600" />}
          color="bg-green-50"
        />
        <SummaryCard
          title="Total Apropriado"
          value={totalApropriado}
          icon={<PiggyBank className="h-6 w-6 text-purple-600" />}
          color="bg-purple-50"
        />
        <SummaryCard
          title="Saldo Disponível"
          value={saldoDisponivel}
          icon={<TrendingUp className="h-6 w-6 text-amber-600" />}
          color="bg-amber-50"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[200px]">
          <Label>Buscar empresa</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Filtrar por empresa..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={handleKeyDown}
              className="pl-10"
            />
          </div>
        </div>

        <div className="w-[180px]">
          <Label>Tipo</Label>
          <Select
            value={filters.tipo ?? 'todos'}
            onValueChange={(v) =>
              setFilters((f) => ({
                ...f,
                tipo: v as TipoPatrocinio | 'todos',
                page: 1,
              }))
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              {TIPO_PATROCINIO_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-[180px]">
          <Label>Status</Label>
          <Select
            value={filters.status ?? 'todos'}
            onValueChange={(v) =>
              setFilters((f) => ({
                ...f,
                status: v as StatusPatrocinioAnual | 'todos',
                page: 1,
              }))
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              {(Object.keys(STATUS_PATROCINIO_LABELS) as StatusPatrocinioAnual[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_PATROCINIO_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button variant="secondary" onClick={handleSearch}>
          <Search className="mr-2 h-4 w-4" />
          Buscar
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Empresa</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Valor Total</TableHead>
              <TableHead className="text-right">Recebido</TableHead>
              <TableHead className="text-right">Apropriado</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead>Período</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  Carregando...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center">
                  Nenhum patrocínio encontrado.
                </TableCell>
              </TableRow>
            ) : (
              items.map((pat) => (
                <TableRow
                  key={pat.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => navigate(`/patrocinios-anuais/${pat.id}`)}
                >
                  <TableCell className="font-medium">{pat.empresa}</TableCell>
                  <TableCell>{pat.tipo_patrocinio}</TableCell>
                  <TableCell className="text-right">{formatBRL(pat.valor_total)}</TableCell>
                  <TableCell className="text-right">{formatBRL(pat.valor_recebido)}</TableCell>
                  <TableCell className="text-right">{formatBRL(pat.valor_apropriado)}</TableCell>
                  <TableCell className="text-right">
                    {formatBRL(pat.valor_total - pat.valor_apropriado)}
                  </TableCell>
                  <TableCell>
                    {formatDateBR(pat.data_inicio)} a {formatDateBR(pat.data_fim)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={pat.status} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {totalCount} registro{totalCount !== 1 ? 's' : ''} encontrado{totalCount !== 1 ? 's' : ''}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={filters.page <= 1}
            onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
          >
            Anterior
          </Button>
          <span className="text-sm">
            Página {filters.page} de {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={filters.page >= totalPages}
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
          >
            Próxima
          </Button>
        </div>
      </div>

      {/* Dialog: Novo Patrocínio */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo Patrocínio</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Empresa */}
            <div>
              <Label htmlFor="pat-empresa">Empresa</Label>
              <Input
                id="pat-empresa"
                value={empresa}
                onChange={(e) => setEmpresa(e.target.value)}
                placeholder="Nome da empresa patrocinadora"
              />
            </div>

            {/* Tipo */}
            <div>
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoPatrocinio)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPO_PATROCINIO_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Valor Total */}
            <div>
              <Label htmlFor="pat-valor">Valor Total</Label>
              <Input
                id="pat-valor"
                value={valorTotal}
                onChange={(e) => setValorTotal(maskBRL(e.target.value))}
                placeholder="0,00"
              />
            </div>

            {/* Datas */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="pat-inicio">Data Início</Label>
                <Input
                  id="pat-inicio"
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pat-fim">Data Fim</Label>
                <Input
                  id="pat-fim"
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                />
              </div>
            </div>

            {/* Observação */}
            <div>
              <Label htmlFor="pat-obs">Observação</Label>
              <Textarea
                id="pat-obs"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Opcional"
                rows={3}
              />
            </div>

            {/* Parcelas */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Parcelas</Label>
                <Button type="button" variant="outline" size="sm" onClick={addParcela}>
                  <Plus className="mr-1 h-3 w-3" />
                  Adicionar Parcela
                </Button>
              </div>

              {parcelas.length > 0 && (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[60px]">Nº</TableHead>
                        <TableHead>Valor</TableHead>
                        <TableHead>Data Prevista</TableHead>
                        <TableHead className="w-[60px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parcelas.map((parcela, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{idx + 1}</TableCell>
                          <TableCell>
                            <Input
                              value={parcela.valor}
                              onChange={(e) =>
                                updateParcela(idx, 'valor', maskBRL(e.target.value))
                              }
                              placeholder="0,00"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="date"
                              value={parcela.data_prevista}
                              onChange={(e) =>
                                updateParcela(idx, 'data_prevista', e.target.value)
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeParcela(idx)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {parcelas.length > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span>
                    Total das parcelas:{' '}
                    <strong>{formatBRL(totalParcelas)}</strong>
                  </span>
                  {parcelasExcedem && (
                    <span className="text-destructive font-medium">
                      Total das parcelas excede o valor total do patrocínio
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={
                !empresa ||
                !valorTotal ||
                !dataInicio ||
                !dataFim ||
                createMutation.isPending
              }
            >
              {createMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
