import { useState } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useBusinessUnits, useCreateUser, useProjetosAtivos } from '../useConfiguracoes'
import type { UserRole } from '@/types'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const ROLES: Array<{ value: UserRole; label: string }> = [
  { value: 'operacional', label: 'Operacional' },
  { value: 'financeiro', label: 'Financeiro' },
  { value: 'gerente', label: 'Gerente' },
  { value: 'diretoria', label: 'Diretoria' },
  { value: 'convidado', label: 'Convidado (Externo)' },
]

export default function CreateUserDialog({ open, onOpenChange }: Props) {
  const { data: bus } = useBusinessUnits()
  const { data: projetosAtivos } = useProjetosAtivos()
  const createMut = useCreateUser()

  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [role, setRole] = useState<UserRole>('operacional')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [selectedBUs, setSelectedBUs] = useState<Set<string>>(new Set())
  const [selectedProjetos, setSelectedProjetos] = useState<Set<string>>(new Set())
  const [enviarConvite, setEnviarConvite] = useState(true)
  const [erro, setErro] = useState('')

  function reset() {
    setEmail('')
    setNome('')
    setRole('operacional')
    setPassword('')
    setShowPw(false)
    setSelectedBUs(new Set())
    setSelectedProjetos(new Set())
    setEnviarConvite(true)
    setErro('')
  }

  function toggleBU(buId: string) {
    setSelectedBUs((prev) => {
      const next = new Set(prev)
      if (next.has(buId)) next.delete(buId)
      else next.add(buId)
      return next
    })
  }

  function toggleProjeto(projetoId: string) {
    setSelectedProjetos((prev) => {
      const next = new Set(prev)
      if (next.has(projetoId)) next.delete(projetoId)
      else next.add(projetoId)
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    if (!email.trim() || !nome.trim() || !password.trim()) {
      setErro('Preencha todos os campos obrigatorios.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErro('Email invalido. Verifique o formato.')
      return
    }
    if (password.length < 6) {
      setErro('Senha deve ter no minimo 6 caracteres.')
      return
    }
    if (role === 'convidado' && selectedProjetos.size === 0) {
      setErro('Selecione ao menos um projeto para o convidado.')
      return
    }

    try {
      await createMut.mutateAsync({
        email: email.trim(),
        nome: nome.trim(),
        role,
        password,
        enviarConvite,
        buIds: [...selectedBUs],
        projetoIds: role === 'convidado' ? [...selectedProjetos] : undefined,
      })
      reset()
      onOpenChange(false)
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro ao criar usuario')
    }
  }

  const isConvidado = role === 'convidado'

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Novo Usuario</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Email *</label>
            <input
              type="email"
              className="w-full rounded-lg border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@empresa.com"
              required
            />
          </div>

          {/* Nome */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Nome *</label>
            <input
              type="text"
              className="w-full rounded-lg border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome completo"
              required
            />
          </div>

          {/* Role */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Perfil *</label>
            <select
              className="w-full rounded-lg border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as UserRole)
                // Limpar seleções quando troca de tipo
                setSelectedBUs(new Set())
                setSelectedProjetos(new Set())
              }}
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>

          {/* Senha temporaria */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Senha temporaria *</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                className="w-full rounded-lg border px-3 py-2 pr-10 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimo 6 caracteres"
                required
                minLength={6}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowPw(!showPw)}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Enviar convite por email */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="enviarConvite"
              checked={enviarConvite}
              onChange={(e) => setEnviarConvite(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <label htmlFor="enviarConvite" className="text-sm text-slate-600 cursor-pointer">
              Enviar email de convite para o usuario definir a senha
            </label>
          </div>

          {/* Projetos (apenas para convidado) */}
          {isConvidado && (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Projetos *</label>
              <p className="mb-2 text-xs text-slate-400">Selecione os projetos que o convidado tera acesso</p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border p-3">
                {projetosAtivos?.map((proj) => (
                  <label key={proj.id} className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedProjetos.has(proj.id)}
                      onChange={() => toggleProjeto(proj.id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    {proj.nome}
                  </label>
                ))}
                {(!projetosAtivos || projetosAtivos.length === 0) && (
                  <p className="text-xs text-slate-400">Nenhum projeto ativo encontrado</p>
                )}
              </div>
            </div>
          )}

          {/* BUs (apenas para roles internos) */}
          {!isConvidado && (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Unidades de Negocio</label>
              <div className="space-y-1.5 rounded-lg border p-3">
                {bus?.map((bu) => (
                  <label key={bu.id} className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedBUs.has(bu.id)}
                      onChange={() => toggleBU(bu.id)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    {bu.nome}
                  </label>
                ))}
                {(!bus || bus.length === 0) && (
                  <p className="text-xs text-slate-400">Nenhuma BU cadastrada</p>
                )}
              </div>
            </div>
          )}

          {erro && (
            <p className="text-sm text-red-600">{erro}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => { reset(); onOpenChange(false) }}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Usuario
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
