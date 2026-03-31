import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ChevronRight, Pencil, Plus, Trash2, CheckCircle2,
  AlertTriangle, Clock, XCircle, Phone, Mail, MapPin, User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatBRL, formatCentavosInput } from '@/lib/formatters'
import { useAluno, useUpdateParcela, useDeleteParcela, useCreateParcelas } from './useAlunos'
import AlunoFormDialog from './AlunoFormDialog'
import type { StatusParcela, TipoParcela } from '@/types'
import { format } from 'date-fns'

const STATUS_PARCELA: Record<StatusParcela, { label: string; icon: React.ReactNode; color: string }> = {
  pendente: { label: 'Pendente', icon: <Clock className="h-3.5 w-3.5" />, color: 'text-amber-600 bg-amber-50' },
  pago: { label: 'Pago', icon: <CheckCircle2 className="h-3.5 w-3.5" />, color: 'text-green-600 bg-green-50' },
  vencido: { label: 'Vencido', icon: <AlertTriangle className="h-3.5 w-3.5" />, color: 'text-red-600 bg-red-50' },
  cancelado: { label: 'Cancelado', icon: <XCircle className="h-3.5 w-3.5" />, color: 'text-slate-400 bg-slate-100' },
}

export default function AlunoDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: aluno, isLoading } = useAluno(id)
  const updateParcela = useUpdateParcela()
  const deleteParcela = useDeleteParcela()
  const createParcelas = useCreateParcelas()

  const [editAlunoOpen, setEditAlunoOpen] = useState(false)
  const [marcarPagoId, setMarcarPagoId] = useState<string | null>(null)
  const [deleteParcelaId, setDeleteParcelaId] = useState<{ id: string; alunoId: string } | null>(null)
  const [addParcelaOpen, setAddParcelaOpen] = useState(false)

  // Form parcela avulsa
  const [novaParcela, setNovaParcela] = useState({
    descricao: '', tipo: 'acessoria' as TipoParcela,
    valor_display: '', valor: 0, data_vencimento: '',
  })

  if (isLoading) return <div className="p-6 text-slate-400">Carregando...</div>
  if (!aluno) return <div className="p-6 text-slate-400">Aluno não encontrado</div>

  const parcelas = aluno.parcelas ?? []
  const progresso = aluno.total_pago && aluno.valor_final
    ? Math.min(100, Math.round((aluno.total_pago / aluno.valor_final) * 100))
    : 0

  async function handleMarcarPago(parcelaId: string) {
    await updateParcela.mutateAsync({
      id: parcelaId,
      status: 'pago',
      data_pagamento: new Date().toISOString().split('T')[0],
    })
    setMarcarPagoId(null)
  }

  async function handleAddParcela() {
    if (!novaParcela.descricao || !novaParcela.data_vencimento || novaParcela.valor <= 0) return
    const proximoNumero = Math.max(0, ...parcelas.map(p => p.numero)) + 1
    await createParcelas.mutateAsync([{
      aluno_id: aluno!.id,
      numero: proximoNumero,
      descricao: novaParcela.descricao,
      tipo: novaParcela.tipo,
      valor: novaParcela.valor,
      data_vencimento: novaParcela.data_vencimento,
    }])
    setAddParcelaOpen(false)
    setNovaParcela({ descricao: '', tipo: 'acessoria', valor_display: '', valor: 0, data_vencimento: '' })
  }

  return (
    <div className="p-6 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <button onClick={() => navigate('/escolas')} className="hover:text-slate-700">Escolas</button>
        <ChevronRight className="h-3 w-3" />
        {aluno.turma?.escola && (
          <>
            <button onClick={() => navigate(`/escolas/${aluno.turma?.escola?.id}`)} className="hover:text-slate-700">
              {aluno.turma.escola.nome}
            </button>
            <ChevronRight className="h-3 w-3" />
          </>
        )}
        {aluno.turma && (
          <>
            <button onClick={() => navigate(`/turmas/${aluno.turma_id}`)} className="hover:text-slate-700">
              {aluno.turma.nome}
            </button>
            <ChevronRight className="h-3 w-3" />
          </>
        )}
        <span className="text-slate-900 font-medium">{aluno.nome}</span>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Card dados do aluno */}
        <div className="md:col-span-1 space-y-4">
          <div className="bg-white rounded-lg border p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="h-12 w-12 rounded-full bg-orange-100 flex items-center justify-center">
                <span className="text-orange-600 font-bold text-lg">
                  {aluno.nome.charAt(0).toUpperCase()}
                </span>
              </div>
              <button onClick={() => setEditAlunoOpen(true)} className="p-1.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100">
                <Pencil className="h-4 w-4" />
              </button>
            </div>
            <h2 className="font-bold text-slate-900">{aluno.nome}</h2>
            <div className="mt-1">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                aluno.status === 'ativo' ? 'bg-green-100 text-green-700' :
                aluno.status === 'formado' ? 'bg-blue-100 text-blue-700' :
                aluno.status === 'cancelado' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
              }`}>{aluno.status}</span>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              {aluno.email && <div className="flex items-center gap-2 text-slate-600"><Mail className="h-4 w-4 text-slate-400" />{aluno.email}</div>}
              {aluno.telefone && <div className="flex items-center gap-2 text-slate-600"><Phone className="h-4 w-4 text-slate-400" />{aluno.telefone}</div>}
              {aluno.cpf && <div className="flex items-center gap-2 text-slate-600"><User className="h-4 w-4 text-slate-400" />CPF: {aluno.cpf}</div>}
              {aluno.cidade && <div className="flex items-center gap-2 text-slate-600"><MapPin className="h-4 w-4 text-slate-400" />{aluno.cidade}{aluno.estado ? `/${aluno.estado}` : ''}</div>}
            </div>

            {aluno.responsavel_nome && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-xs font-medium text-slate-500 mb-2">Responsável financeiro</p>
                <p className="text-sm font-medium text-slate-700">{aluno.responsavel_nome}</p>
                {aluno.responsavel_telefone && <p className="text-xs text-slate-500">{aluno.responsavel_telefone}</p>}
                {aluno.responsavel_email && <p className="text-xs text-slate-500">{aluno.responsavel_email}</p>}
              </div>
            )}
          </div>

          {/* Resumo financeiro */}
          <div className="bg-white rounded-lg border p-5 space-y-3">
            <h3 className="font-semibold text-slate-900 text-sm">Resumo Financeiro</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Valor pacote</span>
                <span>{formatBRL(aluno.valor_pacote)}</span>
              </div>
              {aluno.desconto > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Desconto</span>
                  <span className="text-green-600">- {formatBRL(aluno.desconto)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold border-t pt-2">
                <span>Valor final</span>
                <span>{formatBRL(aluno.valor_final)}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Pago</span>
                <span>{formatBRL(aluno.total_pago ?? 0)}</span>
              </div>
              {(aluno.total_vencido ?? 0) > 0 && (
                <div className="flex justify-between text-red-600 font-medium">
                  <span>Em atraso</span>
                  <span>{formatBRL(aluno.total_vencido ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Pendente</span>
                <span>{formatBRL(aluno.total_pendente ?? 0)}</span>
              </div>
            </div>

            {/* Barra de progresso */}
            <div className="pt-1">
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Progresso</span>
                <span>{progresso}%</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full transition-all"
                  style={{ width: `${progresso}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Parcelas */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-lg border">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h3 className="font-semibold text-slate-900">
                Parcelas <span className="text-slate-400 font-normal text-sm">({parcelas.length})</span>
              </h3>
              <Button size="sm" onClick={() => setAddParcelaOpen(true)} variant="outline" className="border-orange-200 text-orange-600 hover:bg-orange-50">
                <Plus className="h-4 w-4 mr-1" /> Parcela avulsa
              </Button>
            </div>

            {parcelas.length === 0 ? (
              <div className="text-center text-slate-400 py-10">
                <p>Nenhuma parcela gerada</p>
              </div>
            ) : (
              <div className="divide-y">
                {parcelas.map(p => {
                  const cfg = STATUS_PARCELA[p.status]
                  const hoje = new Date().toISOString().split('T')[0]
                  const isVencida = p.status === 'pendente' && p.data_vencimento < hoje
                  return (
                    <div key={p.id} className={`flex items-center gap-3 px-5 py-3 hover:bg-slate-50 ${isVencida ? 'bg-red-50/30' : ''}`}>
                      <div className={`flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full ${isVencida ? STATUS_PARCELA.vencido.color : cfg.color}`}>
                        {isVencida ? STATUS_PARCELA.vencido.icon : cfg.icon}
                        {isVencida ? 'Vencido' : cfg.label}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900">{p.descricao ?? `Parcela ${p.numero}`}</p>
                        <p className="text-xs text-slate-400">
                          Venc: {format(new Date(p.data_vencimento + 'T12:00:00'), "dd/MM/yyyy")}
                          {p.data_pagamento && ` · Pago: ${format(new Date(p.data_pagamento + 'T12:00:00'), "dd/MM/yyyy")}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-900">{formatBRL(p.valor)}</p>
                        {p.valor_pago && p.valor_pago !== p.valor && (
                          <p className="text-xs text-green-600">Pago: {formatBRL(p.valor_pago)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        {(p.status === 'pendente' || isVencida) && (
                          <button
                            onClick={() => setMarcarPagoId(p.id)}
                            className="p-1.5 rounded text-slate-400 hover:text-green-600 hover:bg-green-50 transition-colors"
                            title="Marcar como pago"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteParcelaId({ id: p.id, alunoId: aluno.id })}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit aluno */}
      <AlunoFormDialog open={editAlunoOpen} onClose={() => setEditAlunoOpen(false)} turmaId={aluno.turma_id} aluno={aluno} />

      {/* Marcar pago */}
      <AlertDialog open={!!marcarPagoId} onOpenChange={() => setMarcarPagoId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar pagamento?</AlertDialogTitle>
            <AlertDialogDescription>A parcela será marcada como paga na data de hoje.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-green-600 hover:bg-green-700" onClick={() => marcarPagoId && handleMarcarPago(marcarPagoId)}>
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete parcela */}
      <AlertDialog open={!!deleteParcelaId} onOpenChange={() => setDeleteParcelaId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover parcela?</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => { if (deleteParcelaId) deleteParcela.mutate(deleteParcelaId); setDeleteParcelaId(null) }}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add parcela avulsa */}
      <Dialog open={addParcelaOpen} onOpenChange={setAddParcelaOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Parcela Avulsa</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Descrição *</Label>
              <Input value={novaParcela.descricao} onChange={e => setNovaParcela(f => ({ ...f, descricao: e.target.value }))} placeholder="Ex: Foto extra, Taxa cerimônia" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={novaParcela.tipo} onValueChange={v => setNovaParcela(f => ({ ...f, tipo: v as TipoParcela }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mensalidade">Mensalidade</SelectItem>
                    <SelectItem value="entrada">Entrada</SelectItem>
                    <SelectItem value="acessoria">Acessória</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Valor *</Label>
                <Input
                  value={novaParcela.valor_display}
                  onChange={e => {
                    const { display, centavos } = formatCentavosInput(e.target.value)
                    setNovaParcela(f => ({ ...f, valor_display: display, valor: centavos }))
                  }}
                  placeholder="R$ 0,00"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Vencimento *</Label>
              <Input value={novaParcela.data_vencimento} onChange={e => setNovaParcela(f => ({ ...f, data_vencimento: e.target.value }))} type="date" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddParcelaOpen(false)}>Cancelar</Button>
            <Button
              onClick={handleAddParcela}
              disabled={!novaParcela.descricao || !novaParcela.data_vencimento || novaParcela.valor <= 0}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
