import { cn } from '@/lib/utils'
import { formatBRLCompact } from '@/lib/formatters'
import type { PeriodoFluxo } from '../useFluxoCaixa'

interface Props {
  periodos: PeriodoFluxo[]
}

const LINHAS = [
  { key: 'entradasPrevistas', label: 'Entradas Previstas', cor: 'text-green-600' },
  { key: 'entradasRealizadas', label: 'Entradas Realizadas', cor: 'text-emerald-700 font-medium' },
  { key: 'saidasPrevistas', label: 'Saidas Previstas', cor: 'text-red-500' },
  { key: 'saidasRealizadas', label: 'Saidas Realizadas', cor: 'text-rose-700 font-medium' },
  { key: 'saldoPeriodo', label: 'Saldo Periodo', cor: '' },
  { key: 'saldoAcumulado', label: 'Saldo Acumulado', cor: '' },
] as const

export default function FluxoTimeline({ periodos }: Props) {
  if (periodos.length === 0) {
    return (
      <div className="rounded-lg border bg-white py-12 text-center text-sm text-slate-500">
        Nenhum dado para o periodo selecionado.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50">
            <th className="sticky left-0 z-10 min-w-[180px] bg-slate-50 px-4 py-3 text-left font-medium text-slate-600">
              &nbsp;
            </th>
            {periodos.map((p) => (
              <th
                key={p.chave}
                className="min-w-[130px] px-4 py-3 text-right font-medium text-slate-600"
              >
                {p.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LINHAS.map((linha, idx) => (
            <tr
              key={linha.key}
              className={cn(
                'border-t',
                idx === 4 && 'border-t-2 border-slate-300 bg-slate-50',
                idx === 5 && 'bg-slate-100 font-semibold'
              )}
            >
              <td className="sticky left-0 z-10 bg-inherit px-4 py-2.5 text-slate-700">
                {linha.label}
              </td>
              {periodos.map((p) => {
                const val = p[linha.key]
                const isDynamic = linha.key === 'saldoPeriodo' || linha.key === 'saldoAcumulado'
                const color = isDynamic
                  ? val >= 0
                    ? 'text-green-700'
                    : 'text-red-700'
                  : linha.cor

                return (
                  <td
                    key={p.chave}
                    className={cn('whitespace-nowrap px-4 py-2.5 text-right font-mono', color)}
                  >
                    {val === 0 ? (
                      <span className="text-slate-300">—</span>
                    ) : (
                      formatBRLCompact(Math.abs(val))
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
