import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth, type AuthUser } from '@/contexts/AuthContext'
import { useConvidadoProjetos } from '@/hooks/useConvidadoProjetos'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  Building2,
  FolderKanban,
  CreditCard,
  Wallet,
  TrendingUp,
  FileOutput,
  GitCompare,
  FileSpreadsheet,
  BarChart3,
  PieChart,
  Receipt,
  Settings,
  LogOut,
  Menu,
  X,
  Landmark,
  User,
  Scale,
  ClipboardList,
  History,
  Award,
  Kanban,
  RefreshCw,
  UserCheck,
  FileText,
  Ticket,
  UsersRound,
  ClipboardCheck,
  Warehouse,
  PackageSearch,
  BarChart,
  CalendarCheck,
  CalendarDays,
  ScanBarcode,
  CircleDollarSign,
  HandCoins,
  FileSignature,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCountInadimplentes } from '@/modules/dashboard-recebiveis/useDashboardRecebiveis'
import { useCountCreditosPendentes } from '@/modules/creditos-fornecedor/useCreditosFornecedor'

// ---------- Types ----------

type UserRole = AuthUser['role']

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** Roles mínimas que podem ver este item */
  roles: UserRole[]
}

interface NavSection {
  title: string
  items: NavItem[]
}

// ---------- Permissões por role ----------

const ALL_ROLES: UserRole[] = ['operacional', 'financeiro', 'gerente', 'diretoria']
const FINANCEIRO_UP: UserRole[] = ['financeiro', 'gerente', 'diretoria']
const GERENTE_UP: UserRole[] = ['gerente', 'diretoria']
const DIRETORIA_ONLY: UserRole[] = ['diretoria']

// ---------- Navegação ----------

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Principal',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: DIRETORIA_ONLY },
      { label: 'Meu Painel', href: '/meu-painel', icon: User, roles: ALL_ROLES },
      { label: 'Fluxos', href: '/operacoes', icon: Kanban, roles: ALL_ROLES },
      { label: 'Programar Pagamento', href: '/contas-a-pagar/nova', icon: CalendarCheck, roles: ALL_ROLES },
      { label: 'Calendario', href: '/calendario-projetos', icon: CalendarDays, roles: ALL_ROLES },
      { label: 'Formularios', href: '/formularios', icon: ClipboardCheck, roles: ALL_ROLES },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { label: 'Fornecedores', href: '/fornecedores', icon: Users, roles: ALL_ROLES },
      { label: 'Clientes', href: '/clientes', icon: Building2, roles: ALL_ROLES },
      { label: 'Projetos', href: '/projetos', icon: FolderKanban, roles: ALL_ROLES },
      { label: 'Lei de Incentivo', href: '/lei-incentivo', icon: Scale, roles: ALL_ROLES },
      { label: 'Solicitacoes NF', href: '/solicitacoes-nf', icon: ClipboardList, roles: ALL_ROLES },
      { label: 'Contratos', href: '/contratos', icon: FileSignature, roles: ALL_ROLES },
    ],
  },
  {
    title: 'Eventos (BETA)',
    items: [
      { label: 'Sympla', href: '/sympla', icon: Ticket, roles: GERENTE_UP },
      { label: 'CRM Publico', href: '/crm-eventos', icon: UsersRound, roles: FINANCEIRO_UP },
    ],
  },
  {
    title: 'Financeiro',
    items: [
      { label: 'Contas a Pagar', href: '/contas-a-pagar', icon: CreditCard, roles: FINANCEIRO_UP },
      { label: 'Gestao de Pagamentos', href: '/painel-financeiro', icon: CircleDollarSign, roles: FINANCEIRO_UP },
      { label: 'Contas a Receber', href: '/contas-a-receber', icon: Wallet, roles: FINANCEIRO_UP },
      { label: 'Notas Emitidas', href: '/notas-emitidas', icon: FileOutput, roles: FINANCEIRO_UP },
      { label: 'Gestao de Recebiveis', href: '/dashboard-recebiveis', icon: TrendingUp, roles: FINANCEIRO_UP },
      { label: 'Fiscal / NF-e', href: '/fiscal', icon: Receipt, roles: FINANCEIRO_UP },
      { label: 'Boletos DDA', href: '/boletos-dda', icon: ScanBarcode, roles: FINANCEIRO_UP },
      { label: 'Creditos Fornecedores', href: '/creditos-fornecedores', icon: HandCoins, roles: FINANCEIRO_UP },
      { label: 'Patrocinios Anuais', href: '/patrocinios-anuais', icon: Award, roles: FINANCEIRO_UP },
      { label: 'Cartoes Corporativos', href: '/cartoes', icon: CreditCard, roles: FINANCEIRO_UP },
      { label: 'Fluxo de Caixa', href: '/fluxo-de-caixa', icon: TrendingUp, roles: FINANCEIRO_UP },
    ],
  },
  {
    title: 'Processamento',
    items: [
      { label: 'Remessas CNAB', href: '/remessas', icon: FileOutput, roles: FINANCEIRO_UP },
      { label: 'Conciliacao', href: '/conciliacao', icon: GitCompare, roles: FINANCEIRO_UP },
    ],
  },
  {
    title: 'Administrativo',
    items: [
      { label: 'Desp. Administrativas', href: '/despesas-recorrentes', icon: RefreshCw, roles: FINANCEIRO_UP },
      { label: 'Funcionarios', href: '/funcionarios', icon: UserCheck, roles: DIRETORIA_ONLY },
      { label: 'Folha de Pagamento', href: '/folha-pagamento', icon: FileText, roles: DIRETORIA_ONLY },
      { label: 'Custos de Pessoal', href: '/custos-pessoal', icon: PieChart, roles: DIRETORIA_ONLY },
    ],
  },
  {
    title: 'Relatorios',
    items: [
      { label: 'DRE', href: '/dre', icon: FileSpreadsheet, roles: GERENTE_UP },
      { label: 'Dashboards', href: '/dashboards', icon: BarChart3, roles: GERENTE_UP },
      { label: 'BI Pagamentos', href: '/bi-pagamentos', icon: PieChart, roles: GERENTE_UP },
      { label: 'Relatorio Competencia', href: '/relatorio-competencia', icon: BarChart3, roles: GERENTE_UP },
    ],
  },
  {
    title: 'Estoque',
    items: [
      { label: 'Produtos', href: '/produtos', icon: PackageSearch, roles: ALL_ROLES },
      { label: 'Estoque Central', href: '/estoque', icon: Warehouse, roles: ALL_ROLES },
      { label: 'Dashboard Estoque', href: '/estoque/dashboard', icon: BarChart, roles: GERENTE_UP },
    ],
  },
  {
    title: 'Gestao',
    items: [
      { label: 'Empresas / CNPJs', href: '/empresas', icon: Building2, roles: GERENTE_UP },
      { label: 'Relacao de Contas', href: '/contas-bancarias', icon: Landmark, roles: FINANCEIRO_UP },
      { label: 'Historico', href: '/atividades', icon: History, roles: GERENTE_UP },
      { label: 'Templates Orcamento', href: '/configuracoes/templates-orcamento', icon: FileSpreadsheet, roles: GERENTE_UP },
      { label: 'Configuracoes', href: '/configuracoes', icon: Settings, roles: DIRETORIA_ONLY },
    ],
  },
]

// ---------- Badge variant por role ----------

const ROLE_BADGE_VARIANT: Record<UserRole, 'default' | 'secondary' | 'warning' | 'destructive'> = {
  operacional: 'default',
  financeiro: 'secondary',
  gerente: 'warning',
  diretoria: 'destructive',
  convidado: 'secondary',
}

const ROLE_LABEL: Record<UserRole, string> = {
  operacional: 'Operacional',
  financeiro: 'Financeiro',
  gerente: 'Gerente',
  diretoria: 'Diretoria',
  convidado: 'Convidado',
}

// ---------- Component ----------

export default function Sidebar() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  // Hook para buscar projetos do convidado (só executa se for convidado)
  const { data: convidadoProjetos } = useConvidadoProjetos(user?.projeto_ids ?? [])

  // Badge de inadimplentes (só busca para roles financeiro+)
  const userRole = user?.role
  const showInadimplenteBadge = !!userRole && ['financeiro', 'gerente', 'diretoria'].includes(userRole)
  const { data: countInadimplentes } = useCountInadimplentes(showInadimplenteBadge)
  const { data: countCreditos } = useCountCreditosPendentes(showInadimplenteBadge)

  if (!user || !userRole) return null

  const isConvidado = userRole === 'convidado'

  /** Filtra itens pela role do usuário e menus ocultos */
  const menusOcultos = user.menus_ocultos ?? []
  const isVisible = (item: NavItem) =>
    item.roles.includes(userRole) && !menusOcultos.includes(item.href)

  /** Checa se a rota está ativa */
  const isActive = (href: string) => location.pathname === href

  // Conteúdo da sidebar (reutilizado em desktop e mobile)
  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-700 text-sm font-bold text-white">
          nS
        </div>
        <span className="text-base font-semibold text-white">naSala ERP</span>
      </div>

      <Separator className="bg-white/10" />

      {/* Navegação */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {isConvidado ? (
          /* Sidebar simplificada para convidado */
          <div className="mb-5">
            <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Meus Projetos
            </p>
            <ul className="space-y-0.5">
              {convidadoProjetos?.map((proj) => {
                const href = `/projetos/${proj.id}`
                const active = location.pathname.startsWith(href)
                return (
                  <li key={proj.id}>
                    <Link
                      to={href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-blue-600/20 text-white'
                          : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                      )}
                    >
                      <FolderKanban className="h-4 w-4 shrink-0" />
                      {proj.nome}
                    </Link>
                  </li>
                )
              })}
              {(!convidadoProjetos || convidadoProjetos.length === 0) && (
                <li className="px-2.5 py-2 text-sm text-slate-500">
                  Nenhum projeto ativo vinculado
                </li>
              )}
            </ul>
          </div>
        ) : (
          /* Sidebar normal para roles internos */
          NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter(isVisible)
            if (visibleItems.length === 0) return null

            return (
              <div key={section.title} className="mb-5">
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.title}
                </p>
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item.href)

                    // Badges dinâmicas
                    const badgeCount =
                      item.href === '/dashboard-recebiveis' ? (countInadimplentes || 0) :
                      item.href === '/creditos-fornecedores' ? (countCreditos || 0) : 0

                    return (
                      <li key={item.href}>
                        <Link
                          to={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                            active
                              ? 'bg-blue-600/20 text-white'
                              : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                          {badgeCount > 0 && (
                            <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                              {badgeCount}
                            </span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })
        )}
      </nav>

      {/* Usuário */}
      <div className="border-t border-white/10 px-3 py-3">
        <div className="mb-2 flex items-center gap-3 px-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-600 text-xs font-semibold text-white">
            {user.nome
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user.nome}
            </p>
            <Badge variant={ROLE_BADGE_VARIANT[userRole]} className="mt-0.5 text-[10px]">
              {ROLE_LABEL[userRole]}
            </Badge>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          onClick={signOut}
        >
          <LogOut className="h-4 w-4" />
          Sair
        </Button>
      </div>
    </div>
  )

  return (
    <>
      {/* Botão mobile */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-3.5 z-50 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Abrir menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Overlay mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar mobile */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 transform bg-slate-800 transition-transform duration-200 lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="absolute right-3 top-3.5 rounded-md p-1 text-slate-400 hover:text-white"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
        {sidebarContent}
      </aside>

      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-slate-800 shadow-[var(--shadow-sidebar)] lg:block">
        {sidebarContent}
      </aside>
    </>
  )
}
