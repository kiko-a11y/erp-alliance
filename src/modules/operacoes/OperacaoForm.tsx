import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCreateOperacao, useUpdateOperacao, useTeamMembers, type OperacaoInsert } from './useOperacoes'
import { STATUS_OPERACAO_OPTIONS, buildOperacaoNome, statusToGrupo } from './operacoesHelpers'
import type { Operacao, StatusOperacao, QuadroOperacao, EquipeOperacao } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { Loader2, X, Plus } from 'lucide-react'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  operacao?: Operacao | null
  quadro?: QuadroOperacao
}

export default function OperacaoForm({ open, onOpenChange, operacao, quadro }: Props) {
  const { user } = useAuth()
  const isEdit = !!operacao

  const [escritorio, setEscritorio] = useState('')
  const [clienteNome, setClienteNome] = useState('')
  const [projetoNome, setProjetoNome] = useState('')
  const [descricaoExtra, setDescricaoExtra] = useState('')
  const [responsavelId, setResponsavelId] = useState('')
  const [status, setStatus] = useState<StatusOperacao>('validacao')
  const [buId, setBuId] = useState('')
  const [dataDeadline, setDataDeadline] = useState('')
  const [dataEvento, setDataEvento] = useState('')
  const [observacao, setObservacao] = useState('')
  const [linkDrive, setLinkDrive] = useState('')
  const [equipe, setEquipe] = useState<EquipeOperacao>({})
  const [vincularExistente, setVincularExistente] = useState(false)
  const [projetoExistenteId, setProjetoExistenteId] = useState('')

  const [bus, setBus] = useState<{ id: string; nome: string; fluxo?: string }[]>([])
  const [clientes, setClientes] = useState<{ id: string; razao_social: string; nome_fantasia?: string }[]>([])
  const [clienteId, setClienteId] = useState('')
  const [clienteBusca, setClienteBusca] = useState('')

  const { data: teamMembers } = useTeamMembers()

  // Projetos existentes sem operação vinculada (para vincular)
  const { data: projetosDisponiveis } = useQuery({
    queryKey: ['projetos-sem-operacao', buId],
    queryFn: async () => {
      // Buscar projetos que não têm operação vinculada
      let q = db.from('projetos').select('id, nome').not('status', 'eq', 'cancelado').order('nome')
      if (buId) q = q.eq('bu_id', buId)
      const { data: projetos } = await q

      // Buscar operações que já têm projeto vinculado
      const { data: ops } = await db.from('operacoes').select('projeto_id').not('projeto_id', 'is', null)
      const projetosComOp = new Set((ops ?? []).map((o: any) => o.projeto_id))

      return ((projetos ?? []) as any[]).filter((p: any) => !projetosComOp.has(p.id))
    },
    enabled: vincularExistente,
  })
  const createMutation = useCreateOperacao()
  const updateMutation = useUpdateOperacao()

  // Load BUs
  useEffect(() => {
    db.from('business_units').select('id, nome, fluxo').order('nome').then(({ data }: any) => {
      setBus(data || [])
    })
  }, [])

  // Load clientes (with search)
  useEffect(() => {
    let q = db.from('clientes').select('id, razao_social, nome_fantasia').eq('ativo', true).order('razao_social').limit(50)
    if (clienteBusca) {
      q = q.or(`razao_social.ilike.%${clienteBusca}%,nome_fantasia.ilike.%${clienteBusca}%`)
    }
    q.then(({ data }: any) => {
      setClientes(data || [])
    })
  }, [clienteBusca])

  // Populate form when editing
  useEffect(() => {
    if (operacao) {
      setEscritorio(operacao.escritorio || '')
      setClienteNome(operacao.cliente_nome || '')
      setProjetoNome(operacao.projeto_nome || '')
      setDescricaoExtra(operacao.descricao_extra || '')
      setResponsavelId(operacao.responsavel_id || '')
      setStatus(operacao.status)
      setBuId(operacao.bu_id || '')
      setClienteId(operacao.cliente_id || '')
      setDataDeadline(operacao.data_deadline || '')
      setDataEvento(operacao.data_evento || '')
      setObservacao(operacao.observacao || '')
      setLinkDrive(operacao.link_drive || '')
      setEquipe(operacao.equipe || {})
    } else {
      setEscritorio('')
      setClienteNome('')
      setProjetoNome('')
      setDescricaoExtra('')
      setResponsavelId('')
      setStatus('validacao')
      setBuId('')
      setClienteId('')
      setDataDeadline('')
      setDataEvento('')
      setObservacao('')
      setLinkDrive('')
      setEquipe({})
      setVincularExistente(false)
      setProjetoExistenteId('')
    }
  }, [operacao, open])

  // Derive grupo from status + responsavel
  function getGrupo(): string {
    const responsavelNome = responsavelId && teamMembers
      ? teamMembers.find(m => m.id === responsavelId)?.nome
      : undefined
    return statusToGrupo(status, responsavelNome)
  }

  // Derive quadro from BU selection
  function getQuadro(): QuadroOperacao {
    if (buId && bus.length > 0) {
      const bu = bus.find(b => b.id === buId)
      if (bu?.fluxo) return bu.fluxo as QuadroOperacao
    }
    return quadro || 'fluxo_nsco'
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const nome = buildOperacaoNome({ escritorio, cliente: clienteNome, projeto: projetoNome, extra: descricaoExtra })

    const input: OperacaoInsert = {
      nome,
      escritorio: escritorio || undefined,
      cliente_nome: clienteNome || undefined,
      projeto_nome: projetoNome || undefined,
      descricao_extra: descricaoExtra || undefined,
      responsavel_id: responsavelId || null,
      status,
      bu_id: buId || null,
      cliente_id: clienteId || null,
      data_deadline: dataDeadline || null,
      data_evento: dataEvento || null,
      observacao: observacao || undefined,
      link_drive: linkDrive || undefined,
      grupo: getGrupo(),
      quadro: getQuadro(),
      equipe: Object.fromEntries(
        Object.entries(equipe).filter(([, v]) => v && v.length > 0)
      ) as EquipeOperacao,
    }

    try {
      if (isEdit && operacao) {
        await updateMutation.mutateAsync({ id: operacao.id, ...input })
      } else {
        const novaOp = await createMutation.mutateAsync(input)

        if (vincularExistente && projetoExistenteId && novaOp?.id) {
          // Vincular a projeto existente
          try {
            await db.from('operacoes').update({ projeto_id: projetoExistenteId }).eq('id', novaOp.id)
          } catch {
            // não bloqueia
          }
        } else if (buId && user?.id) {
          // Auto-criar projeto vinculado
          try {
            const { data: projeto } = await db
              .from('projetos')
              .insert({
                nome: projetoNome.trim(),
                bu_id: buId,
                cliente_id: clienteId || null,
                responsavel_id: responsavelId || null,
                data_inicio: dataEvento || null,
                created_by: user.id,
              })
              .select('id')
              .single()
            // Vincular operação ao projeto
            if (projeto?.id && novaOp?.id) {
              await db
                .from('operacoes')
                .update({ projeto_id: projeto.id })
                .eq('id', novaOp.id)
            }
            // Auto-inserir responsável como membro do projeto
            if (projeto?.id && responsavelId) {
              await db
                .from('projeto_membros')
                .insert({ projeto_id: projeto.id, user_id: responsavelId, role: 'responsavel_geral' })
            }
          } catch {
            // Erro ao criar projeto não bloqueia criação da operação
          }
        }
      }
      onOpenChange(false)
    } catch (err) {
      console.error('Erro ao salvar operacao:', err)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar Operação' : 'Nova Operação'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Escritorio + Cliente */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Escritório</Label>
              <Select value={escritorio} onValueChange={setEscritorio}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="BH">BH</SelectItem>
                  <SelectItem value="SP">SP</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Cliente (nome)</Label>
              <Input
                value={clienteNome}
                onChange={e => setClienteNome(e.target.value)}
                placeholder="Nome do cliente"
              />
            </div>
          </div>

          {/* Row 2: Projeto + Extra */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Projeto / Evento *</Label>
                {!isEdit && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vincularExistente}
                      onChange={(e) => { setVincularExistente(e.target.checked); setProjetoExistenteId('') }}
                      className="h-3.5 w-3.5 rounded accent-blue-600"
                    />
                    <span className="text-[11px] text-blue-600">Vincular existente</span>
                  </label>
                )}
              </div>
              {vincularExistente && !isEdit ? (
                <select
                  value={projetoExistenteId}
                  onChange={(e) => {
                    setProjetoExistenteId(e.target.value)
                    const proj = projetosDisponiveis?.find((p: any) => p.id === e.target.value)
                    if (proj) setProjetoNome(proj.nome)
                  }}
                  className="w-full rounded-md border px-3 py-2 text-sm"
                >
                  <option value="">Selecione um projeto...</option>
                  {(projetosDisponiveis ?? []).map((p: any) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              ) : (
                <Input
                  value={projetoNome}
                  onChange={e => setProjetoNome(e.target.value)}
                  placeholder="Nome do projeto"
                  required
                />
              )}
            </div>
            <div>
              <Label>Info Extra</Label>
              <Input
                value={descricaoExtra}
                onChange={e => setDescricaoExtra(e.target.value)}
                placeholder="Datas, detalhes..."
              />
            </div>
          </div>

          {/* Row 3: Responsavel + Status */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Responsável</Label>
              <Select value={responsavelId} onValueChange={setResponsavelId}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {(teamMembers || []).map(m => (
                    <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={v => setStatus(v as StatusOperacao)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPERACAO_OPTIONS.map(o => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 4: BU + Cliente vinculado */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Business Unit</Label>
              <Select value={buId} onValueChange={setBuId}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {bus.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Vincular Cliente (cadastro)</Label>
              <div className="space-y-1">
                <Input
                  value={clienteBusca}
                  onChange={e => setClienteBusca(e.target.value)}
                  placeholder="Buscar cliente..."
                  className="text-xs"
                />
                <Select value={clienteId || 'none'} onValueChange={v => setClienteId(v === 'none' ? '' : v)}>
                  <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {clientes.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nome_fantasia || c.razao_social}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Row 5: Datas */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Data Deadline</Label>
              <Input type="date" value={dataDeadline} onChange={e => setDataDeadline(e.target.value)} />
            </div>
            <div>
              <Label>Data Evento</Label>
              <Input type="date" value={dataEvento} onChange={e => setDataEvento(e.target.value)} />
            </div>
          </div>

          {/* Row 6: Equipe */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Equipe</Label>
            {([
              { key: 'planejamento' as const, label: 'Planejamento' },
              { key: 'criacao' as const, label: 'Criação' },
              { key: 'arquitetura' as const, label: 'Arquitetura' },
              { key: 'producao' as const, label: 'Produção' },
              { key: 'atendimento' as const, label: 'Atendimento' },
              { key: 'squad' as const, label: 'Squad' },
            ]).map(({ key, label }) => (
              <div key={key} className="flex items-start gap-2">
                <span className="w-28 shrink-0 text-xs font-medium text-slate-600 pt-2">{label}</span>
                <div className="flex-1">
                  <div className="flex flex-wrap gap-1 mb-1">
                    {(equipe[key] || []).map((nome, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700"
                      >
                        {nome}
                        <button
                          type="button"
                          onClick={() => {
                            const arr = [...(equipe[key] || [])]
                            arr.splice(idx, 1)
                            setEquipe({ ...equipe, [key]: arr })
                          }}
                          className="rounded-full p-0.5 hover:bg-indigo-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <Select
                    value=""
                    onValueChange={(memberId) => {
                      const membro = teamMembers?.find(m => m.id === memberId)
                      if (!membro) return
                      const current = equipe[key] || []
                      if (current.includes(membro.nome)) return
                      setEquipe({ ...equipe, [key]: [...current, membro.nome] })
                    }}
                  >
                    <SelectTrigger className="h-7 text-xs">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Plus className="h-3 w-3" /> Adicionar
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      {(teamMembers || [])
                        .filter(m => !(equipe[key] || []).includes(m.nome))
                        .map(m => (
                          <SelectItem key={m.id} value={m.id}>{m.nome}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
          </div>

          {/* Link Drive */}
          <div>
            <Label>Link do Drive</Label>
            <Input
              value={linkDrive}
              onChange={e => setLinkDrive(e.target.value)}
              placeholder="https://drive.google.com/..."
              type="url"
            />
          </div>

          {/* Observacao */}
          <div>
            <Label>Observação</Label>
            <Textarea
              value={observacao}
              onChange={e => setObservacao(e.target.value)}
              placeholder="Notas adicionais..."
              rows={3}
            />
          </div>

          {/* Preview do nome */}
          <div className="rounded bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Nome gerado:</p>
            <p className="text-sm font-medium">
              {buildOperacaoNome({ escritorio, cliente: clienteNome, projeto: projetoNome, extra: descricaoExtra }) || '(preencha os campos acima)'}
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || !projetoNome}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'Salvar' : 'Criar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
