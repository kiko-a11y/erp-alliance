import { useState, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, CheckCircle2, AlertCircle, FileText, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { formatBRL, formatDate } from '@/lib/formatters'
import {
  useFatura,
  useLancamentosFatura,
  useClassificarLancamento,
  useClassificarBulk,
  useFecharFatura,
  useDeleteFatura,
  useBusinessUnitsCartoes,
  useProjetosSelect,
  useSubgruposSelect,
  usePlanoContasAdminSelect,
  CATEGORIA_AUTO_LABELS,
  STATUS_FATURA_LABELS,
  type CartaoLancamento,
  type ClassificarLancamentoInput,
} from './useCartoesCorporativos'

// ---------- Inline Classification Component ----------

function InlineClassification({
  lancamento,
  onClassify,
  isPending,
}: {
  lancamento: CartaoLancamento
  onClassify: (input: Omit<ClassificarLancamentoInput, 'id' | 'classificado_por'>) => void
  isPending: boolean
}) {
  const [tipo, setTipo] = useState(lancamento.tipo_despesa || '')
  const [buId, setBuId] = useState(lancamento.bu_id || '')
  const [projetoId, setProjetoId] = useState(lancamento.projeto_id || '')
  const [subgrupoId, setSubgrupoId] = useState(lancamento.subgrupo_id || '')
  const [planoId, setPlanoId] = useState(lancamento.plano_contas_admin_id || '')

  const { data: bus } = useBusinessUnitsCartoes()
  const { data: projetos } = useProjetosSelect(buId || undefined)
  const { data: subgrupos } = useSubgruposSelect(projetoId || undefined)
  const { data: planoContas } = usePlanoContasAdminSelect(buId || undefined)

  const isClassified = !!lancamento.tipo_despesa

  function handleSave() {
    if (!tipo || !buId) return

    onClassify({
      tipo_despesa: tipo,
      bu_id: buId || null,
      projeto_id: tipo === 'projeto' ? (projetoId || null) : null,
      subgrupo_id: tipo === 'projeto' ? (subgrupoId || null) : null,
      plano_contas_admin_id: tipo === 'administrativa' ? (planoId || null) : null,
    })
  }

  if (isClassified) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-emerald-600">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {lancamento.tipo_despesa === 'projeto' ? 'Projeto' : 'Administrativa'}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Select value={tipo} onValueChange={(v) => { setTipo(v); setProjetoId(''); setSubgrupoId(''); setPlanoId('') }}>
        <SelectTrigger className="h-7 w-[110px] text-xs">
          <SelectValue placeholder="Tipo..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="projeto">Projeto</SelectItem>
          <SelectItem value="administrativa">Administrativa</SelectItem>
        </SelectContent>
      </Select>

      <Select value={buId} onValueChange={(v) => { setBuId(v); setProjetoId(''); setSubgrupoId(''); setPlanoId('') }}>
        <SelectTrigger className="h-7 w-[120px] text-xs">
          <SelectValue placeholder="BU..." />
        </SelectTrigger>
        <SelectContent>
          {bus?.map((b) => (
            <SelectItem key={b.id} value={b.id}>{b.nome}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {tipo === 'projeto' && buId && (
        <>
          <Select value={projetoId} onValueChange={(v) => { setProjetoId(v); setSubgrupoId('') }}>
            <SelectTrigger className="h-7 w-[140px] text-xs">
              <SelectValue placeholder="Projeto..." />
            </SelectTrigger>
            <SelectContent>
              {projetos?.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {projetoId && (
            <Select value={subgrupoId} onValueChange={setSubgrupoId}>
              <SelectTrigger className="h-7 w-[140px] text-xs">
                <SelectValue placeholder="Subgrupo..." />
              </SelectTrigger>
              <SelectContent>
                {subgrupos?.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </>
      )}

      {tipo === 'administrativa' && buId && (
        <Select value={planoId} onValueChange={setPlanoId}>
          <SelectTrigger className="h-7 w-[160px] text-xs">
            <SelectValue placeholder="Plano contas..." />
          </SelectTrigger>
          <SelectContent>
            {planoContas?.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {tipo && buId && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs px-2"
          onClick={handleSave}
          disabled={isPending}
        >
          {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : 'OK'}
        </Button>
      )}
    </div>
  )
}

// ---------- Bulk Classification Dialog ----------

function BulkDialog({
  open,
  onOpenChange,
  selectedIds,
  onConfirm,
  isPending,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedIds: string[]
  onConfirm: (input: Omit<ClassificarLancamentoInput, 'id' | 'classificado_por'>) => void
  isPending: boolean
}) {
  const [tipo, setTipo] = useState('')
  const [buId, setBuId] = useState('')
  const [projetoId, setProjetoId] = useState('')
  const [subgrupoId, setSubgrupoId] = useState('')
  const [planoId, setPlanoId] = useState('')
  const [observacao, setObservacao] = useState('')

  const { data: bus } = useBusinessUnitsCartoes()
  const { data: projetos } = useProjetosSelect(buId || undefined)
  const { data: subgrupos } = useSubgruposSelect(projetoId || undefined)
  const { data: planoContas } = usePlanoContasAdminSelect(buId || undefined)

  function handleConfirm() {
    if (!tipo || !buId) return
    onConfirm({
      tipo_despesa: tipo,
      bu_id: buId || null,
      projeto_id: tipo === 'projeto' ? (projetoId || null) : null,
      subgrupo_id: tipo === 'projeto' ? (subgrupoId || null) : null,
      plano_contas_admin_id: tipo === 'administrativa' ? (planoId || null) : null,
      observacao: observacao || null,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Classificar {selectedIds.length} lancamentos</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Tipo de Despesa *</Label>
            <Select value={tipo} onValueChange={(v) => { setTipo(v); setProjetoId(''); setSubgrupoId(''); setPlanoId('') }}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="projeto">Projeto</SelectItem>
                <SelectItem value="administrativa">Administrativa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Business Unit *</Label>
            <Select value={buId} onValueChange={(v) => { setBuId(v); setProjetoId(''); setSubgrupoId(''); setPlanoId('') }}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {bus?.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {tipo === 'projeto' && buId && (
            <>
              <div className="space-y-1.5">
                <Label>Projeto</Label>
                <Select value={projetoId} onValueChange={(v) => { setProjetoId(v); setSubgrupoId('') }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {projetos?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {projetoId && (
                <div className="space-y-1.5">
                  <Label>Subgrupo</Label>
                  <Select value={subgrupoId} onValueChange={setSubgrupoId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {subgrupos?.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}

          {tipo === 'administrativa' && buId && (
            <div className="space-y-1.5">
              <Label>Plano de Contas</Label>
              <Select value={planoId} onValueChange={setPlanoId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {planoContas?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Observacao</Label>
            <Input
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Opcional..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!tipo || !buId || isPending}
            >
              {isPending ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Classificando...</>
              ) : (
                `Classificar ${selectedIds.length} lancamentos`
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Main Page ----------

export default function FaturaDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const { data: fatura, isLoading: loadingFatura } = useFatura(id)
  const { data: lancamentos, isLoading: loadingLanc } = useLancamentosFatura(id)
  const classificarMut = useClassificarLancamento()
  const classificarBulkMut = useClassificarBulk()
  const fecharMut = useFecharFatura()
  const deleteMut = useDeleteFatura()

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkOpen, setBulkOpen] = useState(false)

  const isLoading = loadingFatura || loadingLanc

  // Summary stats
  const stats = useMemo(() => {
    if (!lancamentos) return { total: 0, classificadosProjeto: 0, classificadosAdmin: 0, pendentes: 0 }

    let classificadosProjeto = 0
    let classificadosAdmin = 0
    let pendentes = 0

    for (const l of lancamentos) {
      if (!l.tipo_despesa) pendentes++
      else if (l.tipo_despesa === 'projeto') classificadosProjeto++
      else classificadosAdmin++
    }

    return {
      total: lancamentos.length,
      classificadosProjeto,
      classificadosAdmin,
      pendentes,
    }
  }, [lancamentos])

  const allClassified = stats.pendentes === 0 && stats.total > 0
  const progressPct = stats.total > 0
    ? Math.round(((stats.classificadosProjeto + stats.classificadosAdmin) / stats.total) * 100)
    : 0

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    if (!lancamentos) return
    const unclassified = lancamentos.filter((l) => !l.tipo_despesa)
    if (selected.size === unclassified.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(unclassified.map((l) => l.id)))
    }
  }

  function handleInlineClassify(lancamentoId: string, input: Omit<ClassificarLancamentoInput, 'id' | 'classificado_por'>) {
    classificarMut.mutate({
      id: lancamentoId,
      classificado_por: user!.id,
      ...input,
    })
  }

  function handleBulkConfirm(input: Omit<ClassificarLancamentoInput, 'id' | 'classificado_por'>) {
    const inputs: ClassificarLancamentoInput[] = Array.from(selected).map((id) => ({
      id,
      classificado_por: user!.id,
      ...input,
    }))

    classificarBulkMut.mutate(inputs, {
      onSuccess: () => {
        setSelected(new Set())
        setBulkOpen(false)
      },
    })
  }

  async function handleFechar() {
    if (!fatura || !user) return
    try {
      await fecharMut.mutateAsync({ faturaId: fatura.id, userId: user.id })
    } catch {
      // Error handled by React Query
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  if (!fatura) {
    return (
      <div className="py-16 text-center text-slate-500">
        Fatura nao encontrada.
      </div>
    )
  }

  const statusVariant = fatura.status === 'pendente' ? 'warning'
    : fatura.status === 'classificada' ? 'info'
    : fatura.status === 'paga' ? 'success'
    : 'secondary'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/cartoes')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-800">
              Fatura {fatura.cartao_nome}
            </h1>
            <Badge variant={statusVariant as 'warning' | 'info' | 'success' | 'secondary'}>
              {STATUS_FATURA_LABELS[fatura.status] ?? fatura.status}
            </Badge>
          </div>
          <p className="text-sm text-slate-500">
            Mes: {fatura.mes_referencia}
            {fatura.data_vencimento && ` | Vencimento: ${formatDate(fatura.data_vencimento)}`}
            {` | Total: ${formatBRL(fatura.valor_total)}`}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">
            Classificados: {stats.classificadosProjeto + stats.classificadosAdmin}/{stats.total}
          </span>
          <span className="font-medium text-slate-700">{progressPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100">
          <div
            className="h-2 rounded-full bg-blue-500 transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500">Total Fatura</p>
            <p className="text-lg font-bold text-slate-800">{formatBRL(fatura.valor_total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500">Projeto</p>
            <p className="text-lg font-bold text-blue-600">{stats.classificadosProjeto}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500">Administrativa</p>
            <p className="text-lg font-bold text-violet-600">{stats.classificadosAdmin}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500">Pendentes</p>
            <p className="text-lg font-bold text-amber-600">{stats.pendentes}</p>
          </CardContent>
        </Card>
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span className="text-sm font-medium text-blue-700">
            {selected.size} selecionado(s)
          </span>
          <Button size="sm" onClick={() => setBulkOpen(true)}>
            Classificar Selecionados
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Limpar
          </Button>
        </div>
      )}

      {/* Lancamentos table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Lancamentos ({lancamentos?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!lancamentos || lancamentos.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Nenhum lancamento nesta fatura.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">
                      <Checkbox
                        checked={
                          lancamentos.filter((l) => !l.tipo_despesa).length > 0 &&
                          selected.size === lancamentos.filter((l) => !l.tipo_despesa).length
                        }
                        onCheckedChange={toggleAll}
                      />
                    </TableHead>
                    <TableHead className="w-[90px]">Data</TableHead>
                    <TableHead>Descricao</TableHead>
                    <TableHead className="w-[110px]">Valor</TableHead>
                    <TableHead className="w-[100px]">Cat. Auto</TableHead>
                    <TableHead>Classificacao</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lancamentos.map((l) => (
                    <TableRow key={l.id} className={l.tipo_despesa ? 'bg-emerald-50/30' : ''}>
                      <TableCell>
                        {!l.tipo_despesa && (
                          <Checkbox
                            checked={selected.has(l.id)}
                            onCheckedChange={() => toggleSelect(l.id)}
                          />
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-slate-600 font-mono whitespace-nowrap">
                        {formatDate(l.data)}
                      </TableCell>
                      <TableCell className="text-sm text-slate-800 max-w-[250px] truncate">
                        {l.descricao}
                      </TableCell>
                      <TableCell className="text-sm font-mono font-medium text-slate-700 whitespace-nowrap">
                        {formatBRL(l.valor)}
                      </TableCell>
                      <TableCell>
                        {l.categoria_auto ? (
                          <Badge variant="outline" className="text-[10px]">
                            {CATEGORIA_AUTO_LABELS[l.categoria_auto] ?? l.categoria_auto}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <InlineClassification
                          lancamento={l}
                          onClassify={(input) => handleInlineClassify(l.id, input)}
                          isPending={classificarMut.isPending}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="flex items-center justify-between border-t pt-4">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          {allClassified ? (
            <><CheckCircle2 className="h-4 w-4 text-emerald-500" />Todos os lancamentos foram classificados</>
          ) : (
            <><AlertCircle className="h-4 w-4 text-amber-500" />{stats.pendentes} lancamento(s) pendente(s)</>
          )}
        </div>

        <div className="flex items-center gap-2">
          {fatura.status !== 'paga' && (
            <Button
              variant="destructive"
              size="sm"
              disabled={deleteMut.isPending}
              onClick={async () => {
                if (!confirm('Tem certeza que deseja excluir esta fatura? Todos os lançamentos serão apagados.')) return
                await deleteMut.mutateAsync(fatura.id)
                navigate('/cartoes')
              }}
            >
              {deleteMut.isPending ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-1" />
              )}
              Excluir Fatura
            </Button>
          )}
          <Button
            onClick={handleFechar}
            disabled={!allClassified || fatura.status === 'paga' || fecharMut.isPending}
          >
            {fecharMut.isPending ? (
              <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Fechando...</>
            ) : fatura.status === 'paga' ? (
              'Fatura Fechada'
            ) : (
              'Fechar Fatura'
            )}
          </Button>
        </div>
      </div>

      {/* Bulk dialog */}
      <BulkDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        selectedIds={Array.from(selected)}
        onConfirm={handleBulkConfirm}
        isPending={classificarBulkMut.isPending}
      />
    </div>
  )
}
