import { useNavigate } from 'react-router-dom'
import { Loader2, FolderKanban } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatBRLCompact } from '@/lib/formatters'
import { calcTotal } from '@/modules/projetos/useOrcamento'
import type { MeuItemOrcamento } from '../useMeuPainel'

interface Props {
  data: MeuItemOrcamento[] | undefined
  isLoading: boolean
  isError?: boolean
}

const STATUS_ITEM_LABELS: Record<string, string> = {
  orcando: 'Orcando',
  fechado: 'Fechado',
  cancelado: 'Cancelado',
}

const STATUS_ITEM_COLORS: Record<string, string> = {
  orcando: 'warning',
  fechado: 'success',
  cancelado: 'secondary',
}

function groupByProjeto(itens: MeuItemOrcamento[]) {
  const map = new Map<string, { nome: string; itens: MeuItemOrcamento[] }>()
  for (const item of itens) {
    const existing = map.get(item.projeto_id)
    if (existing) {
      existing.itens.push(item)
    } else {
      map.set(item.projeto_id, { nome: item.projeto_nome, itens: [item] })
    }
  }
  return [...map.entries()]
}

export default function MeusItensSection({ data, isLoading, isError }: Props) {
  const navigate = useNavigate()

  if (isLoading) {
    return (
      <div className="rounded-lg border bg-white p-4">
        <div className="mb-4 flex items-center gap-2">
          <FolderKanban className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">Meus Itens Atribuidos</h3>
        </div>
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-slate-300" />
        </div>
      </div>
    )
  }

  if (isError || !data || data.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-4">
        <div className="mb-4 flex items-center gap-2">
          <FolderKanban className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">Meus Itens Atribuidos</h3>
        </div>
        <div className="flex h-40 items-center justify-center">
          <p className="text-sm text-slate-400">Nenhum item atribuido a voce.</p>
        </div>
      </div>
    )
  }

  const grupos = groupByProjeto(data)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FolderKanban className="h-4 w-4 text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-700">Meus Itens Atribuidos</h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
          {data.length} itens
        </span>
      </div>

      {grupos.map(([projetoId, grupo]) => (
        <div key={projetoId} className="rounded-lg border bg-white p-4">
          <h4
            className="mb-3 text-sm font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
            onClick={() => navigate(`/projetos/${projetoId}/orcamento`)}
          >
            {grupo.nome}
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
                  <th className="pb-2 pr-3">Subgrupo</th>
                  <th className="pb-2 pr-3">Descricao</th>
                  <th className="pb-2 pr-3 text-right">Orcado</th>
                  <th className="pb-2 pr-3 text-right">Realizado</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {grupo.itens.map((item) => {
                  const totalOrcado = calcTotal(item.qtd_orcado, item.dias_orcado, item.valor_unitario_orcado)
                  const totalRealizado = calcTotal(item.qtd_realizado, item.dias_realizado, item.valor_unitario_realizado)
                  return (
                    <tr key={item.id} className="border-b border-slate-50">
                      <td className="py-2 pr-3 text-slate-600">{item.subgrupo_nome}</td>
                      <td className="py-2 pr-3 text-slate-600 max-w-[200px] truncate">
                        {item.descricao || '—'}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-slate-600">
                        {totalOrcado > 0 ? formatBRLCompact(totalOrcado) : '—'}
                      </td>
                      <td className={`py-2 pr-3 text-right font-mono ${totalRealizado > totalOrcado && totalOrcado > 0 ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                        {totalRealizado > 0 ? formatBRLCompact(totalRealizado) : '—'}
                      </td>
                      <td className="py-2">
                        <Badge variant={(STATUS_ITEM_COLORS[item.status_item] || 'secondary') as 'warning' | 'success' | 'secondary'}>
                          {STATUS_ITEM_LABELS[item.status_item] || item.status_item}
                        </Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
