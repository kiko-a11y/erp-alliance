import { useState } from 'react'
import { useCMVProjetos, useCMVDetalheProjeto } from './useEstoque'
import { formatBRL } from '@/lib/formatters'
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react'
import HelpButton from '@/components/HelpButton'

export default function CMVPage() {
  const { data: cmvProjetos, isLoading } = useCMVProjetos()
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const totalCMV = (cmvProjetos ?? []).reduce((acc, p) => acc + Number(p.cmv_total), 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">CMV por Projeto</h1>
          <p className="mt-1 text-sm text-slate-500">
            Custo das Mercadorias Vendidas — materiais consumidos por cada projeto
          </p>
        </div>
        <HelpButton pageId="cmv" />
      </div>

      {/* KPI */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">CMV Total</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{formatBRL(totalCMV)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Projetos com Saidas</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{cmvProjetos?.length ?? 0}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Maior CMV</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {cmvProjetos && cmvProjetos.length > 0
              ? formatBRL(Number(cmvProjetos[0].cmv_total))
              : 'R$ 0,00'}
          </p>
          {cmvProjetos && cmvProjetos.length > 0 && (
            <p className="mt-0.5 text-xs text-slate-500">{cmvProjetos[0].projeto_nome}</p>
          )}
        </div>
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-slate-400">Carregando...</div>
      ) : !cmvProjetos || cmvProjetos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 py-16">
          <BarChart3 className="mb-3 h-12 w-12 text-slate-300" />
          <p className="text-sm font-medium text-slate-500">Nenhuma saida de estoque registrada</p>
          <p className="mt-1 text-xs text-slate-400">Registre saidas de estoque para projetos para ver o CMV</p>
        </div>
      ) : (
        <div className="space-y-3">
          {cmvProjetos.map((proj) => (
            <div key={proj.projeto_id} className="rounded-lg border border-slate-200 bg-white">
              {/* Resumo do projeto */}
              <button
                type="button"
                className="flex w-full items-center justify-between p-5 text-left hover:bg-slate-50"
                onClick={() =>
                  setExpandedId(expandedId === proj.projeto_id ? null : proj.projeto_id)
                }
              >
                <div className="flex-1">
                  <h3 className="font-semibold text-slate-800">{proj.projeto_nome}</h3>
                  <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span>{proj.qtd_produtos} produtos</span>
                    <span>{proj.qtd_movimentacoes} movimentacoes</span>
                    {proj.primeira_saida && (
                      <span>
                        {new Date(proj.primeira_saida).toLocaleDateString('pt-BR')} -{' '}
                        {new Date(proj.ultima_saida!).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-slate-800">
                    {formatBRL(Number(proj.cmv_total))}
                  </span>
                  {expandedId === proj.projeto_id ? (
                    <ChevronUp className="h-5 w-5 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-slate-400" />
                  )}
                </div>
              </button>

              {/* Detalhe expandido */}
              {expandedId === proj.projeto_id && (
                <CMVDetalhe projetoId={proj.projeto_id} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------- Componente de detalhe ----------

function CMVDetalhe({ projetoId }: { projetoId: string }) {
  const { data: movs, isLoading } = useCMVDetalheProjeto(projetoId)

  if (isLoading) {
    return <div className="px-5 pb-5 text-sm text-slate-400">Carregando detalhes...</div>
  }

  if (!movs || movs.length === 0) {
    return <div className="px-5 pb-5 text-sm text-slate-400">Sem movimentacoes</div>
  }

  return (
    <div className="border-t border-slate-100 px-5 pb-5">
      <table className="mt-3 min-w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500">
            <th className="pb-2 pr-4">Data</th>
            <th className="pb-2 pr-4">Produto</th>
            <th className="pb-2 pr-4 text-right">Qtd</th>
            <th className="pb-2 pr-4 text-right">Custo Unit.</th>
            <th className="pb-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {movs.map((m) => (
            <tr key={m.id} className="border-t border-slate-50">
              <td className="py-2 pr-4 text-slate-500">
                {new Date(m.created_at).toLocaleDateString('pt-BR')}
              </td>
              <td className="py-2 pr-4 font-medium text-slate-700">
                {m.produtos?.nome ?? '-'}
              </td>
              <td className="py-2 pr-4 text-right text-slate-600">
                {Number(m.quantidade).toLocaleString('pt-BR')}
              </td>
              <td className="py-2 pr-4 text-right text-slate-600">
                {formatBRL(m.custo_unitario)}
              </td>
              <td className="py-2 text-right font-medium text-slate-800">
                {formatBRL(m.custo_total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
