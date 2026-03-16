import { useState } from 'react'
import { Loader2, BarChart3 } from 'lucide-react'
import { useDREComparativo } from '../useDRE'
import DRETable from './DRETable'
import ProjetoSelector from './ProjetoSelector'

export default function DREComparativo() {
  const [projetoIds, setProjetoIds] = useState<string[]>([])

  const { data, isLoading } = useDREComparativo(projetoIds)

  return (
    <div className="space-y-4">
      {/* Seletor de projetos */}
      <div className="rounded-lg border bg-white p-4">
        <label className="mb-2 block text-sm font-medium text-slate-700">
          Selecione 2 ou mais projetos para comparar
        </label>
        <ProjetoSelector
          selectedIds={projetoIds}
          onChange={setProjetoIds}
          multiple
          placeholder="Buscar e selecionar projetos..."
        />
        {projetoIds.length === 1 && (
          <p className="mt-2 text-xs text-amber-600">Selecione pelo menos mais 1 projeto.</p>
        )}
      </div>

      {isLoading && projetoIds.length >= 2 && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      )}

      {data && (
        <DRETable
          linhas={data.linhas}
          colunas={data.colunas}
        />
      )}

      {projetoIds.length < 2 && !isLoading && (
        <div className="rounded-lg border bg-white py-16 text-center">
          <BarChart3 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">Selecione pelo menos 2 projetos para comparar.</p>
        </div>
      )}
    </div>
  )
}
