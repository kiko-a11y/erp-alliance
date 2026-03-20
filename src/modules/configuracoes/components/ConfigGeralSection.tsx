import { useState, useEffect } from 'react'
import { Loader2, Save, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatBRL } from '@/lib/formatters'
import { useConfigGeral, useUpdateConfigGeral } from '../useConfiguracoes'
import { supabase } from '@/lib/supabase'

export default function ConfigGeralSection() {
  const { data: configs, isLoading } = useConfigGeral()
  const updateMut = useUpdateConfigGeral()

  const [companyName, setCompanyName] = useState('')
  const [threshold, setThreshold] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [regimeUpdating, setRegimeUpdating] = useState(false)
  const [regimeProgress, setRegimeProgress] = useState('')

  // Sync state from server data
  useEffect(() => {
    if (!configs) return
    const cn = configs.find((c) => c.chave === 'company_name')
    const at = configs.find((c) => c.chave === 'approval_threshold')
    if (cn) setCompanyName(String(cn.valor?.valor ?? ''))
    if (at) setThreshold(String(Number(at.valor?.valor ?? 0) / 100))
  }, [configs])

  function flash(msg: string) {
    setSavedMsg(msg)
    setTimeout(() => setSavedMsg(''), 2000)
  }

  async function saveCompanyName() {
    await updateMut.mutateAsync({ chave: 'company_name', valor: { valor: companyName.trim() } })
    flash('Nome salvo!')
  }

  async function saveThreshold() {
    const centavos = Math.round(Number(threshold) * 100)
    if (isNaN(centavos) || centavos < 0) return
    await updateMut.mutateAsync({ chave: 'approval_threshold', valor: { valor: centavos } })
    flash('Limite salvo!')
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-300" />
      </div>
    )
  }

  const cnabConfig = configs?.find((c) => c.chave === 'cnab_sequence')
  const cnabData = cnabConfig?.valor as Record<string, number> | undefined

  return (
    <div className="space-y-6">
      {savedMsg && (
        <div className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
          {savedMsg}
        </div>
      )}

      {/* Nome da Empresa */}
      <div className="rounded-lg border bg-white p-4">
        <h4 className="mb-3 text-sm font-semibold text-slate-700">Nome da Empresa</h4>
        <div className="flex items-center gap-3">
          <input
            type="text"
            className="flex-1 rounded-lg border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Nome da empresa"
          />
          <Button size="sm" onClick={saveCompanyName} disabled={updateMut.isPending}>
            {updateMut.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
            Salvar
          </Button>
        </div>
        <p className="mt-1 text-xs text-slate-400">Usado em documentos, PDFs e cabecalhos.</p>
      </div>

      {/* Limite de Aprovação */}
      <div className="rounded-lg border bg-white p-4">
        <h4 className="mb-3 text-sm font-semibold text-slate-700">Limite Aprovacao Diretoria</h4>
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
            <input
              type="number"
              step="0.01"
              min="0"
              className="w-full rounded-lg border pl-10 pr-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="0,00"
            />
          </div>
          <Button size="sm" onClick={saveThreshold} disabled={updateMut.isPending}>
            {updateMut.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
            Salvar
          </Button>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Pagamentos acima de {threshold ? formatBRL(Math.round(Number(threshold) * 100)) : 'R$ 0,00'} exigem aprovacao da diretoria.
        </p>
      </div>

      {/* Atualizar Regimes Tributários */}
      <div className="rounded-lg border bg-white p-4">
        <h4 className="mb-3 text-sm font-semibold text-slate-700">Regime Tributario dos Fornecedores</h4>
        <p className="mb-3 text-xs text-slate-400">
          Consulta a BrasilAPI para identificar automaticamente se cada fornecedor e MEI, Simples Nacional, Lucro Presumido ou Real.
          Isso afeta as retencoes tributarias na programacao de pagamentos.
        </p>
        {regimeProgress && (
          <div className="mb-3 rounded-md bg-blue-50 border border-blue-200 p-2.5 text-xs text-blue-700">
            {regimeProgress}
          </div>
        )}
        <Button
          size="sm"
          disabled={regimeUpdating}
          onClick={async () => {
            setRegimeUpdating(true)
            setRegimeProgress('Buscando fornecedores pendentes...')
            try {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const db = supabase as any
              const { data: fornecedores } = await db
                .from('fornecedores')
                .select('id, cnpj, razao_social')
                .not('cnpj', 'is', null)
                .is('regime_tributario', null)

              if (!fornecedores || fornecedores.length === 0) {
                setRegimeProgress('Todos os fornecedores ja estao atualizados!')
                setRegimeUpdating(false)
                return
              }

              let atualizados = 0
              let erros = 0
              const total = fornecedores.length

              for (const forn of fornecedores) {
                const cnpjDigits = (forn.cnpj || '').replace(/\D/g, '')
                if (cnpjDigits.length !== 14) { erros++; continue }

                setRegimeProgress(`Consultando ${atualizados + erros + 1}/${total}: ${forn.razao_social || cnpjDigits}`)

                try {
                  const resp = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpjDigits}`)
                  if (resp.ok) {
                    const data = await resp.json()
                    let regime = 'presumido'
                    if (data.opcao_pelo_mei) regime = 'mei'
                    else if (data.opcao_pelo_simples) regime = 'simples'

                    await db.from('fornecedores').update({ regime_tributario: regime }).eq('id', forn.id)
                    atualizados++
                  } else {
                    erros++
                  }
                } catch {
                  erros++
                }

                // Rate limit: esperar 500ms entre consultas
                await new Promise(r => setTimeout(r, 500))
              }

              setRegimeProgress(`Concluido! ${atualizados} atualizados, ${erros} erros de ${total} total.`)
            } catch (err: any) {
              setRegimeProgress(`Erro: ${err?.message || 'Erro desconhecido'}`)
            } finally {
              setRegimeUpdating(false)
            }
          }}
        >
          {regimeUpdating ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-1 h-4 w-4" />
          )}
          Atualizar Regimes via CNPJ
        </Button>
      </div>

      {/* Sequência CNAB */}
      <div className="rounded-lg border bg-white p-4">
        <h4 className="mb-3 text-sm font-semibold text-slate-700">Sequencia CNAB (Remessas)</h4>
        <p className="mb-3 text-xs text-slate-400">Contadores de sequencia dos arquivos CNAB por banco. Somente leitura.</p>
        {cnabData ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Object.entries(cnabData).map(([banco, seq]) => (
              <div key={banco} className="rounded-lg bg-slate-50 px-4 py-3">
                <p className="text-xs font-medium text-slate-500 capitalize">{banco}</p>
                <p className="text-lg font-bold text-slate-700">{seq}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Nenhuma configuracao CNAB encontrada.</p>
        )}
      </div>
    </div>
  )
}
