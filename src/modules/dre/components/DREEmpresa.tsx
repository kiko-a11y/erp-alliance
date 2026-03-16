import { useState } from 'react'
import { Loader2, Building2, Calendar } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useDREEmpresa } from '../useDRE'
import { useEmpresasSelect } from '@/modules/empresas/useEmpresas'
import DRETable from './DRETable'

function useBUs() {
  return useQuery({
    queryKey: ['business-units'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('business_units')
        .select('id, nome')
        .eq('ativo', true)
        .order('nome')
      if (error) throw error
      return data as { id: string; nome: string }[]
    },
  })
}

function formatISO(d: Date): string {
  return d.toISOString().substring(0, 10)
}

export default function DREEmpresa() {
  const hoje = new Date()
  const [dataInicio, setDataInicio] = useState(formatISO(new Date(hoje.getFullYear(), 0, 1)))
  const [dataFim, setDataFim] = useState(formatISO(new Date(hoje.getFullYear(), 11, 31)))
  const [buId, setBuId] = useState('')
  const [empresaId, setEmpresaId] = useState('')

  const { data: bus } = useBUs()
  const { data: empresas } = useEmpresasSelect()
  const { data, isLoading } = useDREEmpresa({ dataInicio, dataFim, buId: buId || undefined, empresaId: empresaId || undefined })

  // Atalhos de período
  const atalhos = [
    { label: 'Este ano', inicio: formatISO(new Date(hoje.getFullYear(), 0, 1)), fim: formatISO(new Date(hoje.getFullYear(), 11, 31)) },
    { label: 'Ano passado', inicio: formatISO(new Date(hoje.getFullYear() - 1, 0, 1)), fim: formatISO(new Date(hoje.getFullYear() - 1, 11, 31)) },
    { label: 'Este trimestre', inicio: formatISO(new Date(hoje.getFullYear(), Math.floor(hoje.getMonth() / 3) * 3, 1)), fim: formatISO(new Date(hoje.getFullYear(), Math.floor(hoje.getMonth() / 3) * 3 + 3, 0)) },
    { label: 'Este mes', inicio: formatISO(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: formatISO(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)) },
  ]

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="rounded-lg border bg-white p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          {atalhos.map((a) => (
            <button
              key={a.label}
              onClick={() => { setDataInicio(a.inicio); setDataFim(a.fim) }}
              className={`rounded-md border px-3 py-1 text-xs font-medium transition-colors ${
                dataInicio === a.inicio && dataFim === a.fim
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'hover:bg-slate-50'
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Inicio</label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full rounded-md border py-2 pl-10 pr-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Fim</label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="w-full rounded-md border py-2 pl-10 pr-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Business Unit</label>
            <select
              value={buId}
              onChange={(e) => setBuId(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Todas</option>
              {(bus || []).map((bu) => (
                <option key={bu.id} value={bu.id}>{bu.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Empresa</label>
            <select
              value={empresaId}
              onChange={(e) => setEmpresaId(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Todas as empresas</option>
              {(empresas || []).map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.razao_social}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      ) : data ? (
        <DRETable linhas={data.linhas} colunas={['Valor']} />
      ) : (
        <div className="rounded-lg border bg-white py-16 text-center">
          <Building2 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">Selecione um periodo para ver a DRE.</p>
        </div>
      )}
    </div>
  )
}
