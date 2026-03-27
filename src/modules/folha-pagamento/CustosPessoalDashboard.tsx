import { useState, useEffect, useMemo } from 'react'
import { Loader2, Users, DollarSign, TrendingUp, PiggyBank } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatBRL } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'
import HelpButton from '@/components/HelpButton'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Database type is placeholder
const db = supabase as any

interface FuncComCusto {
  id: string
  nome: string
  cargo: string
  bu_nome: string
  bu_id: string
  salario_bruto: number
  totalBeneficios: number
  totalEncargos: number
  totalProvisoes: number
  custoTotal: number
}

function calcFuncCusto(func: any): FuncComCusto {
  const salario = func.salario_bruto || 0
  const isSimples = func.regime_tributario === 'simples' || func.regime_tributario === 'mei'
  const isPJ = func.tipo_contrato === 'pj'

  // Beneficios
  const vt = func.vale_transporte || 0
  const vr = func.vale_refeicao || 0
  const va = func.vale_alimentacao || 0
  const planoSaude = func.plano_saude || 0
  const odonto = func.plano_odontologico || 0
  const seguroVida = func.seguro_vida || 0
  const homeOffice = func.auxilio_home_office || 0
  const gympass = func.gympass || 0
  const outros = func.outros_beneficios || 0
  const totalBeneficios = vt + vr + va + planoSaude + odonto + seguroVida + homeOffice + gympass + outros

  // Encargos
  const fgts = isPJ ? 0 : Math.round(salario * 0.08)
  const inssPatronal = (isPJ || isSimples) ? 0 : Math.round(salario * 0.20)
  const ratPerc = func.rat_percentual ?? 2.0
  const rat = (isPJ || isSimples) ? 0 : Math.round(salario * ratPerc / 100)
  const totalEncargos = fgts + inssPatronal + rat

  // Provisoes (PJ nao tem 13o nem ferias)
  const provisao13 = (!isPJ && func.tem_decimo_terceiro) ? Math.round(salario / 12) : 0
  const provisaoFerias = isPJ ? 0 : Math.round((salario + Math.round(salario / 3)) / 12)
  const fgts13 = isPJ ? 0 : Math.round(provisao13 * 0.08)
  const fgtsFerias = isPJ ? 0 : Math.round(provisaoFerias * 0.08)
  const totalProvisoes = provisao13 + provisaoFerias + fgts13 + fgtsFerias

  const custoTotal = salario + totalBeneficios + totalEncargos + totalProvisoes

  return {
    id: func.id,
    nome: func.nome || '',
    cargo: func.cargo || '-',
    bu_nome: func.business_units?.nome || '-',
    bu_id: func.bu_id,
    salario_bruto: salario,
    totalBeneficios,
    totalEncargos,
    totalProvisoes,
    custoTotal,
  }
}

export default function CustosPessoalDashboard() {
  const [funcionarios, setFuncionarios] = useState<FuncComCusto[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { data, error } = await db
        .from('funcionarios')
        .select('*, business_units(nome)')
        .eq('ativo', true)
        .order('nome')

      if (!error && data) {
        setFuncionarios(data.map(calcFuncCusto))
      }
      setLoading(false)
    }
    load()
  }, [])

  const totalAtivos = funcionarios.length
  const custoMensal = funcionarios.reduce((s, f) => s + f.custoTotal, 0)
  const custoMedio = totalAtivos > 0 ? Math.round(custoMensal / totalAtivos) : 0
  const totalProvisoes = funcionarios.reduce((s, f) => s + f.totalProvisoes, 0)

  // Custo por BU
  const custoPorBu = useMemo(() => {
    const map = new Map<string, { nome: string; custo: number; count: number }>()
    for (const f of funcionarios) {
      const existing = map.get(f.bu_id) || { nome: f.bu_nome, custo: 0, count: 0 }
      existing.custo += f.custoTotal
      existing.count += 1
      map.set(f.bu_id, existing)
    }
    return Array.from(map.values()).sort((a, b) => b.custo - a.custo)
  }, [funcionarios])

  // Projecao anual
  const projecaoAnual = useMemo(() => {
    const salarioAnual = funcionarios.reduce((s, f) => s + f.salario_bruto * 12, 0)
    const beneficiosAnual = funcionarios.reduce((s, f) => s + f.totalBeneficios * 12, 0)
    const encargosAnual = funcionarios.reduce((s, f) => s + f.totalEncargos * 12, 0)
    const decimo = funcionarios.reduce((s, f) => s + f.salario_bruto, 0) // 1 salario extra
    const feriasAnual = funcionarios.reduce((s, f) => s + f.salario_bruto + Math.round(f.salario_bruto / 3), 0)
    return salarioAnual + beneficiosAnual + encargosAnual + decimo + feriasAnual
  }, [funcionarios])

  // Sort by custoTotal desc
  const sorted = useMemo(() => [...funcionarios].sort((a, b) => b.custoTotal - a.custoTotal), [funcionarios])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Custos de Pessoal</h1>
          <p className="text-sm text-slate-500">Visao consolidada dos custos com funcionarios ativos</p>
        </div>
        <HelpButton pageId="custos-pessoal" />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Funcionarios Ativos</p>
                <p className="text-2xl font-bold text-slate-800">{totalAtivos}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Custo Total Mensal</p>
                <p className="text-2xl font-bold text-slate-800">{formatBRL(custoMensal)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
                <TrendingUp className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Custo Medio / Func.</p>
                <p className="text-2xl font-bold text-slate-800">{formatBRL(custoMedio)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100">
                <PiggyBank className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Provisoes Mensais</p>
                <p className="text-2xl font-bold text-slate-800">{formatBRL(totalProvisoes)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Projecao Anual Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Projecao Anual</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold text-slate-800">{formatBRL(projecaoAnual)}</p>
          <p className="text-sm text-slate-500 mt-1">
            Inclui salarios x 12 + beneficios x 12 + encargos x 12 + 13o + ferias + 1/3
          </p>
        </CardContent>
      </Card>

      {/* Custo por BU */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {custoPorBu.map((bu) => (
          <Card key={bu.nome}>
            <CardContent className="pt-6">
              <p className="text-sm font-medium text-slate-600">{bu.nome}</p>
              <p className="text-xl font-bold text-slate-800 mt-1">{formatBRL(bu.custo)}</p>
              <p className="text-xs text-slate-500">{bu.count} funcionario{bu.count !== 1 ? 's' : ''}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Custo por Funcionario</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead className="text-right">Salario Bruto</TableHead>
                  <TableHead className="text-right">Beneficios</TableHead>
                  <TableHead className="text-right">Encargos</TableHead>
                  <TableHead className="text-right">Provisoes</TableHead>
                  <TableHead className="text-right">Custo Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-medium">{f.nome}</TableCell>
                    <TableCell className="text-sm text-slate-600">{f.cargo}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatBRL(f.salario_bruto)}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatBRL(f.totalBeneficios)}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatBRL(f.totalEncargos)}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatBRL(f.totalProvisoes)}</TableCell>
                    <TableCell className="text-right font-mono text-sm font-bold">{formatBRL(f.custoTotal)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
