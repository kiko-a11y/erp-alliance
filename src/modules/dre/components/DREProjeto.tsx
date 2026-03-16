import { useState } from 'react'
import { Loader2, FileSpreadsheet } from 'lucide-react'
import { useDREProjeto } from '../useDRE'
import DRETable from './DRETable'
import ProjetoSelector from './ProjetoSelector'

export default function DREProjeto() {
  const [projetoIds, setProjetoIds] = useState<string[]>([])
  const projetoId = projetoIds[0] || undefined

  const { data, isLoading } = useDREProjeto(projetoId)

  return (
    <div className="space-y-4">
      {/* Seletor */}
      <div className="rounded-lg border bg-white p-4">
        <label className="mb-2 block text-sm font-medium text-slate-700">Selecione o Projeto</label>
        <div className="max-w-md">
          <ProjetoSelector
            selectedIds={projetoIds}
            onChange={setProjetoIds}
            placeholder="Buscar e selecionar projeto..."
          />
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
        </div>
      )}

      {/* DRE */}
      {data && (
        <>
          {/* Header do projeto */}
          <div className="rounded-lg border bg-white p-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-5 w-5 text-blue-500" />
              <div>
                <h3 className="font-semibold text-slate-900">{data.projeto.nome}</h3>
                <p className="text-xs text-slate-500">
                  {data.projeto.cliente || '—'} • {data.projeto.bu || '—'} •{' '}
                  <span className="capitalize">{data.projeto.status.replace(/_/g, ' ')}</span>
                </p>
              </div>
            </div>
          </div>

          <DRETable
            linhas={data.linhas}
            colunas={['Orcado', 'Realizado', 'Pago']}
          />
        </>
      )}

      {/* Empty state */}
      {!projetoId && !isLoading && (
        <div className="rounded-lg border bg-white py-16 text-center">
          <FileSpreadsheet className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">Selecione um projeto para ver a DRE.</p>
        </div>
      )}
    </div>
  )
}
