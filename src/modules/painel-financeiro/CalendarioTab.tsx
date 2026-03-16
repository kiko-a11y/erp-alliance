import { useState, useMemo } from 'react'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useCalendario } from './usePainelFinanceiro'
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
} from 'lucide-react'

// ---------- Constants ----------

const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom']
const MESES = [
  'Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

// ---------- Component ----------

export default function CalendarioTab() {
  const hoje = new Date()
  const [mes, setMes] = useState(hoje.getMonth() + 1) // 1-12
  const [ano, setAno] = useState(hoje.getFullYear())
  const [diaSelecionado, setDiaSelecionado] = useState<string | null>(null)

  const { data: calendario, isLoading } = useCalendario(mes, ano)

  // Gerar dias do mês
  const dias = useMemo(() => {
    const primeiroDia = new Date(ano, mes - 1, 1)
    const ultimoDia = new Date(ano, mes, 0).getDate()
    let startDay = primeiroDia.getDay() // 0=dom, 1=seg...
    // Ajustar pra começar na segunda
    startDay = startDay === 0 ? 6 : startDay - 1

    const cells: Array<{ dia: number | null; data: string | null }> = []

    // Dias vazios antes
    for (let i = 0; i < startDay; i++) {
      cells.push({ dia: null, data: null })
    }

    // Dias do mês
    for (let d = 1; d <= ultimoDia; d++) {
      const data = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ dia: d, data })
    }

    return cells
  }, [mes, ano])

  const navMes = (dir: -1 | 1) => {
    let m = mes + dir
    let a = ano
    if (m < 1) { m = 12; a-- }
    if (m > 12) { m = 1; a++ }
    setMes(m)
    setAno(a)
    setDiaSelecionado(null)
  }

  const hojeStr = hoje.toISOString().split('T')[0]
  const isTerca = (data: string) => new Date(data + 'T12:00:00').getDay() === 2

  // Pagamentos do dia selecionado
  const pagamentosDia = diaSelecionado && calendario ? calendario[diaSelecionado] || [] : []

  return (
    <div className="space-y-4">
      {/* Navegação do mês */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navMes(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h3 className="text-lg font-semibold text-slate-800">
          {MESES[mes - 1]} {ano}
        </h3>
        <Button variant="ghost" size="sm" onClick={() => navMes(1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="flex gap-4">
          {/* Grid do calendário */}
          <div className="flex-1">
            <div className="grid grid-cols-7 rounded-t-xl border bg-slate-50">
              {DIAS_SEMANA.map((d) => (
                <div key={d} className="px-2 py-2 text-center text-xs font-semibold text-slate-500 border-b">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 border-l border-r border-b rounded-b-xl bg-white">
              {dias.map((cell, idx) => {
                if (!cell.dia || !cell.data) {
                  return <div key={idx} className="min-h-[80px] border-b border-r bg-slate-50/50" />
                }

                const pagamentos = calendario?.[cell.data] || []
                const totalDia = pagamentos.reduce((s: number, p: any) => s + (p.valor || 0), 0)
                const isHoje = cell.data === hojeStr
                const isTer = isTerca(cell.data)
                const isSelected = cell.data === diaSelecionado
                const temPagamento = pagamentos.length > 0

                return (
                  <button
                    key={idx}
                    onClick={() => setDiaSelecionado(isSelected ? null : cell.data)}
                    className={cn(
                      'min-h-[80px] border-b border-r p-1.5 text-left transition-colors hover:bg-blue-50/50',
                      isHoje && 'bg-blue-50/30',
                      isSelected && 'ring-2 ring-blue-500 ring-inset',
                      isTer && 'bg-amber-50/30'
                    )}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={cn(
                          'text-xs font-medium',
                          isHoje ? 'flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white' : 'text-slate-600'
                        )}
                      >
                        {cell.dia}
                      </span>
                      {isTer && (
                        <span className="text-[8px] text-amber-600 font-medium">PAG</span>
                      )}
                    </div>
                    {temPagamento && (
                      <div className="mt-1">
                        <p className="text-[10px] font-semibold text-slate-700">
                          {formatBRL(totalDia)}
                        </p>
                        <p className="text-[8px] text-slate-400">
                          {pagamentos.length} pgto{pagamentos.length > 1 ? 's' : ''}
                        </p>
                        {/* Bolinhas de status */}
                        <div className="flex gap-0.5 mt-0.5 flex-wrap">
                          {pagamentos.slice(0, 5).map((p: any, i: number) => (
                            <div
                              key={i}
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                ['pago', 'conciliado'].includes(p.status) ? 'bg-green-500' :
                                p.status === 'processado' ? 'bg-blue-500' : 'bg-amber-500'
                              )}
                            />
                          ))}
                          {pagamentos.length > 5 && (
                            <span className="text-[7px] text-slate-400">+{pagamentos.length - 5}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Legenda */}
            <div className="mt-2 flex gap-4 text-[10px] text-slate-500">
              <span className="flex items-center gap-1">
                <div className="h-2 w-2 rounded-full bg-green-500" /> Pago
              </span>
              <span className="flex items-center gap-1">
                <div className="h-2 w-2 rounded-full bg-blue-500" /> Processado
              </span>
              <span className="flex items-center gap-1">
                <div className="h-2 w-2 rounded-full bg-amber-500" /> Aprovado
              </span>
              <span className="flex items-center gap-1">
                <span className="text-[8px] text-amber-600 font-medium">PAG</span> Dia de pagamento (terca)
              </span>
            </div>
          </div>

          {/* Painel lateral do dia */}
          {diaSelecionado && (
            <div className="w-80 shrink-0 rounded-xl border bg-white shadow-sm overflow-hidden">
              <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500">Pagamentos em</p>
                  <p className="text-sm font-bold text-slate-800">
                    {new Date(diaSelecionado + 'T12:00:00').toLocaleDateString('pt-BR', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setDiaSelecionado(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {pagamentosDia.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-400">
                  Nenhum pagamento neste dia
                </div>
              ) : (
                <div className="divide-y max-h-[400px] overflow-y-auto">
                  {pagamentosDia.map((p: any) => (
                    <div key={p.id} className="px-4 py-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-slate-800 truncate max-w-[180px]">
                          {p.fornecedor?.razao_social || p.descricao}
                        </p>
                        <Badge
                          variant={
                            ['pago', 'conciliado'].includes(p.status) ? 'default' :
                            p.status === 'processado' ? 'secondary' : 'warning'
                          }
                          className="text-[9px] shrink-0"
                        >
                          {p.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{p.descricao}</p>
                      <p className="text-sm font-bold text-slate-800 mt-1">{formatBRL(p.valor)}</p>
                    </div>
                  ))}
                </div>
              )}

              {pagamentosDia.length > 0 && (
                <div className="border-t bg-slate-50 px-4 py-2 text-right">
                  <span className="text-xs text-slate-500">
                    Total: <span className="font-bold text-slate-800">
                      {formatBRL(pagamentosDia.reduce((s: number, p: any) => s + (p.valor || 0), 0))}
                    </span>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
