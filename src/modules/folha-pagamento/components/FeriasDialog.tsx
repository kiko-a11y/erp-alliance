import { useState, useMemo } from 'react'
import { Loader2, Palmtree } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatBRL } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useCreateFerias } from '../useFuncionarios'
import type { Funcionario } from '@/types'

interface FeriasDialogProps {
  funcionario: Funcionario
  open: boolean
  onClose: () => void
}

export default function FeriasDialog({ funcionario, open, onClose }: FeriasDialogProps) {
  const { user } = useAuth()
  const createFerias = useCreateFerias()

  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [abonoPecuniario, setAbonoPecuniario] = useState(false)

  const dias = useMemo(() => {
    if (!dataInicio || !dataFim) return 0
    const start = new Date(dataInicio + 'T12:00:00')
    const end = new Date(dataFim + 'T12:00:00')
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
    return Math.max(0, diff)
  }, [dataInicio, dataFim])

  const salarioDiario = Math.round(funcionario.salario_bruto / 30)

  const valorFerias = salarioDiario * dias
  const valorTerco = Math.round(valorFerias / 3)
  const valorAbono = abonoPecuniario ? salarioDiario * 10 : 0
  const valorTotal = valorFerias + valorTerco + valorAbono

  async function handleSubmit() {
    if (!dataInicio || !dataFim || !user || dias <= 0) return

    await createFerias.mutateAsync({
      funcionario_id: funcionario.id,
      data_inicio: dataInicio,
      data_fim: dataFim,
      dias,
      abono_pecuniario: abonoPecuniario,
      valor_ferias: valorFerias,
      valor_terco: valorTerco,
      valor_abono: valorAbono,
      valor_total: valorTotal,
      created_by: user.id,
    })

    onClose()
  }

  if (!open) return null

  return (
    <Card className="border-emerald-200 bg-emerald-50">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2 text-emerald-800">
          <Palmtree className="h-4 w-4" />
          Programar Ferias - {funcionario.nome}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-sm">Data Inicio</Label>
            <Input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Data Fim</Label>
            <Input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Dias</Label>
            <Input value={dias} disabled />
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={abonoPecuniario}
            onChange={(e) => setAbonoPecuniario(e.target.checked)}
            className="h-4 w-4 accent-emerald-700 rounded"
          />
          <span className="text-sm">Abono pecuniario (vender 10 dias)</span>
        </label>

        {dias > 0 && (
          <div className="rounded-lg border border-emerald-200 bg-white p-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Valor ferias ({dias} dias)</span>
              <span className="font-mono">{formatBRL(valorFerias)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">1/3 constitucional</span>
              <span className="font-mono">{formatBRL(valorTerco)}</span>
            </div>
            {abonoPecuniario && (
              <div className="flex justify-between">
                <span className="text-slate-600">Abono pecuniario (10 dias)</span>
                <span className="font-mono">{formatBRL(valorAbono)}</span>
              </div>
            )}
            <div className="border-t border-slate-200 pt-1 flex justify-between font-bold">
              <span>Total</span>
              <span className="font-mono">{formatBRL(valorTotal)}</span>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSubmit}
            disabled={createFerias.isPending || dias <= 0 || !dataInicio || !dataFim}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {createFerias.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Programar Ferias
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
