import { useNavigate } from 'react-router-dom'
import { Loader2, Briefcase } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ROLE_MEMBRO_LABELS } from '@/types'
import type { RoleMembro } from '@/types'
import type { MeuProjetoRow } from '../useMeuPainel'

interface Props {
  data: MeuProjetoRow[] | undefined
  isLoading: boolean
  isError?: boolean
}

const STATUS_LABELS: Record<string, string> = {
  planejamento: 'Planejamento',
  em_andamento: 'Em Andamento',
  concluido: 'Concluido',
  cancelado: 'Cancelado',
}

const STATUS_COLORS: Record<string, string> = {
  planejamento: 'warning',
  em_andamento: 'default',
  concluido: 'success',
  cancelado: 'secondary',
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

export default function MeusProjetosSection({ data, isLoading, isError }: Props) {
  const navigate = useNavigate()

  const title = 'Meus Projetos'

  if (isLoading) {
    return (
      <div className="rounded-lg border bg-white p-4">
        <div className="mb-4 flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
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
          <Briefcase className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
        </div>
        <div className="flex h-40 items-center justify-center">
          <p className="text-sm text-slate-400">Voce nao esta vinculado a nenhum projeto.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="mb-4 flex items-center gap-2">
        <Briefcase className="h-4 w-4 text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
          {data.length} {data.length === 1 ? 'projeto' : 'projetos'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
              <th className="pb-2 pr-3">Projeto</th>
              <th className="pb-2 pr-3">BU</th>
              <th className="pb-2 pr-3">Periodo</th>
              <th className="pb-2 pr-3">Funcao</th>
              <th className="pb-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr
                key={p.id}
                className="border-b border-slate-50 cursor-pointer hover:bg-slate-50"
                onClick={() => navigate(`/projetos/${p.id}`)}
              >
                <td className="py-2 pr-3 font-medium text-blue-600 hover:text-blue-800">
                  {p.nome}
                </td>
                <td className="py-2 pr-3 text-slate-600">{p.bu_nome}</td>
                <td className="py-2 pr-3 text-slate-600 whitespace-nowrap">
                  {formatDate(p.data_inicio)} — {formatDate(p.data_fim)}
                </td>
                <td className="py-2 pr-3">
                  <div className="flex flex-wrap gap-1">
                    {p.roles.map((r) => (
                      <span
                        key={r}
                        className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700"
                      >
                        {ROLE_MEMBRO_LABELS[r as RoleMembro] || r}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-2">
                  <Badge variant={(STATUS_COLORS[p.status] || 'secondary') as 'warning' | 'success' | 'secondary' | 'default'}>
                    {STATUS_LABELS[p.status] || p.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
