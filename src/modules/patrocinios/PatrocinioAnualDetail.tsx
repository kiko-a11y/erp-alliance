import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, Plus, Trash2, ExternalLink, DollarSign, PiggyBank, TrendingUp, Wallet } from 'lucide-react'
import { formatBRL, parseBRL } from '@/lib/formatters'
import {
  usePatrocinioAnual,
  usePatrocinioParcelas,
  usePatrocinioApropriacoes,
  useCreateApropriacao,
  useDeleteApropriacao,
  useProjetosParaApropriacao,
  STATUS_PATROCINIO_LABELS,
  STATUS_PATROCINIO_COLORS,
} from './usePatrociniosAnuais'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function maskBRL(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const num = parseInt(digits, 10) / 100
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatDateBR(date: string | null | undefined): string {
  if (!date) return '—'
  if (/^\d{4}-\d{2}-\d{2}/.test(date)) {
    const [year, month, day] = date.substring(0, 10).split('-')
    return `${day}/${month}/${year}`
  }
  return date
}

// ---------------------------------------------------------------------------
// CR status maps
// ---------------------------------------------------------------------------

const CR_STATUS_LABELS: Record<string, string> = {
  a_faturar: 'A Faturar',
  faturado: 'Faturado',
  a_receber: 'A Receber',
  parcial: 'Parcial',
  recebido: 'Recebido',
  conciliado: 'Conciliado',
}

const CR_STATUS_COLORS: Record<string, string> = {
  a_faturar: 'bg-gray-100 text-gray-800',
  faturado: 'bg-blue-100 text-blue-800',
  a_receber: 'bg-yellow-100 text-yellow-800',
  parcial: 'bg-orange-100 text-orange-800',
  recebido: 'bg-green-100 text-green-800',
  conciliado: 'bg-green-100 text-green-800',
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PatrocinioAnualDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: patrocinio, isLoading } = usePatrocinioAnual(id!)
  const { data: parcelas = [] } = usePatrocinioParcelas(id!)
  const { data: apropriacoes = [] } = usePatrocinioApropriacoes(id!)
  const { data: projetos = [] } = useProjetosParaApropriacao()

  const createApropriacao = useCreateApropriacao()
  const deleteApropriacao = useDeleteApropriacao()

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [projetoId, setProjetoId] = useState('')
  const [valorStr, setValorStr] = useState('')
  const [observacao, setObservacao] = useState('')

  // ---------------------------------------------------------------------------
  // Loading / not found
  // ---------------------------------------------------------------------------

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  if (!patrocinio) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-muted-foreground">Patrocinio não encontrado</p>
        <Button variant="outline" onClick={() => navigate('/patrocinios-anuais')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------------------

  const valorTotal: number = patrocinio.valor_total ?? 0
  const valorRecebido: number = patrocinio.valor_recebido ?? 0
  const valorApropriado: number = patrocinio.valor_apropriado ?? 0
  const saldoDisponivel = valorTotal - valorApropriado
  const pctApropriado = valorTotal > 0 ? Math.min((valorApropriado / valorTotal) * 100, 100) : 0

  const statusLabel = STATUS_PATROCINIO_LABELS[patrocinio.status] ?? patrocinio.status
  const statusColor = STATUS_PATROCINIO_COLORS[patrocinio.status] ?? ''

  const totalApropriacoes = apropriacoes.reduce(
    (acc: number, a: { valor: number }) => acc + (a.valor ?? 0),
    0,
  )

  // ---------------------------------------------------------------------------
  // Apropriacao handlers
  // ---------------------------------------------------------------------------

  function resetDialog() {
    setProjetoId('')
    setValorStr('')
    setObservacao('')
  }

  function handleOpenDialog() {
    resetDialog()
    setDialogOpen(true)
  }

  function handleSaveApropriacao() {
    const valorCentavos = parseBRL(valorStr)

    if (valorCentavos <= 0) return
    if (valorCentavos > saldoDisponivel) return
    if (!projetoId) return

    createApropriacao.mutate(
      {
        patrocinio_id: id!,
        projeto_id: projetoId,
        valor: valorCentavos,
        observacao: observacao || undefined,
      },
      {
        onSuccess: () => {
          setDialogOpen(false)
          resetDialog()
        },
      },
    )
  }

  function handleDeleteApropriacao(apropriacaoId: string) {
    if (!window.confirm('Deseja realmente excluir esta apropriacao?')) return
    deleteApropriacao.mutate(apropriacaoId)
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/patrocinios-anuais')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">
            {patrocinio.empresa} — Patrocinio {patrocinio.tipo_patrocinio}
          </h1>
        </div>
        <Badge className={statusColor}>{statusLabel}</Badge>
      </div>

      {/* Section 1 — Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Valor Total</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(valorTotal)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recebido</CardTitle>
            <PiggyBank className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(valorRecebido)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Apropriado</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(valorApropriado)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Saldo Disponivel</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(saldoDisponivel)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>Apropriado</span>
          <span>{pctApropriado.toFixed(1)}%</span>
        </div>
        <div className="h-3 w-full rounded-full bg-gray-200">
          <div
            className="h-3 rounded-full bg-blue-500 transition-all"
            style={{ width: `${pctApropriado}%` }}
          />
        </div>
      </div>

      {/* Section 2 — Parcelas de Recebimento */}
      <Card>
        <CardHeader>
          <CardTitle>Parcelas de Recebimento</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">N.</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Data Prevista</TableHead>
                <TableHead>Status CR</TableHead>
                <TableHead>Valor Recebido</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {parcelas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Nenhuma parcela cadastrada.
                  </TableCell>
                </TableRow>
              ) : (
                parcelas.map((parcela, idx) => {
                  const crStatus: string | undefined = parcela.contas_receber?.status
                  const crValorRecebido: number | undefined = parcela.contas_receber?.valor_recebido
                  return (
                    <TableRow key={parcela.id ?? idx}>
                      <TableCell>{idx + 1}</TableCell>
                      <TableCell>{formatBRL(parcela.valor ?? 0)}</TableCell>
                      <TableCell>{formatDateBR(parcela.data_prevista)}</TableCell>
                      <TableCell>
                        {crStatus ? (
                          <Badge className={CR_STATUS_COLORS[crStatus] ?? ''}>
                            {CR_STATUS_LABELS[crStatus] ?? crStatus}
                          </Badge>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell>
                        {crValorRecebido != null ? formatBRL(crValorRecebido) : '—'}
                      </TableCell>
                      <TableCell>
                        {parcela.conta_receber_id && (
                          <Button variant="ghost" size="icon" asChild>
                            <Link to={`/contas-a-receber/${parcela.conta_receber_id}`}>
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Section 3 — Apropriacoes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Apropriacoes</CardTitle>
          <Button size="sm" onClick={handleOpenDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Apropriar em Projeto
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Projeto</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Observacao</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {apropriacoes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    Nenhuma apropriacao registrada.
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {apropriacoes.map((aprop) => (
                    <TableRow key={aprop.id}>
                      <TableCell>{aprop.projetos?.nome ?? '—'}</TableCell>
                      <TableCell>{formatBRL(aprop.valor ?? 0)}</TableCell>
                      <TableCell>{formatDateBR(aprop.data_apropriacao ?? aprop.created_at)}</TableCell>
                      <TableCell>{aprop.observacao ?? '—'}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteApropriacao(aprop.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="font-semibold">
                    <TableCell>Total</TableCell>
                    <TableCell>{formatBRL(totalApropriacoes)}</TableCell>
                    <TableCell />
                    <TableCell />
                    <TableCell />
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog — Apropriar em Projeto */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apropriar em Projeto</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Projeto */}
            <div className="space-y-2">
              <Label>Projeto</Label>
              <Select value={projetoId} onValueChange={setProjetoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um projeto" />
                </SelectTrigger>
                <SelectContent>
                  {projetos.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome} (BU: {p.bu_nome})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Valor */}
            <div className="space-y-2">
              <Label>Valor</Label>
              <Input
                value={valorStr}
                onChange={(e) => setValorStr(maskBRL(e.target.value))}
                placeholder="0,00"
              />
              <p className="text-sm text-muted-foreground">
                Saldo disponivel: {formatBRL(saldoDisponivel)}
              </p>
            </div>

            {/* Observacao */}
            <div className="space-y-2">
              <Label>Observacao</Label>
              <Textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Opcional"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSaveApropriacao}
              disabled={
                !projetoId ||
                parseBRL(valorStr) <= 0 ||
                parseBRL(valorStr) > saldoDisponivel ||
                createApropriacao.isPending
              }
            >
              {createApropriacao.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
