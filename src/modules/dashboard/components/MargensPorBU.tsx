import { TrendingUp, Loader2, Building2 } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { MargemPorBU } from '../useDashboard'

interface Props {
  data: MargemPorBU[] | undefined
  margemGeralValor: number
  receitaGeralTotal: number
  custoGeralTotal: number
  isLoading: boolean
}

export default function MargensPorBU({ data, margemGeralValor, receitaGeralTotal, custoGeralTotal, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="rounded-lg border bg-white p-4">
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
        </div>
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-6 text-center">
        <Building2 className="mx-auto mb-2 h-8 w-8 text-slate-200" />
        <p className="text-sm text-slate-400">Sem projetos ativos para calcular margem.</p>
      </div>
    )
  }

  const margemGeralPct = receitaGeralTotal > 0
    ? ((margemGeralValor / receitaGeralTotal) * 100).toFixed(1)
    : '0.0'

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-700">Margem de Contribuicao por BU</h3>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_repeat(auto-fill,minmax(220px,1fr))]">
        {/* Card geral consolidado */}
        <div className="rounded-lg border-2 border-slate-800 bg-slate-800 p-4 text-white sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="h-4 w-4 opacity-70" />
            <p className="text-xs uppercase tracking-wide opacity-70">Consolidado naSala</p>
          </div>
          <p className={`text-2xl font-bold ${margemGeralValor >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
            {formatBRL(margemGeralValor)}
          </p>
          <p className={`text-sm font-semibold ${margemGeralValor >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {margemGeralPct}%
          </p>
          <div className="mt-2 flex gap-4 text-xs opacity-60">
            <span>Receita: {formatBRL(receitaGeralTotal)}</span>
            <span>Custo: {formatBRL(custoGeralTotal)}</span>
          </div>
          <p className="text-xs opacity-50 mt-1">{data.reduce((s, bu) => s + bu.projetosCount, 0)} projetos ativos</p>
        </div>
      </div>

      {/* Cards por BU */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {data.map((bu) => {
          const pct = (bu.margemPct / 100).toFixed(1)
          const positivo = bu.margemTotal >= 0
          const barWidth = Math.min(Math.abs(bu.margemPct / 100), 100)

          return (
            <div key={bu.buId} className="rounded-lg border bg-white p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide truncate">
                  {bu.buNome}
                </p>
                <span className={`text-xs font-bold ${positivo ? 'text-emerald-600' : 'text-red-600'}`}>
                  {pct}%
                </span>
              </div>

              {/* Barra visual */}
              <div className="h-1.5 w-full rounded-full bg-slate-100 mb-2">
                <div
                  className={`h-1.5 rounded-full ${positivo ? 'bg-emerald-500' : 'bg-red-500'}`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>

              <p className={`text-lg font-bold ${positivo ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatBRL(bu.margemTotal)}
              </p>

              <div className="flex gap-3 mt-1 text-xs text-slate-400">
                <span>Rec: {formatBRL(bu.receitaTotal)}</span>
                <span>Custo: {formatBRL(bu.custoTotal)}</span>
              </div>

              <p className="text-xs text-slate-400 mt-1">
                {bu.projetosCount} projeto{bu.projetosCount !== 1 ? 's' : ''}
              </p>

              {/* Mini lista de projetos dentro da BU */}
              {bu.projetos.length > 0 && (
                <div className="mt-2 border-t pt-2 space-y-1">
                  {bu.projetos.slice(0, 5).map((proj) => (
                    <div key={proj.nome} className="flex items-center justify-between text-xs">
                      <span className="truncate text-slate-600 max-w-[60%]">{proj.nome}</span>
                      <span className={proj.margem >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium'}>
                        {(proj.margemPct / 100).toFixed(0)}% • {formatBRL(proj.margem)}
                      </span>
                    </div>
                  ))}
                  {bu.projetos.length > 5 && (
                    <p className="text-xs text-slate-300">+{bu.projetos.length - 5} mais</p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
