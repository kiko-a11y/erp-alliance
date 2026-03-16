import { useState, useMemo } from 'react'
import {
  FileOutput,
  Loader2,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatBRL, formatDate } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { useContasBancarias } from '@/modules/contas-bancarias/useContasBancarias'
import { useContasAprovadas, useGerarRemessa, BANCO_LABELS } from './useRemessas'
import type { BancoSuportado } from '@/types'

// Codigos de banco que suportam CNAB
const BANCOS_CNAB: Record<string, BancoSuportado> = {
  '033': 'santander',
  '237': 'bradesco',
  '104': 'caixa',
}

export default function GerarRemessaTab() {
  const { user } = useAuth()
  const [contaBancariaId, setContaBancariaId] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [convenio, setConvenio] = useState('')

  const { data: contasBancarias, isLoading: loadingContas } = useContasBancarias()
  const { data: contasAprovadas, isLoading: loadingAprovadas } = useContasAprovadas()
  const gerarMutation = useGerarRemessa()

  // Filtrar apenas contas de bancos suportados
  const contasCnab = useMemo(
    () => (contasBancarias ?? []).filter((c) => c.ativa && BANCOS_CNAB[c.banco_codigo]),
    [contasBancarias],
  )

  const contaSelecionada = useMemo(
    () => contasCnab.find((c) => c.id === contaBancariaId),
    [contasCnab, contaBancariaId],
  )

  const bancoSelecionado = contaSelecionada ? BANCOS_CNAB[contaSelecionada.banco_codigo] : null

  // Totais
  const itensSelecionados = useMemo(
    () => (contasAprovadas ?? []).filter((c) => selectedIds.has(c.id)),
    [contasAprovadas, selectedIds],
  )

  const valorTotal = useMemo(
    () => itensSelecionados.reduce((sum, c) => sum + c.valor, 0),
    [itensSelecionados],
  )

  const allSelected = contasAprovadas && contasAprovadas.length > 0 && selectedIds.size === contasAprovadas.length

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set((contasAprovadas ?? []).map((c) => c.id)))
    }
  }

  function toggleItem(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleGerar() {
    if (!contaSelecionada || !bancoSelecionado || itensSelecionados.length === 0 || !user) return

    await gerarMutation.mutateAsync({
      contaBancariaId: contaSelecionada.id,
      contaBancaria: {
        banco_codigo: contaSelecionada.banco_codigo,
        banco_nome: contaSelecionada.banco_nome,
        agencia: contaSelecionada.agencia,
        conta: contaSelecionada.conta,
        tipo_conta: contaSelecionada.tipo_conta,
      },
      cnpjEmpresa: '', // Sera preenchido pelo BU no futuro
      nomeEmpresa: 'NASALA COMUNICACAO',
      convenio: convenio || contaSelecionada.banco_codigo,
      contasPagarIds: itensSelecionados.map((c) => c.id),
      contasPagar: itensSelecionados,
      userId: user.id,
    })

    setSelectedIds(new Set())
  }

  return (
    <div className="space-y-6">
      {/* Selecao de conta bancaria */}
      <div className="flex items-end gap-4">
        <div className="flex-1 max-w-sm">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Conta Bancaria
          </label>
          {loadingContas ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <Select value={contaBancariaId} onValueChange={(v) => { setContaBancariaId(v); setSelectedIds(new Set()) }}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a conta bancaria" />
              </SelectTrigger>
              <SelectContent>
                {contasCnab.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome} ({c.banco_nome})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="max-w-xs">
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Convenio (opcional)
          </label>
          <input
            type="text"
            value={convenio}
            onChange={(e) => setConvenio(e.target.value)}
            placeholder="Codigo convenio"
            className="h-10 rounded-md border border-slate-200 px-3 text-sm"
          />
        </div>
      </div>

      {/* Banco selecionado */}
      {bancoSelecionado && (
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <FileOutput className="h-4 w-4" />
          Remessa CNAB 240 — {BANCO_LABELS[bancoSelecionado]}
        </div>
      )}

      {/* Tabela de contas aprovadas */}
      {loadingAprovadas ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : !contasAprovadas || contasAprovadas.length === 0 ? (
        <div className="rounded-lg border border-slate-200 p-8 text-center text-sm text-slate-500">
          Nenhuma conta aprovada pela diretoria no momento.
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                  </TableHead>
                  <TableHead>Nro</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Descricao</TableHead>
                  <TableHead>Forma</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Data Pgto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contasAprovadas.map((cp) => (
                  <TableRow
                    key={cp.id}
                    className={selectedIds.has(cp.id) ? 'bg-blue-50' : ''}
                  >
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(cp.id)}
                        onChange={() => toggleItem(cp.id)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {cp.numero_programacao}
                    </TableCell>
                    <TableCell className="font-medium">
                      {cp.fornecedores?.razao_social ?? '—'}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm">
                      {cp.descricao}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {cp.forma_pagamento?.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {formatBRL(cp.valor)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(cp.data_pagamento_desejada)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Barra de acao */}
          {selectedIds.size > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
              <div className="text-sm text-blue-800">
                <span className="font-semibold">{selectedIds.size}</span> pagamento(s) selecionado(s)
                {' — '}
                <span className="font-semibold">{formatBRL(valorTotal)}</span>
              </div>

              {/* Aviso se fornecedor sem dados bancarios */}
              {itensSelecionados.some(
                (c) => !c.fornecedores?.dados_bancarios?.banco && c.forma_pagamento !== 'pix',
              ) && (
                <div className="flex items-center gap-1 text-xs text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Alguns fornecedores sem dados bancarios
                </div>
              )}

              {!contaBancariaId ? (
                <div className="flex items-center gap-1 text-xs text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Selecione uma conta bancaria acima
                </div>
              ) : (
                <Button
                  onClick={handleGerar}
                  disabled={gerarMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {gerarMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Gerando...
                    </>
                  ) : (
                    <>
                      <FileOutput className="mr-2 h-4 w-4" />
                      Gerar Remessa CNAB
                    </>
                  )}
                </Button>
              )}
            </div>
          )}

          {/* Sucesso */}
          {gerarMutation.isSuccess && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              Remessa gerada com sucesso! O arquivo foi baixado automaticamente.
            </div>
          )}

          {/* Erro */}
          {gerarMutation.isError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              Erro ao gerar remessa: {(gerarMutation.error as Error).message}
            </div>
          )}
        </>
      )}
    </div>
  )
}
