import { ArrowDownCircle, ArrowUpCircle, Scale, AlertTriangle } from 'lucide-react'
import { formatBRL } from '@/lib/formatters'
import type { FluxoResumo } from '../useFluxoCaixa'

interface Props {
  resumo: FluxoResumo
}

export default function ResumoCards({ resumo }: Props) {
  const {
    totalEntradasPrevistas,
    totalEntradasRealizadas,
    totalSaidasPrevistas,
    totalSaidasRealizadas,
    saldoLiquido,
    inadimplente,
  } = resumo

  const cards = [
    {
      label: 'Entradas Previstas',
      valor: totalEntradasPrevistas,
      icon: ArrowUpCircle,
      bg: 'bg-green-50',
      iconColor: 'text-green-500',
      valorColor: 'text-green-700',
    },
    {
      label: 'Entradas Realizadas',
      valor: totalEntradasRealizadas,
      icon: ArrowUpCircle,
      bg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      valorColor: 'text-emerald-700',
    },
    {
      label: 'Saidas Previstas',
      valor: totalSaidasPrevistas,
      icon: ArrowDownCircle,
      bg: 'bg-red-50',
      iconColor: 'text-red-400',
      valorColor: 'text-red-600',
    },
    {
      label: 'Saidas Realizadas',
      valor: totalSaidasRealizadas,
      icon: ArrowDownCircle,
      bg: 'bg-rose-50',
      iconColor: 'text-rose-600',
      valorColor: 'text-rose-700',
    },
    {
      label: 'Saldo Liquido',
      valor: saldoLiquido,
      icon: Scale,
      bg: saldoLiquido >= 0 ? 'bg-blue-50' : 'bg-amber-50',
      iconColor: saldoLiquido >= 0 ? 'text-blue-500' : 'text-amber-500',
      valorColor: saldoLiquido >= 0 ? 'text-blue-700' : 'text-red-700',
    },
    {
      label: 'Inadimplencia',
      valor: inadimplente,
      icon: AlertTriangle,
      bg: inadimplente > 0 ? 'bg-amber-50' : 'bg-slate-50',
      iconColor: inadimplente > 0 ? 'text-amber-500' : 'text-slate-400',
      valorColor: inadimplente > 0 ? 'text-amber-700' : 'text-slate-500',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {cards.map((card) => (
        <div key={card.label} className={`rounded-lg border p-3 ${card.bg}`}>
          <div className="flex items-center gap-1.5">
            <card.icon className={`h-4 w-4 ${card.iconColor}`} />
            <span className="text-xs font-medium text-slate-600">{card.label}</span>
          </div>
          <div className={`mt-1 text-lg font-bold ${card.valorColor}`}>
            {formatBRL(Math.abs(card.valor))}
          </div>
        </div>
      ))}
    </div>
  )
}
