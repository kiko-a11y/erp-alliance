import { FolderKanban, Loader2 } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { ProjetoAtivoItem } from '../useDashboard'

interface Props {
  data: ProjetoAtivoItem[] | undefined
  isLoading: boolean
}

export default function ProjetosAtivos({ data, isLoading }: Props) {
  return (
    <div className="rounded-lg border bg-white">
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-700">Projetos em Execucao</h3>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center">
          <FolderKanban className="mb-2 h-8 w-8 text-slate-200" />
          <p className="text-sm text-slate-400">Nenhum projeto em execucao.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-left text-xs font-medium text-slate-500">
                <th className="px-4 py-2">Projeto</th>
                <th className="px-4 py-2">Cliente</th>
                <th className="px-4 py-2 text-right">Orcado</th>
                <th className="px-4 py-2 text-right">Realizado</th>
                <th className="px-4 py-2 text-right">Margem</th>
                <th className="px-4 py-2 text-center">Progresso</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((proj) => {
                const margemPct = proj.margemPct / 100
                const margemCor = margemPct >= 20 ? 'text-emerald-600' : margemPct >= 0 ? 'text-amber-600' : 'text-red-600'
                const barCor = proj.progressoPct >= 90 ? 'bg-emerald-500' : proj.progressoPct >= 50 ? 'bg-blue-500' : 'bg-amber-500'

                return (
                  <tr key={proj.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-slate-800">{proj.nome}</p>
                      <p className="text-xs text-slate-400">{proj.bu}</p>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{proj.cliente}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-700">
                      {formatBRL(proj.receitaOrcada)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-700">
                      {formatBRL(proj.custoRealizado)}
                    </td>
                    <td className={`px-4 py-2.5 text-right font-semibold ${margemCor}`}>
                      {margemPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="mx-auto flex w-24 items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-slate-100">
                          <div
                            className={`h-2 rounded-full ${barCor}`}
                            style={{ width: `${Math.min(proj.progressoPct, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-500">{proj.progressoPct}%</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
