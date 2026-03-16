import { useParams, useNavigate } from 'react-router-dom'
import { useFormulario, useRespostas } from './useFormularios'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Download, Inbox } from 'lucide-react'

export default function FormularioRespostas() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: formulario, isLoading: loadingForm } = useFormulario(id)
  const { data: respostas, isLoading: loadingResp } = useRespostas(id)

  const isLoading = loadingForm || loadingResp

  // Exportar CSV
  const handleExportar = () => {
    if (!formulario || !respostas || respostas.length === 0) return

    const campos = formulario.campos ?? []
    const headers = ['Data', 'Nome', 'E-mail', ...campos.map((c) => c.rotulo)]

    const rows = respostas.map((r) => {
      const vals = campos.map((campo) => {
        const val = r.valores?.find((v) => v.campo_id === campo.id)
        return (val?.valor ?? '').replace(/\|\|\|/g, ', ')
      })
      return [
        new Date(r.created_at).toLocaleString('pt-BR'),
        r.respondente_nome ?? '',
        r.respondente_email ?? '',
        ...vals,
      ]
    })

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `respostas-${formulario.titulo.replace(/\s+/g, '-').toLowerCase()}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-slate-400">Carregando...</div>
  }

  if (!formulario) {
    return <div className="py-12 text-center text-sm text-red-500">Formulario nao encontrado</div>
  }

  const campos = formulario.campos ?? []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/formularios')}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Voltar
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{formulario.titulo}</h1>
            <p className="text-sm text-slate-500">
              {respostas?.length ?? 0} respostas
            </p>
          </div>
        </div>
        {respostas && respostas.length > 0 && (
          <Button variant="outline" onClick={handleExportar}>
            <Download className="mr-2 h-4 w-4" />
            Exportar CSV
          </Button>
        )}
      </div>

      {/* Tabela de respostas */}
      {!respostas || respostas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 py-16">
          <Inbox className="mb-3 h-12 w-12 text-slate-300" />
          <p className="text-sm font-medium text-slate-500">Nenhuma resposta ainda</p>
          <p className="mt-1 text-xs text-slate-400">
            As respostas aparecerao aqui conforme forem enviadas
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left font-medium text-slate-600">Data</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Nome</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">E-mail</th>
                {campos.map((campo) => (
                  <th key={campo.id} className="px-4 py-3 text-left font-medium text-slate-600">
                    {campo.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {respostas.map((resp) => (
                <tr key={resp.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                    {new Date(resp.created_at).toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {resp.respondente_nome || '-'}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {resp.respondente_email || '-'}
                  </td>
                  {campos.map((campo) => {
                    const val = resp.valores?.find((v) => v.campo_id === campo.id)
                    const display = val?.valor?.replace(/\|\|\|/g, ', ') ?? '-'
                    return (
                      <td key={campo.id} className="max-w-xs truncate px-4 py-3 text-slate-700">
                        {display}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
