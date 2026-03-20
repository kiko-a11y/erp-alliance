import { useState, useMemo } from 'react'
import { Loader2, FileX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatBRL } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useCreateRescisao } from '../useFuncionarios'
import type { Funcionario, TipoRescisao } from '@/types'

const TIPOS_RESCISAO: Array<{ value: TipoRescisao; label: string }> = [
  { value: 'sem_justa_causa', label: 'Sem justa causa' },
  { value: 'pedido_demissao', label: 'Pedido de demissao' },
  { value: 'justa_causa', label: 'Justa causa' },
  { value: 'acordo', label: 'Acordo (reforma trabalhista)' },
]

interface RescisaoDialogProps {
  funcionario: Funcionario
  open: boolean
  onClose: (desligou?: boolean) => void
}

export default function RescisaoDialog({ funcionario, open, onClose }: RescisaoDialogProps) {
  const { user } = useAuth()
  const createRescisao = useCreateRescisao()

  const [dataRescisao, setDataRescisao] = useState(new Date().toISOString().split('T')[0])
  const [tipo, setTipo] = useState<TipoRescisao>('sem_justa_causa')
  const [observacao, setObservacao] = useState('')

  const calc = useMemo(() => {
    const salario = funcionario.salario_bruto
    const salarioDiario = Math.round(salario / 30)
    const dataAdm = new Date(funcionario.data_admissao + 'T12:00:00')
    const dataResc = new Date(dataRescisao + 'T12:00:00')

    // Dias trabalhados no mes
    const diaDoMes = dataResc.getDate()
    const saldoSalario = salarioDiario * diaDoMes

    // Meses desde admissao (proporcional ferias)
    const mesesAdmissao = Math.max(1, Math.round((dataResc.getTime() - dataAdm.getTime()) / (1000 * 60 * 60 * 24 * 30)))
    const mesesNoAno = dataResc.getMonth() + 1

    // Anos trabalhados
    const anosTrabalhados = Math.max(1, Math.round((dataResc.getTime() - dataAdm.getTime()) / (1000 * 60 * 60 * 24 * 365)))

    // Ferias proporcionais (meses desde ultimo aniversario)
    const mesesProporcional = mesesAdmissao % 12 || 12
    const feriasProporcionais = Math.round((salario + Math.round(salario / 3)) * mesesProporcional / 12)

    // 13o proporcional
    const decimoTerceiro = funcionario.tem_decimo_terceiro ? Math.round(salario * mesesNoAno / 12) : 0

    // Terco constitucional das ferias
    const tercoFerias = Math.round(feriasProporcionais / 4) // ~1/3 do proporcional

    // Aviso previo (só sem_justa_causa e acordo)
    let avisoPrevio = 0
    if (tipo === 'sem_justa_causa') {
      const diasAviso = 30 + (anosTrabalhados * 3)
      avisoPrevio = salarioDiario * Math.min(diasAviso, 90)
    } else if (tipo === 'acordo') {
      const diasAviso = 30 + (anosTrabalhados * 3)
      avisoPrevio = Math.round(salarioDiario * Math.min(diasAviso, 90) / 2) // 50% no acordo
    }

    // Multa FGTS (40% sem justa causa, 20% acordo)
    const fgtsEstimadoMensal = Math.round(salario * 0.08)
    const fgtsAcumulado = fgtsEstimadoMensal * mesesAdmissao
    let multaFgts = 0
    if (tipo === 'sem_justa_causa') {
      multaFgts = Math.round(fgtsAcumulado * 0.40)
    } else if (tipo === 'acordo') {
      multaFgts = Math.round(fgtsAcumulado * 0.20)
    }

    const total = saldoSalario + feriasProporcionais + tercoFerias + decimoTerceiro + avisoPrevio + multaFgts

    return {
      saldoSalario,
      feriasProporcionais,
      feriasVencidas: 0,
      tercoFerias,
      decimoTerceiro,
      avisoPrevio,
      multaFgts,
      total,
    }
  }, [funcionario, dataRescisao, tipo])

  async function handleSubmit() {
    if (!user || !dataRescisao) return

    await createRescisao.mutateAsync({
      funcionario_id: funcionario.id,
      data_rescisao: dataRescisao,
      tipo,
      saldo_salario: calc.saldoSalario,
      ferias_proporcionais: calc.feriasProporcionais,
      ferias_vencidas: calc.feriasVencidas,
      terco_ferias: calc.tercoFerias,
      decimo_terceiro_proporcional: calc.decimoTerceiro,
      aviso_previo: calc.avisoPrevio,
      multa_fgts: calc.multaFgts,
      valor_total: calc.total,
      observacao: observacao.trim() || undefined,
      created_by: user.id,
    })

    onClose(true)
  }

  if (!open) return null

  return (
    <Card className="border-red-200 bg-red-50">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2 text-red-800">
          <FileX className="h-4 w-4" />
          Rescisao - {funcionario.nome}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-sm">Data da Rescisao</Label>
            <Input
              type="date"
              value={dataRescisao}
              onChange={(e) => setDataRescisao(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-sm">Tipo de Rescisao</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoRescisao)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_RESCISAO.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="rounded-lg border border-red-200 bg-white p-3 space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Saldo salario</span>
            <span className="font-mono">{formatBRL(calc.saldoSalario)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Ferias proporcionais</span>
            <span className="font-mono">{formatBRL(calc.feriasProporcionais)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">1/3 ferias</span>
            <span className="font-mono">{formatBRL(calc.tercoFerias)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">13o proporcional</span>
            <span className="font-mono">{formatBRL(calc.decimoTerceiro)}</span>
          </div>
          {calc.avisoPrevio > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">Aviso previo</span>
              <span className="font-mono">{formatBRL(calc.avisoPrevio)}</span>
            </div>
          )}
          {calc.multaFgts > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">Multa FGTS {tipo === 'acordo' ? '(20%)' : '(40%)'}</span>
              <span className="font-mono">{formatBRL(calc.multaFgts)}</span>
            </div>
          )}
          <div className="border-t border-slate-200 pt-1 flex justify-between font-bold">
            <span>Total Rescisao</span>
            <span className="font-mono">{formatBRL(calc.total)}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm">Observacao (opcional)</Label>
          <Textarea
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            rows={2}
            placeholder="Observacoes sobre a rescisao..."
          />
        </div>

        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => onClose()}>
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-red-600 hover:bg-red-700 text-white"
            onClick={handleSubmit}
            disabled={createRescisao.isPending || !dataRescisao}
          >
            {createRescisao.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Processar Rescisao
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
