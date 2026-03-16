import { useState } from 'react'
import { ArrowRightLeft, Plus, Check, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { formatBRL, parseBRL } from '@/lib/formatters'
import { useContasBancariasSelect } from './useContasBancarias'
import {
  useTransferencias,
  useCreateTransferencia,
  useUpdateTransferenciaStatus,
} from './useTransferencias'
import { useAuth } from '@/contexts/AuthContext'

const STATUS_LABELS: Record<string, { label: string; variant: 'warning' | 'success' | 'destructive' }> = {
  pendente: { label: 'Pendente', variant: 'warning' },
  realizada: { label: 'Realizada', variant: 'success' },
  cancelada: { label: 'Cancelada', variant: 'destructive' },
}

export default function TransferenciasSection() {
  const { user } = useAuth()
  const { data: transferencias, isLoading } = useTransferencias()
  const { data: contas } = useContasBancariasSelect()
  const createMutation = useCreateTransferencia()
  const updateMutation = useUpdateTransferenciaStatus()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({
    conta_origem_id: '',
    conta_destino_id: '',
    valor: '',
    data_transferencia: new Date().toISOString().substring(0, 10),
    descricao: '',
  })

  async function handleSubmit() {
    if (!form.conta_origem_id || !form.conta_destino_id || !form.valor) return
    const valor = parseBRL(form.valor)
    if (valor <= 0) return

    await createMutation.mutateAsync({
      conta_origem_id: form.conta_origem_id,
      conta_destino_id: form.conta_destino_id,
      valor,
      data_transferencia: form.data_transferencia,
      descricao: form.descricao || undefined,
      created_by: user?.id,
    })

    setDialogOpen(false)
    setForm({
      conta_origem_id: '',
      conta_destino_id: '',
      valor: '',
      data_transferencia: new Date().toISOString().substring(0, 10),
      descricao: '',
    })
  }

  async function handleRealizarTransferencia(id: string) {
    await updateMutation.mutateAsync({ id, status: 'realizada' })
  }

  async function handleCancelarTransferencia(id: string) {
    await updateMutation.mutateAsync({ id, status: 'cancelada' })
  }

  const saving = createMutation.isPending
  const canSubmit = !!form.conta_origem_id && !!form.conta_destino_id &&
    form.conta_origem_id !== form.conta_destino_id &&
    parseBRL(form.valor) > 0 && !!form.data_transferencia

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" />
            Transferencias entre Contas
          </CardTitle>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Nova Transferencia
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : !transferencias || transferencias.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Nenhuma transferencia registrada.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead />
                <TableHead>Destino</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Descricao</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {transferencias.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="text-sm text-slate-600">
                    {new Date(t.data_transferencia + 'T00:00:00').toLocaleDateString('pt-BR')}
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {t.conta_origem?.nome || '—'}
                  </TableCell>
                  <TableCell className="text-center text-slate-400">
                    <ArrowRightLeft className="h-3.5 w-3.5 inline" />
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {t.conta_destino?.nome || '—'}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-bold text-slate-700">
                    {formatBRL(t.valor)}
                  </TableCell>
                  <TableCell className="text-sm text-slate-500 max-w-[200px] truncate">
                    {t.descricao || '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_LABELS[t.status]?.variant || 'default'}>
                      {STATUS_LABELS[t.status]?.label || t.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {t.status === 'pendente' && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                          onClick={() => handleRealizarTransferencia(t.id)}
                          title="Marcar como realizada"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleCancelarTransferencia(t.id)}
                          title="Cancelar"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {/* Dialog Nova Transferencia */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova Transferencia</DialogTitle>
            <DialogDescription>
              Registrar movimentacao entre contas bancarias.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Conta Origem *</Label>
              <Select
                value={form.conta_origem_id}
                onValueChange={(v) => setForm((f) => ({ ...f, conta_origem_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a conta de saida..." />
                </SelectTrigger>
                <SelectContent>
                  {(contas || []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome} ({c.banco_nome})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Conta Destino *</Label>
              <Select
                value={form.conta_destino_id}
                onValueChange={(v) => setForm((f) => ({ ...f, conta_destino_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a conta de entrada..." />
                </SelectTrigger>
                <SelectContent>
                  {(contas || [])
                    .filter((c) => c.id !== form.conta_origem_id)
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nome} ({c.banco_nome})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Valor *</Label>
              <Input
                type="text"
                placeholder="R$ 0,00"
                value={form.valor}
                onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Data *</Label>
              <Input
                type="date"
                value={form.data_transferencia}
                onChange={(e) => setForm((f) => ({ ...f, data_transferencia: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Descricao</Label>
              <Input
                type="text"
                placeholder="Ex: Reforco de caixa"
                value={form.descricao}
                onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={!canSubmit || saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
