import { TrendingUp, AlertTriangle, AlertCircle, Sparkles, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { InsightIA } from '../useInsightsIA'

const TIPO_CONFIG = {
  positivo: {
    icon: TrendingUp,
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    iconColor: 'text-emerald-600',
    titleColor: 'text-emerald-800',
  },
  atencao: {
    icon: AlertTriangle,
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    iconColor: 'text-amber-600',
    titleColor: 'text-amber-800',
  },
  alerta: {
    icon: AlertCircle,
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    iconColor: 'text-red-600',
    titleColor: 'text-red-800',
  },
}

interface InsightsIAProps {
  insights: InsightIA[] | undefined
  isLoading: boolean
  isError: boolean
  onRefresh: () => void
  isRefreshing: boolean
}

export default function InsightsIA({ insights, isLoading, isError, onRefresh, isRefreshing }: InsightsIAProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            <CardTitle className="text-lg">Insights IA</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex gap-3 rounded-lg border p-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (isError || !insights?.length) {
    return null
  }

  return (
    <Card className="border-violet-100 bg-gradient-to-r from-violet-50/50 to-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            <CardTitle className="text-lg">Insights IA</CardTitle>
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-600">
              {insights.length} insight{insights.length !== 1 ? 's' : ''}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="text-slate-400 hover:text-slate-600"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {insights.map((insight, idx) => {
            const cfg = TIPO_CONFIG[insight.tipo] || TIPO_CONFIG.atencao
            const Icon = cfg.icon

            return (
              <div
                key={idx}
                className={`flex gap-3 rounded-lg border p-3 ${cfg.bgColor} ${cfg.borderColor}`}
              >
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white ${cfg.iconColor}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${cfg.titleColor}`}>
                    {insight.titulo}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    {insight.descricao}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
