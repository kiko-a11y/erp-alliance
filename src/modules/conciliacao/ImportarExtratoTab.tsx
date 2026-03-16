import { useState, useRef } from 'react'
import { Upload, FileText, AlertCircle, CheckCircle2, Columns } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useContasBancarias } from '@/modules/contas-bancarias/useContasBancarias'
import { useImportarExtrato } from './useConciliacao'
import { parseOFX, parseCSV, previewCSV } from '@/lib/extrato'
import type { ExtratoParseado, CsvColumnMapping } from '@/lib/extrato'
import { formatBRL } from '@/lib/formatters'

interface Props {
  onImported: () => void
}

type Formato = 'ofx' | 'csv'

export default function ImportarExtratoTab({ onImported }: Props) {
  const { user } = useAuth()
  const { data: contas } = useContasBancarias()
  const importar = useImportarExtrato()

  const [contaBancariaId, setContaBancariaId] = useState('')
  const [formato, setFormato] = useState<Formato>('ofx')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [conteudo, setConteudo] = useState('')
  const [preview, setPreview] = useState<ExtratoParseado | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // CSV mapping
  const [csvPreview, setCsvPreview] = useState<{ headers: string[]; rows: string[][]; separator: string } | null>(null)
  const [csvMapping, setCsvMapping] = useState<CsvColumnMapping>({ data: 0, descricao: 1, valor: 2 })
  const [showMapping, setShowMapping] = useState(false)

  const fileRef = useRef<HTMLInputElement>(null)

  const contasAtivas = (contas || []).filter((c) => c.ativa)

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setArquivo(file)
    setError('')
    setSuccess('')
    setPreview(null)
    setCsvPreview(null)
    setShowMapping(false)

    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      setConteudo(text)

      if (formato === 'csv') {
        const prev = previewCSV(text)
        setCsvPreview(prev)
        setShowMapping(true)
      } else {
        try {
          const parsed = parseOFX(text)
          setPreview(parsed)
          if (parsed.lancamentos.length === 0) {
            setError('Nenhum lancamento encontrado no arquivo OFX.')
          }
        } catch {
          setError('Erro ao ler arquivo OFX. Verifique se o formato esta correto.')
        }
      }
    }
    reader.readAsText(file, formato === 'ofx' ? 'windows-1252' : 'utf-8')
  }

  function handleParseCSV() {
    if (!conteudo) return
    try {
      const parsed = parseCSV(conteudo, csvMapping)
      setPreview(parsed)
      setShowMapping(false)
      if (parsed.lancamentos.length === 0) {
        setError('Nenhum lancamento encontrado no CSV com o mapeamento selecionado.')
      }
    } catch {
      setError('Erro ao processar CSV. Verifique o mapeamento de colunas.')
    }
  }

  async function handleImportar() {
    if (!contaBancariaId || !preview || preview.lancamentos.length === 0 || !user) return

    setError('')
    try {
      await importar.mutateAsync({
        extrato: {
          conta_bancaria_id: contaBancariaId,
          periodo_inicio: preview.periodoInicio,
          periodo_fim: preview.periodoFim,
          saldo_inicial: preview.saldoInicial ?? 0,
          saldo_final: preview.saldoFinal ?? 0,
          arquivo_nome: arquivo?.name || 'extrato',
          total_lancamentos: preview.lancamentos.length,
          importado_por: user.id,
        },
        lancamentos: preview.lancamentos.map((l) => ({
          extrato_id: '', // será preenchido no hook
          data: l.data,
          descricao: l.descricao,
          valor: l.valor,
          tipo: l.tipo,
          identificador: l.identificador,
        })),
      })

      setSuccess(`Extrato importado com sucesso! ${preview.lancamentos.length} lancamentos.`)
      setPreview(null)
      setArquivo(null)
      setConteudo('')
      if (fileRef.current) fileRef.current.value = ''

      setTimeout(() => onImported(), 1500)
    } catch (err: any) {
      setError(err.message || 'Erro ao importar extrato.')
    }
  }

  const totalCreditos = preview?.lancamentos.filter((l) => l.tipo === 'credito').reduce((s, l) => s + l.valor, 0) ?? 0
  const totalDebitos = preview?.lancamentos.filter((l) => l.tipo === 'debito').reduce((s, l) => s + l.valor, 0) ?? 0

  return (
    <div className="space-y-6">
      {/* Seleção de conta e formato */}
      <div className="rounded-lg border bg-white p-6">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">Importar Extrato Bancario</h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Conta Bancaria *
            </label>
            <select
              value={contaBancariaId}
              onChange={(e) => setContaBancariaId(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
            >
              <option value="">Selecione...</option>
              {contasAtivas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} — {c.banco_nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Formato</label>
            <div className="flex gap-2">
              <button
                onClick={() => { setFormato('ofx'); setPreview(null); setCsvPreview(null); setShowMapping(false) }}
                className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                  formato === 'ofx' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'hover:bg-slate-50'
                }`}
              >
                OFX
              </button>
              <button
                onClick={() => { setFormato('csv'); setPreview(null); setCsvPreview(null); setShowMapping(false) }}
                className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                  formato === 'csv' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'hover:bg-slate-50'
                }`}
              >
                CSV
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Arquivo</label>
            <input
              ref={fileRef}
              type="file"
              accept={formato === 'ofx' ? '.ofx,.OFX' : '.csv,.CSV,.txt'}
              onChange={handleFileSelect}
              className="w-full rounded-md border px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-blue-50 file:px-3 file:py-1 file:text-sm file:text-blue-700"
            />
          </div>
        </div>
      </div>

      {/* CSV Column Mapping */}
      {showMapping && csvPreview && (
        <div className="rounded-lg border bg-white p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Columns className="h-5 w-5" />
            Mapeamento de Colunas
          </h3>
          <p className="mb-4 text-sm text-slate-500">
            Selecione quais colunas do CSV correspondem a cada campo:
          </p>

          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-4">
            {(['data', 'descricao', 'valor'] as const).map((field) => (
              <div key={field}>
                <label className="mb-1 block text-sm font-medium capitalize text-slate-700">
                  {field === 'descricao' ? 'Descricao' : field === 'data' ? 'Data' : 'Valor'} *
                </label>
                <select
                  value={csvMapping[field]}
                  onChange={(e) => setCsvMapping({ ...csvMapping, [field]: Number(e.target.value) })}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                >
                  {csvPreview.headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h || `Coluna ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tipo (opcional)
              </label>
              <select
                value={csvMapping.tipo ?? -1}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  setCsvMapping({ ...csvMapping, tipo: v >= 0 ? v : undefined })
                }}
                className="w-full rounded-md border px-3 py-2 text-sm"
              >
                <option value={-1}>Inferir do valor</option>
                {csvPreview.headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h || `Coluna ${i + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Preview table */}
          <div className="mb-4 overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {csvPreview.headers.map((h, i) => (
                    <th key={i} className="px-3 py-2 text-left font-medium text-slate-600">
                      {h || `Col ${i + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {csvPreview.rows.map((row, ri) => (
                  <tr key={ri} className="border-t">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3 py-1.5 text-slate-700">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            onClick={handleParseCSV}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Processar CSV
          </button>
        </div>
      )}

      {/* Erros e sucesso */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          {success}
        </div>
      )}

      {/* Preview dos lançamentos */}
      {preview && preview.lancamentos.length > 0 && (
        <div className="rounded-lg border bg-white p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
            <FileText className="h-5 w-5" />
            Preview do Extrato
          </h3>

          {/* Resumo */}
          <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Periodo</div>
              <div className="text-sm font-medium">
                {preview.periodoInicio} a {preview.periodoFim}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Lancamentos</div>
              <div className="text-sm font-medium">{preview.lancamentos.length}</div>
            </div>
            <div className="rounded-lg bg-green-50 p-3">
              <div className="text-xs text-green-600">Total Creditos</div>
              <div className="text-sm font-medium text-green-700">{formatBRL(totalCreditos)}</div>
            </div>
            <div className="rounded-lg bg-red-50 p-3">
              <div className="text-xs text-red-600">Total Debitos</div>
              <div className="text-sm font-medium text-red-700">{formatBRL(totalDebitos)}</div>
            </div>
          </div>

          {/* Tabela preview (primeiros 20) */}
          <div className="mb-4 max-h-96 overflow-auto rounded border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Data</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Descricao</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-600">Tipo</th>
                  <th className="px-3 py-2 text-right font-medium text-slate-600">Valor</th>
                </tr>
              </thead>
              <tbody>
                {preview.lancamentos.slice(0, 50).map((l, i) => (
                  <tr key={i} className="border-t">
                    <td className="px-3 py-1.5 text-slate-700">{l.data}</td>
                    <td className="max-w-xs truncate px-3 py-1.5 text-slate-700" title={l.descricao}>
                      {l.descricao}
                    </td>
                    <td className="px-3 py-1.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                          l.tipo === 'credito'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {l.tipo === 'credito' ? 'C' : 'D'}
                      </span>
                    </td>
                    <td
                      className={`px-3 py-1.5 text-right font-mono ${
                        l.tipo === 'credito' ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {l.tipo === 'debito' ? '-' : '+'}{formatBRL(l.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.lancamentos.length > 50 && (
            <p className="mb-4 text-sm text-slate-500">
              Mostrando 50 de {preview.lancamentos.length} lancamentos.
            </p>
          )}

          {/* Botão importar */}
          <button
            onClick={handleImportar}
            disabled={!contaBancariaId || importar.isPending}
            className="flex items-center gap-2 rounded-md bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {importar.isPending ? 'Importando...' : `Importar ${preview.lancamentos.length} lancamentos`}
          </button>
        </div>
      )}
    </div>
  )
}
