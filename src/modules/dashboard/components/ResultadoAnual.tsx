import { Loader2, TrendingUp, Receipt, Landmark } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { ResultadoAnualData } from '../useDashboard'

interface Props {
  data: ResultadoAnualData | undefined
  isLoading: boolean
}

export default function ResultadoAnual({ data, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="rounded-lg border bg-white p-4">
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      </div>
    )
  }

  if (!data) return null

  const margemGeralPct = data.receitaAnualTotal > 0
    ? ((data.margemTotalValor / data.receitaAnualTotal) * 100).toFixed(1)
    : '0.0'

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-slate-700">
        Resultado do Ano ({data.anoRef})
      </h3>

      {/* Cards resumo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Faturamento Realizado (Bruto) */}
        <div className="rounded-lg border bg-white p-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
              <Receipt className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-xs font-medium text-slate-500">
              {data.faturadoProporcionalTotal !== data.faturadoTotal
                ? 'Faturamento Bruto'
                : 'Faturado no Ano'}
            </p>
          </div>
          <p className="text-lg font-bold text-blue-700">{formatBRL(data.faturadoTotal)}</p>
          {data.faturadoProporcionalTotal !== data.faturadoTotal && (
            <div className="mt-1.5 pt-1.5 border-t border-slate-100">
              <p className="text-[10px] font-medium text-slate-400 uppercase">Proporcional naSala</p>
              <p className="text-sm font-bold text-emerald-700">
                {formatBRL(data.faturadoProporcionalTotal)}
              </p>
            </div>
          )}
        </div>

        {/* Faturamento Futuro */}
        <div className="rounded-lg border bg-white p-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50">
              <Receipt className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-xs font-medium text-slate-500">Faturamento Futuro</p>
          </div>
          <p className="text-lg font-bold text-indigo-700">{formatBRL(data.futuroTotal)}</p>
        </div>

        {/* Margem Total */}
        <div className="rounded-lg border bg-white p-4">
          <div className="flex items-center gap-2 mb-1">
            <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${data.margemTotalValor >= 0 ? 'bg-emerald-50' : 'bg-red-50'}`}>
              <TrendingUp className={`h-4 w-4 ${data.margemTotalValor >= 0 ? 'text-emerald-600' : 'text-red-600'}`} />
            </div>
            <p className="text-xs font-medium text-slate-500">Margem Total</p>
          </div>
          <p className={`text-lg font-bold ${data.margemTotalValor >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {formatBRL(data.margemTotalValor)}
          </p>
          <p className={`text-xs font-semibold ${data.margemTotalValor >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
            {margemGeralPct}%
          </p>
        </div>

        {/* Custos Administrativos */}
        <div className="rounded-lg border bg-white p-4">
          <div className="flex items-center gap-2 mb-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50">
              <Landmark className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-xs font-medium text-slate-500">Custos Admin (YTD)</p>
          </div>
          <p className="text-lg font-bold text-amber-700">{formatBRL(data.custosAdmin)}</p>
        </div>
      </div>

      {/* Tabela de Faturamento por BU */}
      {data.faturamento.length > 0 && (
        <div className="rounded-lg border bg-white">
          <div className="border-b px-4 py-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Faturamento por BU
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <th className="px-4 py-2">BU</th>
                  <th className="px-4 py-2 text-right">Realizado</th>
                  <th className="px-4 py-2 text-right">Futuro</th>
                  <th className="px-4 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.faturamento.map((f) => (
                  <tr key={f.buId} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-medium text-slate-700">{f.buNome}</td>
                    <td className="px-4 py-2 text-right font-mono text-blue-600">
                      {formatBRL(f.realizado)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-indigo-600">
                      {formatBRL(f.futuro)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800">
                      {formatBRL(f.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 bg-slate-50 font-semibold">
                  <td className="px-4 py-2 text-slate-700">Total</td>
                  <td className="px-4 py-2 text-right font-mono text-blue-700">
                    {formatBRL(data.faturadoTotal)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-indigo-700">
                    {formatBRL(data.futuroTotal)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-slate-900">
                    {formatBRL(data.faturadoTotal + data.futuroTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Tabela de Margem por BU */}
      {data.margens.length > 0 && (
        <div className="rounded-lg border bg-white">
          <div className="border-b px-4 py-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Margem de Contribuicao por BU (Ano)
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <th className="px-4 py-2">BU</th>
                  <th className="px-4 py-2 text-right">Receita</th>
                  <th className="px-4 py-2 text-right">Custo</th>
                  <th className="px-4 py-2 text-right">Margem</th>
                  <th className="px-4 py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.margens.map((m) => {
                  const pct = (m.margemPct / 100).toFixed(1)
                  const positivo = m.margem >= 0

                  return (
                    <tr key={m.buId} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-medium text-slate-700">{m.buNome}</td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600">
                        {formatBRL(m.receita)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600">
                        {formatBRL(m.custo)}
                      </td>
                      <td className={`px-4 py-2 text-right font-mono font-semibold ${positivo ? 'text-emerald-600' : 'text-red-600'}`}>
                        {formatBRL(m.margem)}
                      </td>
                      <td className={`px-4 py-2 text-right font-semibold ${positivo ? 'text-emerald-600' : 'text-red-600'}`}>
                        {pct}%
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 bg-slate-50 font-semibold">
                  <td className="px-4 py-2 text-slate-700">Total</td>
                  <td className="px-4 py-2 text-right font-mono text-slate-700">
                    {formatBRL(data.receitaAnualTotal)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-slate-700">
                    {formatBRL(data.custoAnualTotal)}
                  </td>
                  <td className={`px-4 py-2 text-right font-mono ${data.margemTotalValor >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {formatBRL(data.margemTotalValor)}
                  </td>
                  <td className={`px-4 py-2 text-right ${data.margemTotalValor >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {margemGeralPct}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
