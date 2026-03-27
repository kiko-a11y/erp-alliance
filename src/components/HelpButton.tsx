import { useState } from 'react'
import { HelpCircle, Lightbulb, AlertTriangle, CheckCircle2, Info, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { HELP_CONTENT, HELP_GUIDE_URLS, type HelpPageId } from '@/lib/helpContent'

// ---------- Sub-components ----------

function HelpStep({ num, title, desc }: { num: number; title: string; desc: string }) {
  return (
    <div className="flex gap-3 py-2">
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
        {num}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
      </div>
    </div>
  )
}

function HelpTip({ type, text }: { type: 'info' | 'warning' | 'success' | 'danger'; text: string }) {
  const styles = {
    info: { bg: 'bg-blue-50 border-blue-200', icon: <Info className="h-4 w-4 text-blue-500" /> },
    warning: { bg: 'bg-amber-50 border-amber-200', icon: <AlertTriangle className="h-4 w-4 text-amber-500" /> },
    success: { bg: 'bg-emerald-50 border-emerald-200', icon: <CheckCircle2 className="h-4 w-4 text-emerald-500" /> },
    danger: { bg: 'bg-red-50 border-red-200', icon: <AlertTriangle className="h-4 w-4 text-red-500" /> },
  }

  const s = styles[type]

  return (
    <div className={`flex items-start gap-2 rounded-lg border p-3 ${s.bg}`}>
      <div className="mt-0.5 shrink-0">{s.icon}</div>
      <p className="text-xs text-slate-700">{text}</p>
    </div>
  )
}

function StatusFlow({ items }: { items: Array<{ label: string; color: string }> }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 p-3">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-slate-300 text-sm font-bold">&rarr;</span>}
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${item.color}`}>
            {item.label}
          </span>
        </span>
      ))}
    </div>
  )
}

// ---------- Main component ----------

interface HelpButtonProps {
  pageId: HelpPageId
  className?: string
}

export default function HelpButton({ pageId, className }: HelpButtonProps) {
  const [open, setOpen] = useState(false)
  const content = HELP_CONTENT[pageId]

  if (!content) return null

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className={`gap-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 ${className || ''}`}
        onClick={() => setOpen(true)}
      >
        <HelpCircle className="h-4 w-4" />
        <span className="text-xs">Ajuda</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-amber-500" />
              {content.title}
            </DialogTitle>
            <DialogDescription>{content.subtitle}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* Descricao */}
            {content.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{content.description}</p>
            )}

            {/* Fluxo de status */}
            {content.statusFlow && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">Fluxo de Status</p>
                <StatusFlow items={content.statusFlow} />
              </div>
            )}

            {/* Passos */}
            {content.steps && content.steps.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">Passo a Passo</p>
                <div className="divide-y divide-slate-100">
                  {content.steps.map((step, i) => (
                    <HelpStep key={i} num={i + 1} title={step.title} desc={step.desc} />
                  ))}
                </div>
              </div>
            )}

            {/* Campos */}
            {content.fields && content.fields.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">Campos / Secoes</p>
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="text-left p-2 font-semibold text-slate-600">Campo</th>
                        <th className="text-left p-2 font-semibold text-slate-600">Descricao</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {content.fields.map((f, i) => (
                        <tr key={i}>
                          <td className="p-2 font-medium text-slate-700 whitespace-nowrap">{f.name}</td>
                          <td className="p-2 text-slate-500">{f.desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Dicas */}
            {content.tips && content.tips.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 mb-1">Dicas</p>
                {content.tips.map((tip, i) => (
                  <HelpTip key={i} type={tip.type} text={tip.text} />
                ))}
              </div>
            )}

            {/* Acesso */}
            {content.access && (
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 border p-3">
                <Info className="h-4 w-4 text-slate-400 shrink-0" />
                <p className="text-xs text-slate-500">
                  <strong className="text-slate-700">Acesso:</strong> {content.access}
                </p>
              </div>
            )}

            {/* Link para guia completo */}
            {HELP_GUIDE_URLS[pageId] && (
              <div className="border-t pt-4 mt-2">
                <a
                  href={HELP_GUIDE_URLS[pageId]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                  Ver guia completo
                </a>
                <p className="text-[11px] text-slate-400 text-center mt-1.5">
                  Abre o manual detalhado com passo a passo completo
                </p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
