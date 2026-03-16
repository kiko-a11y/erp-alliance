import { useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import UserProfileMenu from './UserProfileMenu'
import { ChevronRight } from 'lucide-react'

// ---------- Mapeamento rota → nome legível ----------

const ROUTE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/fornecedores': 'Fornecedores',
  '/clientes': 'Clientes',
  '/projetos': 'Projetos',
  '/contas-a-pagar': 'Contas a Pagar',
  '/contas-a-receber': 'Contas a Receber',
  '/fluxo-de-caixa': 'Fluxo de Caixa',
  '/remessas': 'Remessas CNAB',
  '/conciliacao': 'Conciliacao',
  '/dre': 'DRE',
  '/dashboards': 'Dashboards',
  '/fiscal': 'Fiscal / NF-e',
  '/configuracoes': 'Configuracoes',
  '/calendario-projetos': 'Calendario de Projetos',
  '/painel-financeiro': 'Painel Financeiro',
  '/boletos-dda': 'Boletos DDA',
  '/meu-painel': 'Meu Painel',
  '/operacoes': 'Monday nSco',
  '/formularios': 'Formularios',
  '/lei-incentivo': 'Lei de Incentivo',
  '/despesas-recorrentes': 'Despesas Recorrentes',
  '/funcionarios': 'Funcionarios',
  '/folha-pagamento': 'Folha de Pagamento',
  '/patrocinios-anuais': 'Patrocinios Anuais',
  '/solicitacoes-nf': 'Solicitacoes NF',
  '/contas-bancarias': 'Contas Bancarias',
  '/bi-pagamentos': 'BI Pagamentos',
  '/empresas': 'Empresas / CNPJs',
  '/atividades': 'Historico',
  '/produtos': 'Produtos',
  '/estoque': 'Estoque Central',
  '/cmv': 'CMV por Projeto',
  '/sympla': 'Sympla',
  '/crm-eventos': 'CRM Publico',
}

// ---------- Mapeamento rota → seção ----------

const ROUTE_SECTIONS: Record<string, string> = {
  '/dashboard': 'Principal',
  '/meu-painel': 'Principal',
  '/calendario-projetos': 'Principal',
  '/painel-financeiro': 'Principal',
  '/operacoes': 'Principal',
  '/formularios': 'Principal',
  '/fornecedores': 'Cadastros',
  '/clientes': 'Cadastros',
  '/projetos': 'Cadastros',
  '/lei-incentivo': 'Cadastros',
  '/solicitacoes-nf': 'Cadastros',
  '/contas-a-pagar': 'Financeiro',
  '/contas-a-receber': 'Financeiro',
  '/contas-bancarias': 'Financeiro',
  '/boletos-dda': 'Financeiro',
  '/patrocinios-anuais': 'Financeiro',
  '/fluxo-de-caixa': 'Financeiro',
  '/remessas': 'Processamento',
  '/conciliacao': 'Processamento',
  '/dre': 'Relatorios',
  '/dashboards': 'Relatorios',
  '/bi-pagamentos': 'Relatorios',
  '/fiscal': 'Gestao',
  '/empresas': 'Gestao',
  '/atividades': 'Gestao',
  '/configuracoes': 'Gestao',
  '/produtos': 'Estoque',
  '/estoque': 'Estoque',
  '/cmv': 'Estoque',
  '/despesas-recorrentes': 'Administrativo',
  '/funcionarios': 'Administrativo',
  '/folha-pagamento': 'Administrativo',
  '/sympla': 'Eventos',
  '/crm-eventos': 'Eventos',
}

// ---------- Helpers ----------

function resolveRoute(pathname: string): { label: string; section: string | undefined } {
  // Exact match first
  if (ROUTE_LABELS[pathname]) {
    return { label: ROUTE_LABELS[pathname], section: ROUTE_SECTIONS[pathname] }
  }

  // Sub-route patterns
  const parts = pathname.split('/').filter(Boolean)
  const base = '/' + parts[0]
  const baseLabel = ROUTE_LABELS[base]

  if (!baseLabel) return { label: 'Pagina', section: undefined }

  // /fornecedores/novo
  if (parts[1] === 'novo') {
    return { label: `Novo ${baseLabel.replace(/s$/, '')}`, section: ROUTE_SECTIONS[base] }
  }

  // /fornecedores/:id/editar
  if (parts.length === 3 && parts[2] === 'editar') {
    return { label: `Editar ${baseLabel.replace(/s$/, '')}`, section: ROUTE_SECTIONS[base] }
  }

  // /fornecedores/:id (detail)
  if (parts.length === 2) {
    return { label: `Detalhe ${baseLabel.replace(/s$/, '')}`, section: ROUTE_SECTIONS[base] }
  }

  return { label: baseLabel, section: ROUTE_SECTIONS[base] }
}

// ---------- Component ----------

export default function Header() {
  const { user } = useAuth()
  const location = useLocation()

  const { label: pageTitle, section } = resolveRoute(location.pathname)

  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6">
      {/* Lado esquerdo: breadcrumb + titulo */}
      <div className="flex items-center gap-2">
        {/* Espaço para hamburger mobile */}
        <div className="w-8 lg:hidden" />

        {section && (
          <>
            <span className="text-sm text-slate-400">{section}</span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          </>
        )}
        <h1 className="text-sm font-semibold text-slate-800">{pageTitle}</h1>
      </div>

      {/* Lado direito: avatar / dropdown */}
      {user && <UserProfileMenu />}
    </header>
  )
}
