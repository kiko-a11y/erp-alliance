import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useComentarios, useCreateComentario, useDeleteComentario, useComentariosRealtime, uploadChatFile, getChatFileUrl } from './useComentarios'
import { useTeamMembers } from './useOperacoes'
import { criarNotificacoesMencao } from '@/hooks/useNotificacoes'
import type { OperacaoComentario } from '@/types'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { MessageCircle, Paperclip, Send, Trash2, FileText, X, Download, Loader2 } from 'lucide-react'

// ---------- Avatar Helper ----------

function UserAvatar({ nome, avatarUrl, size = 'sm' }: { nome: string; avatarUrl?: string | null; size?: 'sm' | 'md' }) {
  const initials = nome
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const dim = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm'

  const colors = [
    'bg-blue-100 text-blue-700',
    'bg-green-100 text-green-700',
    'bg-purple-100 text-purple-700',
    'bg-amber-100 text-amber-700',
    'bg-rose-100 text-rose-700',
    'bg-cyan-100 text-cyan-700',
    'bg-indigo-100 text-indigo-700',
    'bg-emerald-100 text-emerald-700',
  ]
  const colorIdx = nome.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % colors.length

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
    <div className={`${dim} ${colors[colorIdx]} shrink-0 flex items-center justify-center rounded-full font-semibold`}>
      {initials}
    </div>
  )
}

// ---------- Render Mensagem com @Mencoes ----------

function renderMensagemComMencoes(texto: string) {
  // Detecta @NomeSobrenome ou @Nome no texto
  const parts = texto.split(/(@\S+(?:\s\S+)?)/g)
  return parts.map((part, i) => {
    if (part.startsWith('@')) {
      return (
        <span key={i} className="font-semibold text-blue-600">
          {part}
        </span>
      )
    }
    return part
  })
}

// ---------- Chat Message ----------

function ChatMessage({
  comentario,
  isOwn,
  canDelete,
  onDelete,
}: {
  comentario: OperacaoComentario
  isOwn: boolean
  canDelete: boolean
  onDelete: () => void
}) {
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [loadingUrl, setLoadingUrl] = useState(false)

  useEffect(() => {
    if (comentario.arquivo_url && !fileUrl) {
      setLoadingUrl(true)
      getChatFileUrl(comentario.arquivo_url)
        .then(url => setFileUrl(url))
        .catch(() => setFileUrl(null))
        .finally(() => setLoadingUrl(false))
    }
  }, [comentario.arquivo_url, fileUrl])

  const autorNome = comentario.autor?.nome || 'Usuario'
  const time = new Date(comentario.created_at).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className={`group flex gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
      <UserAvatar nome={autorNome} avatarUrl={comentario.autor?.avatar_url} />
      <div className={`max-w-[75%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className="flex items-center gap-2 mb-0.5">
          {!isOwn && <span className="text-xs font-medium text-slate-700">{autorNome}</span>}
          <span className="text-[10px] text-slate-400">{time}</span>
          {canDelete && (
            <button
              onClick={onDelete}
              className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-500"
              title="Excluir mensagem"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className={`rounded-lg px-3 py-2 ${isOwn ? 'bg-blue-50 text-slate-800' : 'bg-slate-100 text-slate-800'}`}>
          {/* Arquivo */}
          {comentario.arquivo_url && (
            <div className="mb-1">
              {loadingUrl ? (
                <div className="flex items-center gap-1 text-xs text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Carregando...
                </div>
              ) : comentario.arquivo_tipo === 'image' && fileUrl ? (
                <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                  <img
                    src={fileUrl}
                    alt={comentario.arquivo_nome || 'Imagem'}
                    className="max-w-[280px] max-h-[200px] rounded object-cover cursor-pointer hover:opacity-90"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                  />
                </a>
              ) : fileUrl ? (
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate max-w-[200px]">{comentario.arquivo_nome || 'Arquivo'}</span>
                  <Download className="h-3 w-3 shrink-0" />
                </a>
              ) : null}
            </div>
          )}
          {/* Mensagem */}
          {comentario.mensagem && (
            <p className="text-sm whitespace-pre-wrap break-words">
              {renderMensagemComMencoes(comentario.mensagem)}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------- Mention Dropdown ----------

interface MentionState {
  active: boolean
  query: string
  startPos: number
}

function MentionDropdown({
  members,
  query,
  onSelect,
  position,
}: {
  members: { id: string; nome: string }[]
  query: string
  onSelect: (member: { id: string; nome: string }) => void
  position: { top: number; left: number }
}) {
  const filtered = useMemo(() => {
    if (!query) return members.slice(0, 8)
    const q = query.toLowerCase()
    return members.filter(m => m.nome.toLowerCase().includes(q)).slice(0, 8)
  }, [members, query])

  const [selectedIdx, setSelectedIdx] = useState(0)

  useEffect(() => {
    setSelectedIdx(0)
  }, [query])

  if (filtered.length === 0) return null

  return (
    <div
      className="absolute z-50 w-56 rounded-md border bg-white shadow-lg py-1"
      style={{ bottom: position.top, left: position.left }}
    >
      {filtered.map((m, i) => (
        <button
          key={m.id}
          type="button"
          className={`flex w-full items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-slate-100 ${i === selectedIdx ? 'bg-slate-100' : ''}`}
          onMouseDown={(e) => {
            e.preventDefault()
            onSelect(m)
          }}
          onMouseEnter={() => setSelectedIdx(i)}
        >
          <UserAvatar nome={m.nome} size="sm" />
          <span className="truncate">{m.nome}</span>
        </button>
      ))}
    </div>
  )
}

// ---------- Main Component ----------

interface ChatOperacaoProps {
  operacaoId: string
}

export default function ChatOperacao({ operacaoId }: ChatOperacaoProps) {
  const { user } = useAuth()
  const { data: comentarios, isLoading } = useComentarios(operacaoId)
  const { data: teamMembers = [] } = useTeamMembers()
  const createMutation = useCreateComentario()
  const deleteMutation = useDeleteComentario()
  useComentariosRealtime(operacaoId)

  const [mensagem, setMensagem] = useState('')
  const [stagedFile, setStagedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [mencionados, setMencionados] = useState<{ id: string; nome: string }[]>([])
  const [mention, setMention] = useState<MentionState>({ active: false, query: '', startPos: 0 })

  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const prevCountRef = useRef(0)

  // Auto-scroll quando novas mensagens chegam
  useEffect(() => {
    const count = comentarios?.length || 0
    if (count > prevCountRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
    prevCountRef.current = count
  }, [comentarios?.length])

  // Scroll inicial
  useEffect(() => {
    if (!isLoading && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [isLoading])

  // Detectar @ no texto
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    const cursorPos = e.target.selectionStart || 0
    setMensagem(value)

    // Procurar @ antes do cursor
    const textBefore = value.slice(0, cursorPos)
    const lastAtIdx = textBefore.lastIndexOf('@')

    if (lastAtIdx >= 0) {
      const charBeforeAt = lastAtIdx > 0 ? textBefore[lastAtIdx - 1] : ' '
      const textAfterAt = textBefore.slice(lastAtIdx + 1)
      // @ deve estar no inicio ou apos espaco, e nao ter espaco duplo depois
      if ((charBeforeAt === ' ' || charBeforeAt === '\n' || lastAtIdx === 0) && !/\s{2}/.test(textAfterAt)) {
        setMention({ active: true, query: textAfterAt, startPos: lastAtIdx })
        return
      }
    }

    setMention({ active: false, query: '', startPos: 0 })
  }, [])

  // Selecionar membro do dropdown
  const handleMentionSelect = useCallback((member: { id: string; nome: string }) => {
    const firstName = member.nome.split(' ')[0]
    const before = mensagem.slice(0, mention.startPos)
    const after = mensagem.slice((textareaRef.current?.selectionStart || mention.startPos + mention.query.length + 1))
    const newText = `${before}@${firstName} ${after}`

    setMensagem(newText)
    setMention({ active: false, query: '', startPos: 0 })

    // Adicionar aos mencionados (sem duplicar)
    setMencionados(prev => {
      if (prev.some(m => m.id === member.id)) return prev
      return [...prev, { id: member.id, nome: member.nome }]
    })

    // Foco de volta no textarea
    setTimeout(() => {
      if (textareaRef.current) {
        const pos = mention.startPos + firstName.length + 2 // @nome + espaco
        textareaRef.current.focus()
        textareaRef.current.setSelectionRange(pos, pos)
      }
    }, 0)
  }, [mensagem, mention])

  // Keyboard navigation no dropdown
  function handleKeyDown(e: React.KeyboardEvent) {
    if (mention.active) {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMention({ active: false, query: '', startPos: 0 })
        return
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!mention.active) {
        handleSend()
      }
    }
  }

  async function handleSend() {
    if (!user || (!mensagem.trim() && !stagedFile)) return
    if (uploading || createMutation.isPending) return

    try {
      let arquivo_url: string | undefined
      let arquivo_nome: string | undefined
      let arquivo_tipo: 'image' | 'pdf' | undefined

      if (stagedFile) {
        setUploading(true)
        const result = await uploadChatFile(operacaoId, stagedFile)
        arquivo_url = result.path
        arquivo_nome = stagedFile.name
        arquivo_tipo = result.tipo
      }

      const mencionadoIds = mencionados
        .filter(m => m.id !== user.id) // nao notificar a si mesmo
        .map(m => m.id)

      const result = await createMutation.mutateAsync({
        operacao_id: operacaoId,
        autor_id: user.id,
        mensagem: mensagem.trim() || null,
        arquivo_url: arquivo_url || null,
        arquivo_nome: arquivo_nome || null,
        arquivo_tipo: arquivo_tipo || null,
        mencionados: mencionadoIds.length > 0 ? mencionadoIds : null,
      })

      // Criar notificacoes para mencionados
      if (mencionadoIds.length > 0 && result?.id) {
        criarNotificacoesMencao({
          comentarioId: result.id,
          operacaoId,
          autorNome: user.nome,
          mencionados: mencionadoIds,
          mensagemTrecho: mensagem.trim(),
        }).catch(err => console.error('Erro ao criar notificacoes:', err))
      }

      setMensagem('')
      setStagedFile(null)
      setMencionados([])
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err)
      alert('Erro ao enviar mensagem. Tente novamente.')
    } finally {
      setUploading(false)
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
    if (!allowed.includes(file.type)) {
      alert('Tipo de arquivo nao suportado. Envie imagens ou PDFs.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('Arquivo muito grande. Maximo 10MB.')
      return
    }

    setStagedFile(file)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleDelete(comentarioId: string) {
    if (!confirm('Excluir esta mensagem?')) return
    deleteMutation.mutate({ id: comentarioId, operacaoId })
  }

  const canDelete = (c: OperacaoComentario) =>
    c.autor_id === user?.id || user?.role === 'gerente' || user?.role === 'diretoria'

  // Filtrar membros excluindo o usuario atual
  const mentionMembers = useMemo(() =>
    teamMembers.filter(m => m.id !== user?.id),
    [teamMembers, user?.id]
  )

  return (
    <div className="rounded-lg border bg-white">
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <MessageCircle className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-700">Chat da Operacao</h3>
        {comentarios && (
          <span className="text-xs text-slate-400">({comentarios.length} mensagens)</span>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="max-h-[420px] min-h-[200px] overflow-y-auto px-4 py-3 space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-8 w-48" />
                </div>
              </div>
            ))}
          </div>
        ) : comentarios?.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <MessageCircle className="h-8 w-8 mb-2" />
            <p className="text-sm">Nenhuma mensagem ainda.</p>
            <p className="text-xs">Comece a conversa!</p>
          </div>
        ) : (
          comentarios?.map(c => (
            <ChatMessage
              key={c.id}
              comentario={c}
              isOwn={c.autor_id === user?.id}
              canDelete={canDelete(c)}
              onDelete={() => handleDelete(c.id)}
            />
          ))
        )}
      </div>

      {/* Staged file preview */}
      {stagedFile && (
        <div className="mx-4 mb-2 flex items-center gap-2 rounded bg-slate-50 px-3 py-2">
          {stagedFile.type.startsWith('image/') ? (
            <img
              src={URL.createObjectURL(stagedFile)}
              alt="Preview"
              className="h-10 w-10 rounded object-cover"
            />
          ) : (
            <FileText className="h-5 w-5 text-red-500" />
          )}
          <span className="flex-1 truncate text-sm text-slate-600">{stagedFile.name}</span>
          <button onClick={() => setStagedFile(null)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mencionados tags */}
      {mencionados.length > 0 && (
        <div className="mx-4 mb-2 flex flex-wrap items-center gap-1">
          <span className="text-[10px] text-slate-400">Mencionados:</span>
          {mencionados.map(m => (
            <span
              key={m.id}
              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700"
            >
              @{m.nome.split(' ')[0]}
              <button
                type="button"
                onClick={() => setMencionados(prev => prev.filter(p => p.id !== m.id))}
                className="text-blue-400 hover:text-blue-600"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input area */}
      <div className="relative flex items-end gap-2 border-t px-4 py-3">
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 px-2"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <Paperclip className="h-4 w-4" />
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf"
          className="hidden"
          onChange={handleFileSelect}
        />

        <div className="relative flex-1">
          {/* Mention dropdown */}
          {mention.active && (
            <MentionDropdown
              members={mentionMembers}
              query={mention.query}
              onSelect={handleMentionSelect}
              position={{ top: 8, left: 0 }}
            />
          )}

          <textarea
            ref={textareaRef}
            value={mensagem}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              // Pequeno delay para permitir click no dropdown
              setTimeout(() => setMention({ active: false, query: '', startPos: 0 }), 200)
            }}
            placeholder="Digite @ para mencionar alguem..."
            className="w-full min-h-[38px] max-h-[120px] resize-none rounded-md border border-slate-200 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-blue-300 focus:outline-none focus:ring-1 focus:ring-blue-300"
            rows={1}
          />
        </div>

        <Button
          size="sm"
          className="shrink-0 px-3"
          onClick={handleSend}
          disabled={(!mensagem.trim() && !stagedFile) || uploading || createMutation.isPending}
        >
          {uploading || createMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  )
}
