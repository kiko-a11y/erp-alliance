import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  useFilaSemana,
  useMembrosFinanceiro,
  useAtribuirResponsavel,
  useMarcarPago,
  useAdiarPagamento,
  useUploadComprovantePainel,
} from './usePainelFinanceiro'
import {
  Search,
  CheckCircle2,
  Loader2,
  FileOutput,
  Calendar,
  UserPlus,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Upload,
  Banknote,
  Copy,
} from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useContasBancariasSelect } from '@/modules/contas-bancarias/useContasBancarias'

// ---------- Helpers ----------

function formatDate(d: string | null): string {
  if (!d) return '-'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function diasAtraso(data: string): number {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const venc = new Date(data + 'T00:00:00')
  return Math.ceil((hoje.getTime() - venc.getTime()) / (1000 * 60 * 60 * 24))
}

function formatCNPJ(cnpj: string): string {
  const c = (cnpj || '').replace(/\D/g, '')
  if (c.length === 14) return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`
  if (c.length === 11) return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`
  return cnpj
}

const FORMA_LABELS: Record<string, string> = {
  boleto: 'Boleto',
  ted: 'TED',
  pix: 'PIX',
  gps: 'GPS',
  darf: 'DARF',
  concessionaria: 'Concess.',
}

const STATUS_LABELS: Record<string, string> = {
  aprovado_gerente: 'Aprov. Gerente',
  aprovado_diretoria: 'Aprov. Diretoria',
  processado: 'Processado',
}

// ---------- Component ----------

type PeriodoOpcao = 'semana' | '15dias' | '30dias' | 'todos'

const PERIODO_LABELS: Record<PeriodoOpcao, string> = {
  semana: 'Esta semana',
  '15dias': 'Proximos 15 dias',
  '30dias': 'Proximos 30 dias',
  todos: 'Todos aprovados',
}

function getDataLimite(periodo: PeriodoOpcao): string | undefined {
  if (periodo === 'todos') return '2099-12-31'
  const d = new Date()
  if (periodo === 'semana') {
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? 0 : 7)
    d.setDate(diff)
  } else if (periodo === '15dias') {
    d.setDate(d.getDate() + 15)
  } else if (periodo === '30dias') {
    d.setDate(d.getDate() + 30)
  }
  return d.toISOString().split('T')[0]
}

export default function FilaSemanaTab() {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [responsavelFiltro, setResponsavelFiltro] = useState<string>('')
  const [periodo, setPeriodo] = useState<PeriodoOpcao>('semana')
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [expandido, setExpandido] = useState<string | null>(null)
  const [showAdiar, setShowAdiar] = useState(false)
  const [novaData, setNovaData] = useState('')
  const [showAtribuir, setShowAtribuir] = useState(false)
  const [dataPagamento, setDataPagamento] = useState(new Date().toISOString().split('T')[0])
  const [contaBancariaId, setContaBancariaId] = useState('')

  const ateData = getDataLimite(periodo)
  const { data: fila, isLoading, isError } = useFilaSemana({ busca, responsavel_id: responsavelFiltro || undefined, ate_data: ateData })
  const { data: membros } = useMembrosFinanceiro()
  const { data: contasBancarias } = useContasBancariasSelect()

  const atribuirMut = useAtribuirResponsavel()
  const marcarPagoMut = useMarcarPago()
  const adiarMut = useAdiarPagamento()
  const uploadMut = useUploadComprovantePainel()

  const ids = Array.from(selecionados)
  const totalSelecionado = useMemo(() => {
    if (!fila) return 0
    return fila.filter((c) => selecionados.has(c.id)).reduce((s, c) => s + c.valor, 0)
  }, [fila, selecionados])

  const toggleAll = () => {
    if (!fila) return
    if (selecionados.size === fila.length) {
      setSelecionados(new Set())
    } else {
      setSelecionados(new Set(fila.map((c) => c.id)))
    }
  }

  const toggle = (id: string) => {
    const next = new Set(selecionados)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelecionados(next)
  }

  const handleMarcarPago = () => {
    if (ids.length === 0) return
    if (!contaBancariaId) {
      alert('Selecione a conta bancaria de saida antes de marcar como pago.')
      return
    }
    marcarPagoMut.mutate({ ids, data_pagamento_real: dataPagamento, conta_bancaria_id: contaBancariaId }, {
      onSuccess: () => setSelecionados(new Set()),
    })
  }

  const handleAdiar = () => {
    if (ids.length === 0 || !novaData) return
    adiarMut.mutate({ ids, nova_data: novaData }, {
      onSuccess: () => {
        setSelecionados(new Set())
        setShowAdiar(false)
      },
    })
  }

  const handleAtribuir = (responsavelId: string) => {
    if (ids.length === 0) return
    atribuirMut.mutate({ ids, responsavel_id: responsavelId }, {
      onSuccess: () => {
        setSelecionados(new Set())
        setShowAtribuir(false)
      },
    })
  }

  const handleGerarRemessa = () => {
    navigate('/remessas', { state: { contaIds: ids } })
  }

  return (
    <div className="space-y-4">
      {/* Período */}
      <div className="flex flex-wrap gap-1">
        {(Object.keys(PERIODO_LABELS) as PeriodoOpcao[]).map((p) => (
          <button
            key={p}
            onClick={() => { setPeriodo(p); setSelecionados(new Set()) }}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              periodo === p
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}
          >
            {PERIODO_LABELS[p]}
          </button>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por descricao, numero..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={responsavelFiltro}
          onChange={(e) => setResponsavelFiltro(e.target.value)}
          className="rounded-md border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">Todos os responsaveis</option>
          {membros?.map((m) => (
            <option key={m.id} value={m.id}>{m.nome}</option>
          ))}
          <option value="__sem__">Sem responsavel</option>
        </select>
      </div>

      {/* Barra de ações bulk */}
      {selecionados.size > 0 && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span className="text-sm font-medium text-blue-800">
            {selecionados.size} selecionado{selecionados.size > 1 ? 's' : ''} — {formatBRL(totalSelecionado)}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            {/* Marcar pago */}
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
                className="rounded border px-2 py-1 text-xs"
              />
              <Select value={contaBancariaId} onValueChange={setContaBancariaId}>
                <SelectTrigger className="h-8 w-[180px] text-xs">
                  <SelectValue placeholder="Conta bancaria..." />
                </SelectTrigger>
                <SelectContent>
                  {(contasBancarias ?? []).map((cb) => (
                    <SelectItem key={cb.id} value={cb.id}>
                      {cb.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                className="gap-1 bg-green-600 hover:bg-green-700"
                onClick={handleMarcarPago}
                disabled={marcarPagoMut.isPending || !contaBancariaId}
              >
                {marcarPagoMut.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                Marcar Pago
              </Button>
            </div>

            {/* Gerar remessa */}
            <Button size="sm" variant="outline" className="gap-1" onClick={handleGerarRemessa}>
              <FileOutput className="h-3 w-3" />
              Gerar Remessa CNAB
            </Button>

            {/* Adiar */}
            {showAdiar ? (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={novaData}
                  onChange={(e) => setNovaData(e.target.value)}
                  className="rounded border px-2 py-1 text-xs"
                />
                <Button size="sm" variant="outline" onClick={handleAdiar} disabled={adiarMut.isPending || !novaData}>
                  Confirmar
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowAdiar(false)}>X</Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowAdiar(true)}>
                <Calendar className="h-3 w-3" />
                Adiar
              </Button>
            )}

            {/* Atribuir */}
            {showAtribuir ? (
              <div className="flex items-center gap-1">
                <select
                  className="rounded border px-2 py-1 text-xs"
                  onChange={(e) => {
                    if (e.target.value) handleAtribuir(e.target.value)
                  }}
                  defaultValue=""
                >
                  <option value="" disabled>Selecione...</option>
                  {membros?.map((m) => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
                <Button size="sm" variant="ghost" onClick={() => setShowAtribuir(false)}>X</Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowAtribuir(true)}>
                <UserPlus className="h-3 w-3" />
                Atribuir
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-xl border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm text-red-500">Erro ao carregar dados. Tente recarregar a pagina.</p>
          </div>
        ) : !fila?.length ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <CheckCircle2 className="mb-3 h-10 w-10 text-green-300" />
            <p className="text-sm text-slate-500">
              {periodo === 'semana'
                ? 'Nenhum pagamento pendente esta semana'
                : periodo === 'todos'
                ? 'Nenhum pagamento aprovado pendente'
                : `Nenhum pagamento nos proximos ${periodo === '15dias' ? '15' : '30'} dias`}
            </p>
            <p className="text-xs text-slate-400 mt-1">Todos os pagamentos aprovados estao em dia!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-left text-xs font-medium uppercase text-slate-500">
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={selecionados.size === fila.length && fila.length > 0}
                      onChange={toggleAll}
                      className="rounded"
                    />
                  </th>
                  <th className="px-3 py-3">Nro</th>
                  <th className="px-3 py-3">Fornecedor</th>
                  <th className="px-3 py-3">Projeto</th>
                  <th className="px-3 py-3">Descricao</th>
                  <th className="px-3 py-3">Parcela</th>
                  <th className="px-3 py-3 text-right">Valor</th>
                  <th className="px-3 py-3">Pagamento</th>
                  <th className="px-3 py-3">Forma</th>
                  <th className="px-3 py-3">Solicitado por</th>
                  <th className="px-3 py-3">Responsavel</th>
                  <th className="px-3 py-3 text-center">Status</th>
                  <th className="px-3 py-3 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {fila.map((cp) => {
                  const atraso = diasAtraso(cp.data_pagamento_desejada)
                  const atrasado = atraso > 0
                  const isExpanded = expandido === cp.id
                  const isSelected = selecionados.has(cp.id)

                  return (
                    <>
                      <tr
                        key={cp.id}
                        className={cn(
                          'hover:bg-slate-50 transition-colors',
                          atrasado && 'bg-red-50/50',
                          isSelected && 'bg-blue-50/50'
                        )}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggle(cp.id)}
                            className="rounded"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            className="text-xs font-mono text-blue-600 hover:underline"
                            onClick={() => navigate(`/contas-a-pagar/${cp.id}`)}
                          >
                            {cp.numero_programacao || '-'}
                          </button>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-slate-800 truncate max-w-[180px]">
                            {cp.fornecedor?.razao_social || '-'}
                          </p>
                          {cp.numero_nf && (
                            <p className="text-[10px] text-slate-400">NF: {cp.numero_nf}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {cp.projeto?.nome || cp.plano_contas_admin?.nome || '-'}
                          {cp.projeto_subgrupo && (
                            <p className="text-[10px] text-slate-400">{cp.projeto_subgrupo.nome}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600 max-w-[200px] truncate">
                          {cp.descricao}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-center">
                          {cp.parcela_numero && cp.parcela_total ? (
                            <Badge variant="secondary" className="text-[10px]">
                              {cp.parcela_numero}/{cp.parcela_total}
                            </Badge>
                          ) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                          {formatBRL(cp.valor)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={cn('text-xs font-medium', atrasado ? 'text-red-600' : 'text-slate-700')}>
                            {formatDate(cp.data_pagamento_desejada)}
                          </span>
                          {atrasado && (
                            <p className="text-[10px] text-red-500">{atraso}d atrasado</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="secondary" className="text-[10px]">
                            {FORMA_LABELS[cp.forma_pagamento] || cp.forma_pagamento}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {cp.criador?.nome || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          {cp.responsavel ? (
                            <Badge variant="default" className="text-[10px]">
                              {cp.responsavel.nome.split(' ')[0]}
                            </Badge>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <Badge
                            variant={cp.status === 'aprovado_diretoria' ? 'default' : 'secondary'}
                            className="text-[10px]"
                          >
                            {STATUS_LABELS[cp.status] || cp.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            onClick={() => setExpandido(isExpanded ? null : cp.id)}
                            className="p-1 rounded hover:bg-slate-100"
                          >
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </td>
                      </tr>

                      {/* Linha expandida — dados bancários + ações */}
                      {isExpanded && (
                        <tr key={`${cp.id}-detail`} className="bg-slate-50/80">
                          <td colSpan={13} className="px-6 py-4">
                            <div className="grid gap-4 sm:grid-cols-3">
                              {/* Dados bancários */}
                              <div className="rounded-lg border bg-white p-3 space-y-1.5">
                                <p className="text-[10px] font-semibold uppercase text-slate-500">Dados Bancarios</p>
                                {cp.fornecedor?.dados_bancarios ? (
                                  <>
                                    {cp.fornecedor.dados_bancarios.pix && (
                                      <div className="flex items-center gap-2">
                                        <Banknote className="h-3 w-3 text-green-600" />
                                        <span className="text-xs text-slate-700">
                                          PIX: {cp.fornecedor.dados_bancarios.pix}
                                        </span>
                                        <button
                                          onClick={() => navigator.clipboard.writeText(cp.fornecedor!.dados_bancarios.pix)}
                                          className="text-slate-400 hover:text-slate-600"
                                        >
                                          <Copy className="h-3 w-3" />
                                        </button>
                                      </div>
                                    )}
                                    {cp.fornecedor.dados_bancarios.banco && (
                                      <p className="text-xs text-slate-600">
                                        {cp.fornecedor.dados_bancarios.banco} | Ag: {cp.fornecedor.dados_bancarios.agencia} | CC: {cp.fornecedor.dados_bancarios.conta}
                                      </p>
                                    )}
                                    <p className="text-[10px] text-slate-400 font-mono">
                                      CNPJ: {formatCNPJ(cp.fornecedor.cnpj || cp.fornecedor.cpf || '')}
                                    </p>
                                  </>
                                ) : (
                                  <p className="text-xs text-slate-400">Sem dados bancarios cadastrados</p>
                                )}
                              </div>

                              {/* Info do pagamento */}
                              <div className="rounded-lg border bg-white p-3 space-y-1.5">
                                <p className="text-[10px] font-semibold uppercase text-slate-500">Informacoes</p>
                                <p className="text-xs text-slate-600">
                                  BU: <span className="font-medium">{cp.bu?.nome || '-'}</span>
                                </p>
                                <p className="text-xs text-slate-600">
                                  Vencimento: <span className="font-medium">{formatDate(cp.data_vencimento)}</span>
                                </p>
                                {cp.lote_pagamento && (
                                  <p className="text-xs text-slate-600">
                                    Lote: <Badge variant="secondary" className="text-[10px]">{cp.lote_pagamento}</Badge>
                                  </p>
                                )}
                              </div>

                              {/* Ações rápidas */}
                              <div className="rounded-lg border bg-white p-3 space-y-2">
                                <p className="text-[10px] font-semibold uppercase text-slate-500">Acoes</p>
                                <div className="flex flex-col gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full justify-start gap-2 text-xs"
                                    onClick={() => navigate(`/contas-a-pagar/${cp.id}`)}
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    Ver detalhes
                                  </Button>
                                  <label className="flex items-center gap-2 cursor-pointer rounded-md border px-3 py-1.5 text-xs hover:bg-slate-50">
                                    <Upload className="h-3 w-3 text-slate-500" />
                                    Anexar comprovante
                                    <input
                                      type="file"
                                      className="hidden"
                                      accept=".pdf,.jpg,.jpeg,.png"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0]
                                        if (file) uploadMut.mutate({ id: cp.id, file })
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  )
                })}
              </tbody>
            </table>

            {/* Total da fila */}
            <div className="border-t bg-slate-50 px-4 py-3 text-right">
              <span className="text-sm text-slate-500">
                Total: <span className="font-bold text-slate-800">{formatBRL(fila.reduce((s, c) => s + c.valor, 0))}</span>
                {' '}({fila.length} pagamentos)
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
