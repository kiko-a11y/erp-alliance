import { useState, useRef, useEffect, useCallback } from 'react'
import { MessageCircle, X, Send, Loader2, Bot, User, Minimize2, Bug, Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useLocation } from 'react-router-dom'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

type FeedbackMode = null | 'bug' | 'melhoria'

export default function AiChat() {
  const { user } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [feedbackMode, setFeedbackMode] = useState<FeedbackMode>(null)
  const [feedbackSent, setFeedbackSent] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus()
    }
  }, [open])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || loading) return

    // Se está em modo feedback, salvar como bug/melhoria
    if (feedbackMode) {
      setLoading(true)
      try {
        await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tipo: feedbackMode,
            descricao: text,
            pagina: location.pathname,
            usuario_nome: user?.nome || 'Desconhecido',
            usuario_id: user?.id,
          }),
        })
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: text },
          {
            role: 'assistant',
            content: feedbackMode === 'bug'
              ? `Bug registrado com sucesso! O time de desenvolvimento vai analisar. Obrigado por reportar, ${user?.nome?.split(' ')[0] || 'usuario'}!`
              : `Sugestao de melhoria registrada! Vamos avaliar sua ideia. Obrigado, ${user?.nome?.split(' ')[0] || 'usuario'}!`,
          },
        ])
        setFeedbackSent(true)
      } catch {
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: text },
          { role: 'assistant', content: 'Desculpe, nao consegui salvar. Tente novamente.' },
        ])
      } finally {
        setInput('')
        setLoading(false)
        setFeedbackMode(null)
      }
      return
    }

    // Chat normal com IA
    const userMsg: Message = { role: 'user', content: text }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      })

      if (!res.ok) throw new Error('Erro na resposta')

      const data = await res.json()
      setMessages((prev) => [...prev, { role: 'assistant', content: data.message }])
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Desculpe, ocorreu um erro. Tente novamente.' },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const startFeedback = (tipo: 'bug' | 'melhoria') => {
    setFeedbackMode(tipo)
    setFeedbackSent(false)
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        content: tipo === 'bug'
          ? `Descreva o bug que encontrou. Informe:\n• O que voce fez\n• O que esperava acontecer\n• O que aconteceu de errado\n\n(Pagina atual: ${location.pathname})`
          : `Descreva sua sugestao de melhoria. Quanto mais detalhes, melhor!\n\n(Pagina atual: ${location.pathname})`,
      },
    ])
    inputRef.current?.focus()
  }

  // Botão flutuante
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-slate-800 text-white shadow-lg transition-all hover:bg-slate-700 hover:scale-105 active:scale-95"
        title="Assistente IA"
      >
        <MessageCircle className="h-6 w-6" />
      </button>
    )
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 flex w-[380px] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl" style={{ height: '520px' }}>
      {/* Header */}
      <div className="flex items-center justify-between rounded-t-2xl bg-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-white" />
          <div>
            <p className="text-sm font-semibold text-white">Assistente naSala</p>
            <p className="text-[10px] text-slate-300">Duvidas, bugs e sugestoes</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => { setOpen(false); setMessages([]); setFeedbackMode(null) }}
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            title="Fechar e limpar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-8">
            <div className="rounded-full bg-slate-100 p-4">
              <Bot className="h-8 w-8 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-700">Ola, {user?.nome?.split(' ')[0] || 'usuario'}!</p>
              <p className="text-xs text-slate-400 mt-1">
                Pergunte sobre o sistema, reporte bugs ou sugira melhorias.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 justify-center mt-2">
              {[
                'Como programo um pagamento?',
                'O que e o DRE?',
                'Como aprovar uma conta?',
              ].map((q) => (
                <button
                  key={q}
                  onClick={() => { setInput(q); }}
                  className="rounded-full border px-3 py-1 text-[11px] text-slate-500 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Botões de feedback */}
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => startFeedback('bug')}
                className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
              >
                <Bug className="h-3.5 w-3.5" />
                Relatar Bug
              </button>
              <button
                onClick={() => startFeedback('melhoria')}
                className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-100 transition-colors"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                Sugerir Melhoria
              </button>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              'flex gap-2',
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            )}
          >
            {msg.role === 'assistant' && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100">
                <Bot className="h-4 w-4 text-slate-500" />
              </div>
            )}
            <div
              className={cn(
                'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                msg.role === 'user'
                  ? 'bg-slate-800 text-white rounded-br-sm'
                  : 'bg-slate-100 text-slate-800 rounded-bl-sm'
              )}
              style={{ whiteSpace: 'pre-wrap' }}
            >
              {msg.content}
            </div>
            {msg.role === 'user' && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800">
                <User className="h-4 w-4 text-white" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100">
              <Bot className="h-4 w-4 text-slate-500" />
            </div>
            <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3">
              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Feedback buttons (quando já tem mensagens) */}
      {messages.length > 0 && !feedbackMode && !feedbackSent && (
        <div className="flex gap-2 px-4 pb-2">
          <button
            onClick={() => startFeedback('bug')}
            className="flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-[10px] text-red-600 hover:bg-red-50"
          >
            <Bug className="h-3 w-3" /> Bug
          </button>
          <button
            onClick={() => startFeedback('melhoria')}
            className="flex items-center gap-1 rounded-md border border-amber-200 px-2 py-1 text-[10px] text-amber-600 hover:bg-amber-50"
          >
            <Lightbulb className="h-3 w-3" /> Melhoria
          </button>
        </div>
      )}

      {/* Feedback mode indicator */}
      {feedbackMode && (
        <div className={cn(
          'mx-4 mb-2 flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-medium',
          feedbackMode === 'bug' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
        )}>
          <span>{feedbackMode === 'bug' ? '🐛 Relatando bug' : '💡 Sugerindo melhoria'}</span>
          <button onClick={() => setFeedbackMode(null)} className="text-xs underline">Cancelar</button>
        </div>
      )}

      {/* Input */}
      <div className="border-t px-3 py-3">
        <div className="flex items-center gap-2 rounded-xl border bg-slate-50 px-3 py-1.5">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={feedbackMode === 'bug' ? 'Descreva o bug...' : feedbackMode === 'melhoria' ? 'Descreva sua sugestao...' : 'Digite sua duvida...'}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
            disabled={loading}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-white transition-colors hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="text-center text-[10px] text-slate-300 mt-1.5">
          Powered by Claude AI
        </p>
      </div>
    </div>
  )
}
