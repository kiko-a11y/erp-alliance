import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import {
  useNotificacoesNaoLidas,
  useNotificacoes,
  useMarcarLida,
  useMarcarTodasLidas,
  useNotificacoesRealtime,
} from '@/hooks/useNotificacoes'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { LogOut, User, Camera, Loader2, Bell, MessageCircle, CheckCheck, KeyRound } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// ---------- Helpers ----------

const ROLE_LABELS: Record<string, string> = {
  operacional: 'Operacional',
  financeiro: 'Financeiro',
  gerente: 'Gerente',
  diretoria: 'Diretoria',
  convidado: 'Convidado',
}

function getInitials(nome: string) {
  return nome
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const AVATAR_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-purple-100 text-purple-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-700',
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
]

function getAvatarColor(nome: string) {
  const idx = nome.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % AVATAR_COLORS.length
  return AVATAR_COLORS[idx]
}

function tempoRelativo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)

  if (diff < 60) return 'agora'
  if (diff < 3600) return `${Math.floor(diff / 60)}min`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

// ---------- Avatar Component ----------

function AvatarCircle({
  nome,
  avatarUrl,
  size = 'sm',
}: {
  nome: string
  avatarUrl?: string | null
  size?: 'sm' | 'lg'
}) {
  const initials = getInitials(nome)
  const dim = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-20 w-20 text-2xl'
  const colorClass = getAvatarColor(nome)

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={nome}
        className={`${dim} shrink-0 rounded-full object-cover`}
      />
    )
  }

  return (
    <div className={`${dim} ${colorClass} shrink-0 flex items-center justify-center rounded-full font-semibold`}>
      {initials}
    </div>
  )
}

// ---------- Main Component ----------

export default function UserProfileMenu() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)
  const [senhaOpen, setSenhaOpen] = useState(false)
  const [senhaAtual, setSenhaAtual] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  const [senhaConfirma, setSenhaConfirma] = useState('')
  const [senhaLoading, setSenhaLoading] = useState(false)
  const [senhaErro, setSenhaErro] = useState('')
  const [uploading, setUploading] = useState(false)
  const [localAvatarUrl, setLocalAvatarUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Notificacoes
  const { data: naoLidas = 0 } = useNotificacoesNaoLidas(user?.id)
  const { data: notificacoes = [] } = useNotificacoes(user?.id)
  const marcarLida = useMarcarLida()
  const marcarTodas = useMarcarTodasLidas()
  useNotificacoesRealtime(user?.id)

  if (!user) return null

  const displayAvatarUrl = localAvatarUrl || user.avatar_url || null

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !user) return

    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowed.includes(file.type)) {
      alert('Tipo de arquivo nao suportado. Envie uma imagem (JPG, PNG, GIF ou WebP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Imagem muito grande. Maximo 5MB.')
      return
    }

    setUploading(true)
    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${user.id}/avatar.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('avatares')
        .upload(path, file, { upsert: true })

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from('avatares')
        .getPublicUrl(path)

      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = supabase as any
      const { error: updateError } = await db
        .from('users')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)

      if (updateError) throw updateError

      setLocalAvatarUrl(publicUrl)
    } catch (err) {
      console.error('Erro ao fazer upload do avatar:', err)
      alert('Erro ao atualizar foto. Tente novamente.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function handleNotificacaoClick(notifId: string, operacaoId?: string | null) {
    marcarLida.mutate(notifId)
    if (operacaoId) {
      navigate(`/operacoes/${operacaoId}`)
    }
  }

  const recentNotifs = notificacoes.slice(0, 10)

  return (
    <div className="flex items-center gap-2">
      {/* Sino de Notificacoes */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="relative flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
          >
            <Bell className="h-4.5 w-4.5" />
            {naoLidas > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {naoLidas > 99 ? '99+' : naoLidas}
              </span>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-sm font-semibold text-slate-700">Notificacoes</span>
            {naoLidas > 0 && (
              <button
                type="button"
                onClick={() => marcarTodas.mutate(user.id)}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
              >
                <CheckCheck className="h-3 w-3" />
                Marcar todas como lidas
              </button>
            )}
          </div>
          <DropdownMenuSeparator />

          {recentNotifs.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-slate-400">
              <Bell className="h-6 w-6 mb-1" />
              <p className="text-xs">Nenhuma notificacao</p>
            </div>
          ) : (
            <div className="max-h-[320px] overflow-y-auto">
              {recentNotifs.map(n => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleNotificacaoClick(n.id, n.operacao_id)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-slate-50 ${!n.lido ? 'bg-blue-50/50' : ''}`}
                >
                  <div className="mt-0.5 shrink-0">
                    <MessageCircle className={`h-4 w-4 ${!n.lido ? 'text-blue-500' : 'text-slate-400'}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`truncate text-sm ${!n.lido ? 'font-medium text-slate-800' : 'text-slate-600'}`}>
                        {n.titulo}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-400">{tempoRelativo(n.created_at)}</span>
                    </div>
                    {n.descricao && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{n.descricao}</p>
                    )}
                    {n.operacao?.nome && (
                      <p className="mt-0.5 truncate text-[10px] text-slate-400">em {n.operacao.nome}</p>
                    )}
                  </div>
                  {!n.lido && (
                    <div className="mt-1 shrink-0">
                      <div className="h-2 w-2 rounded-full bg-blue-500" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Avatar / Profile Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="rounded-full focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
          >
            <AvatarCircle nome={user.nome} avatarUrl={displayAvatarUrl} size="sm" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-0.5">
              <p className="text-sm font-medium">{user.nome}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => setProfileOpen(true)}
          >
            <User className="mr-2 h-4 w-4" />
            Meu Perfil
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => { setSenhaOpen(true); setSenhaAtual(''); setSenhaNova(''); setSenhaConfirma(''); setSenhaErro('') }}
          >
            <KeyRound className="mr-2 h-4 w-4" />
            Alterar Senha
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer text-red-600 focus:text-red-600"
            onClick={signOut}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Profile Dialog */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Meu Perfil</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col items-center gap-4 py-4">
            <div className="relative">
              <AvatarCircle nome={user.nome} avatarUrl={displayAvatarUrl} size="lg" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-md border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>

            <div className="w-full space-y-3 text-center">
              <div>
                <p className="text-lg font-semibold text-slate-800">{user.nome}</p>
                <p className="text-sm text-slate-500">{user.email}</p>
              </div>
              <div className="flex justify-center">
                <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                  {ROLE_LABELS[user.role] || user.role}
                </span>
              </div>
              {user.business_units.length > 0 && (
                <div className="text-xs text-slate-400">
                  {user.business_units.map(bu => bu.nome).join(', ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setProfileOpen(false)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Alterar Senha Dialog */}
      <Dialog open={senhaOpen} onOpenChange={setSenhaOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Alterar Senha</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Senha atual</Label>
              <Input type="password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} placeholder="Digite sua senha atual" />
            </div>
            <div className="space-y-1.5">
              <Label>Nova senha</Label>
              <Input type="password" value={senhaNova} onChange={(e) => setSenhaNova(e.target.value)} placeholder="Minimo 6 caracteres" />
            </div>
            <div className="space-y-1.5">
              <Label>Confirmar nova senha</Label>
              <Input type="password" value={senhaConfirma} onChange={(e) => setSenhaConfirma(e.target.value)} placeholder="Repita a nova senha" />
            </div>

            {senhaErro && <p className="text-sm text-red-600">{senhaErro}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setSenhaOpen(false)}>Cancelar</Button>
              <Button
                size="sm"
                disabled={senhaLoading}
                onClick={async () => {
                  setSenhaErro('')
                  if (!senhaAtual) { setSenhaErro('Informe a senha atual.'); return }
                  if (senhaNova.length < 6) { setSenhaErro('Nova senha deve ter no minimo 6 caracteres.'); return }
                  if (senhaNova !== senhaConfirma) { setSenhaErro('As senhas nao conferem.'); return }

                  setSenhaLoading(true)
                  try {
                    // Verificar senha atual fazendo login
                    const { error: signInErr } = await supabase.auth.signInWithPassword({
                      email: user.email,
                      password: senhaAtual,
                    })
                    if (signInErr) { setSenhaErro('Senha atual incorreta.'); return }

                    // Atualizar senha
                    const { error: updateErr } = await supabase.auth.updateUser({ password: senhaNova })
                    if (updateErr) { setSenhaErro(updateErr.message); return }

                    alert('Senha alterada com sucesso!')
                    setSenhaOpen(false)
                  } catch (err: any) {
                    setSenhaErro(err?.message || 'Erro ao alterar senha.')
                  } finally {
                    setSenhaLoading(false)
                  }
                }}
              >
                {senhaLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                Alterar Senha
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
