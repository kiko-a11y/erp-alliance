import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useNotificacoes, useMarcarLida, useMarcarTodasLidas } from '@/hooks/useNotificacoes'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Bell, MessageCircle, CheckCheck } from 'lucide-react'

function tempoRelativo(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diff = Math.floor((now - then) / 1000)

  if (diff < 60) return 'agora'
  if (diff < 3600) return `ha ${Math.floor(diff / 60)}min`
  if (diff < 86400) return `ha ${Math.floor(diff / 3600)}h`
  if (diff < 604800) return `ha ${Math.floor(diff / 86400)}d`
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

export default function NotificacoesSection() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: notificacoes, isLoading, isError } = useNotificacoes(user?.id)
  const marcarLida = useMarcarLida()
  const marcarTodas = useMarcarTodasLidas()

  const naoLidas = notificacoes?.filter(n => !n.lido).length || 0
  const recent = notificacoes?.slice(0, 20) || []

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            Notificacoes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    )
  }

  // Se houver erro (ex: tabela nao existe), mostra estado vazio graciosamente
  if (isError) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            Notificacoes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center py-6 text-slate-400">
            <Bell className="h-8 w-8 mb-2" />
            <p className="text-sm">Notificacoes indisponiveis no momento.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4" />
            Notificacoes
            {naoLidas > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                {naoLidas}
              </span>
            )}
          </CardTitle>
          {naoLidas > 0 && user && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-blue-600 hover:text-blue-800"
              onClick={() => marcarTodas.mutate(user.id)}
            >
              <CheckCheck className="mr-1 h-3 w-3" />
              Marcar todas
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-slate-400">
            <Bell className="h-8 w-8 mb-2" />
            <p className="text-sm">Nenhuma notificacao.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {recent.map(n => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  marcarLida.mutate(n.id)
                  if (n.operacao_id) navigate(`/operacoes/${n.operacao_id}`)
                }}
                className={`flex w-full items-start gap-3 rounded-lg p-3 text-left transition-colors hover:bg-slate-50 ${!n.lido ? 'bg-blue-50/60' : ''}`}
              >
                <div className="mt-0.5 shrink-0">
                  <MessageCircle className={`h-4 w-4 ${!n.lido ? 'text-blue-500' : 'text-slate-400'}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-sm ${!n.lido ? 'font-medium text-slate-800' : 'text-slate-600'}`}>
                      {n.titulo}
                    </p>
                    <span className="shrink-0 text-[10px] text-slate-400">{tempoRelativo(n.created_at)}</span>
                  </div>
                  {n.descricao && (
                    <p className="mt-0.5 truncate text-xs text-slate-500">{n.descricao}</p>
                  )}
                  {n.operacao?.nome && (
                    <p className="mt-0.5 text-[10px] text-slate-400">em {n.operacao.nome}</p>
                  )}
                </div>
                {!n.lido && (
                  <div className="mt-1.5 shrink-0">
                    <div className="h-2 w-2 rounded-full bg-blue-500" />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
