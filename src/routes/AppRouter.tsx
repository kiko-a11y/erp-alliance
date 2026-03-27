import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation, Outlet } from 'react-router-dom'
import ProtectedRoute from '@/routes/ProtectedRoute'
import { useAuth } from '@/contexts/AuthContext'
import AppLayout from '@/components/layout/AppLayout'
import LoginPage from '@/modules/auth/LoginPage'
import FornecedoresPage from '@/modules/fornecedores/FornecedoresPage'
import FornecedorForm from '@/modules/fornecedores/FornecedorForm'
import FornecedorDetail from '@/modules/fornecedores/FornecedorDetail'
import CadastroPublicoPage from '@/modules/fornecedores/CadastroPublicoPage'
import ClientesPage from '@/modules/clientes/ClientesPage'
import ClienteForm from '@/modules/clientes/ClienteForm'
import ClienteDetail from '@/modules/clientes/ClienteDetail'
import ProjetosPage from '@/modules/projetos/ProjetosPage'
import ProjetoForm from '@/modules/projetos/ProjetoForm'
import ProjetoDetail from '@/modules/projetos/ProjetoDetail'
import ContasAPagarPageReal from '@/modules/contas-a-pagar/ContasAPagarPage'
import ContaPagarForm from '@/modules/contas-a-pagar/ContaPagarForm'
import ContaPagarDetail from '@/modules/contas-a-pagar/ContaPagarDetail'
import ProgramarPage from '@/modules/contas-a-pagar/ProgramarPage'
import BiPagamentosPage from '@/modules/bi-pagamentos/BiPagamentosPage'
import ContasAReceberPageReal from '@/modules/contas-a-receber/ContasAReceberPage'
import ContaReceberForm from '@/modules/contas-a-receber/ContaReceberForm'
import ContaReceberDetail from '@/modules/contas-a-receber/ContaReceberDetail'
import NotasEmitidasPage from '@/modules/contas-a-receber/NotasEmitidasPage'
import ContasBancariasPage from '@/modules/contas-bancarias/ContasBancariasPage'
import ContaBancariaForm from '@/modules/contas-bancarias/ContaBancariaForm'
import OrcamentoPage from '@/modules/projetos/OrcamentoPage'
import OrcamentoTemplatePage from '@/modules/projetos/OrcamentoTemplatePage'
import RemessasPageReal from '@/modules/remessas/RemessasPage'
import RemessaDetail from '@/modules/remessas/RemessaDetail'
import ConciliacaoPageReal from '@/modules/conciliacao/ConciliacaoPage'
import FluxoDeCaixaPageReal from '@/modules/fluxo-de-caixa/FluxoDeCaixaPage'
import DREPageReal from '@/modules/dre/DREPage'
import RelatorioCompetenciaPage from '@/modules/relatorio-competencia/RelatorioCompetenciaPage'
import DashboardPageReal from '@/modules/dashboard/DashboardPage'
import MeuPainelPage from '@/modules/meu-painel/MeuPainelPage'
import ConfiguracoesPageReal from '@/modules/configuracoes/ConfiguracoesPage'
import LeiIncentivoPage from '@/modules/lei-incentivo/LeiIncentivoPage'
import ProjetoLeiForm from '@/modules/lei-incentivo/ProjetoLeiForm'
import ProjetoLeiDetail from '@/modules/lei-incentivo/ProjetoLeiDetail'
import FiscalPageReal from '@/modules/fiscal/FiscalPage'
import EmpresasPage from '@/modules/empresas/EmpresasPage'
import SolicitacoesNFPage from '@/modules/solicitacoes-nf/SolicitacoesNFPage'
import SolicitacaoNFDetail from '@/modules/solicitacoes-nf/SolicitacaoNFDetail'
import AtividadesPage from '@/modules/atividades/AtividadesPage'
import PatrociniosAnuaisPage from '@/modules/patrocinios/PatrociniosAnuaisPage'
import PatrocinioAnualDetail from '@/modules/patrocinios/PatrocinioAnualDetail'
import ProjetoDashboardPage from '@/modules/projetos/ProjetoDashboardPage'
import MondayPage from '@/modules/monday/MondayPage'
import MondayBoardPage from '@/modules/monday/MondayBoardPage'
import DespesasRecorrentesPage from '@/modules/despesas-recorrentes/DespesasRecorrentesPage'
import DespesaRecorrenteForm from '@/modules/despesas-recorrentes/DespesaRecorrenteForm'
import FuncionariosPage from '@/modules/folha-pagamento/FuncionariosPage'
import FuncionarioForm from '@/modules/folha-pagamento/FuncionarioForm'
import FolhasPagamentoPage from '@/modules/folha-pagamento/FolhasPagamentoPage'
import FolhaForm from '@/modules/folha-pagamento/FolhaForm'
import FolhaDetail from '@/modules/folha-pagamento/FolhaDetail'
import CustosPessoalDashboard from '@/modules/folha-pagamento/CustosPessoalDashboard'
import OrcamentoPublicoPage from '@/modules/projetos/OrcamentoPublicoPage'
import SymplaConfigPage from '@/modules/sympla/SymplaConfigPage'
import CrmEventosPage from '@/modules/crm-eventos/CrmEventosPage'
import PublicoDetailPage from '@/modules/crm-eventos/PublicoDetailPage'
import OperacoesPage from '@/modules/operacoes/OperacoesPage'
import OperacaoDetail from '@/modules/operacoes/OperacaoDetail'
import FormulariosPage from '@/modules/formularios/FormulariosPage'
import FormularioEditor from '@/modules/formularios/FormularioEditor'
import FormularioRespostas from '@/modules/formularios/FormularioRespostas'
import PublicFormPage from '@/modules/formularios/PublicFormPage'
import AssinaturaPublicaPage from '@/modules/contratos/AssinaturaPublicaPage'
import ContratosPage from '@/modules/contratos/ContratosPage'
import ContratoForm from '@/modules/contratos/ContratoForm'
import ContratoDetail from '@/modules/contratos/ContratoDetail'
import ContratoModelosPage from '@/modules/contratos/ContratoModelosPage'
import ContratoModeloForm from '@/modules/contratos/ContratoModeloForm'
import ProdutosPage from '@/modules/estoque/ProdutosPage'
import EstoquePage from '@/modules/estoque/EstoquePage'
import MovimentacaoForm from '@/modules/estoque/MovimentacaoForm'
import EstoqueDashboardPage from '@/modules/estoque/EstoqueDashboardPage'
import BoletosDDAPage from '@/modules/boletos-dda/BoletosDDAPage'
import PainelFinanceiroPage from '@/modules/painel-financeiro/PainelFinanceiroPage'
import DashboardRecebiveisPage from '@/modules/dashboard-recebiveis/DashboardRecebiveisPage'
import CalendarioProjetosPage from '@/modules/calendario-projetos/CalendarioProjetosPage'
import CreditosFornecedorPage from '@/modules/creditos-fornecedor/CreditosFornecedorPage'
import CartoesCorporativosPage from '@/modules/cartoes-corporativos/CartoesCorporativosPage'
import CartaoForm from '@/modules/cartoes-corporativos/CartaoForm'
import FaturaDetail from '@/modules/cartoes-corporativos/FaturaDetail'
import { Construction } from 'lucide-react'

// ---------- Placeholder genérico ----------

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
        <Construction className="h-8 w-8 text-slate-400" />
      </div>
      <h2 className="text-xl font-semibold text-slate-800">{title}</h2>
      <p className="mt-2 text-sm text-slate-500">
        Esta pagina esta em construcao.
      </p>
    </div>
  )
}

// ---------- Páginas placeholder ----------

// DashboardPage agora importada do modulo real
// ContasAPagarPage agora importada do modulo real
// ContasAReceberPage agora importada do modulo real
// FluxoDeCaixaPage agora importada do modulo real
// RemessasPage agora importada do modulo real
// ConciliacaoPage agora importada do modulo real
// DREPage agora importada do modulo real
function DashboardsPage() {
  return <PlaceholderPage title="Dashboards" />
}
function FiscalPage() {
  return <FiscalPageReal />
}
// ConfiguracoesPage agora importada do modulo real

// ---------- Guards ----------

/** Bloqueia convidado de acessar rotas que não são de projetos */
function InternalOnlyGuard() {
  const { user } = useAuth()
  if (user?.role === 'convidado') {
    const firstProjeto = user.projeto_ids?.[0]
    return <Navigate to={firstProjeto ? `/projetos/${firstProjeto}` : '/login'} replace />
  }
  return <Outlet />
}

/** Guard por role: bloqueia se user.role não está na lista permitida */
function RoleGuard({ roles, children }: { roles: string[]; children?: React.ReactNode }) {
  const { user } = useAuth()
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }
  return children ? <>{children}</> : <Outlet />
}

/**
 * Guard de menus ocultos: bloqueia acesso a rotas cujo menu foi ocultado para o usuário.
 * Verifica se o pathname (ou sua raiz) está na lista de menus_ocultos.
 * Colocado como wrapper de TODAS as rotas internas.
 */
function MenuGuard() {
  const { user } = useAuth()
  const location = useLocation()

  if (user && user.menus_ocultos.length > 0) {
    const path = location.pathname
    // Checar se o path exato ou a raiz do path (ex: /funcionarios/novo → /funcionarios) está oculto
    const isBlocked = user.menus_ocultos.some((href) => {
      if (path === href) return true
      // Sub-rotas: /funcionarios/novo, /funcionarios/:id/editar etc.
      if (path.startsWith(href + '/')) return true
      return false
    })
    if (isBlocked) {
      return <Navigate to="/dashboard" replace />
    }
  }

  return <Outlet />
}

/** Para rotas /projetos/:id — convidado só acessa projetos vinculados */
function GuestProjectGuard() {
  const { user } = useAuth()
  const { id } = useParams<{ id: string }>()
  if (user?.role === 'convidado' && id && user.projeto_ids && !user.projeto_ids.includes(id)) {
    const firstProjeto = user.projeto_ids[0]
    return <Navigate to={firstProjeto ? `/projetos/${firstProjeto}` : '/login'} replace />
  }
  return <Outlet />
}

/** Redirect inteligente: convidado vai pro primeiro projeto, outros pro dashboard */
function SmartRedirect() {
  const { user } = useAuth()
  if (user?.role === 'convidado') {
    const firstProjeto = user.projeto_ids?.[0]
    return <Navigate to={firstProjeto ? `/projetos/${firstProjeto}` : '/login'} replace />
  }
  return <Navigate to="/dashboard" replace />
}

// ---------- Router ----------

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rotas publicas */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cadastro-fornecedor" element={<CadastroPublicoPage />} />
        <Route path="/orcamento/share/:token" element={<OrcamentoPublicoPage />} />
        <Route path="/forms/:slug" element={<PublicFormPage />} />
        <Route path="/contratos/assinar/:token" element={<AssinaturaPublicaPage />} />

        {/* Rotas protegidas */}
        <Route element={<ProtectedRoute />}>
          {/* Rota standalone para programar pagamento (mobile-friendly) */}
          <Route path="programar" element={<ProgramarPage />} />
          <Route element={<AppLayout />}>
            <Route index element={<SmartRedirect />} />

            {/* Projetos — acessível por todos + convidado com guard */}
            <Route path="projetos/:id" element={<GuestProjectGuard />}>
              <Route index element={<ProjetoDetail />} />
            </Route>
            <Route path="projetos/:id/orcamento" element={<GuestProjectGuard />}>
              <Route index element={<OrcamentoPage />} />
            </Route>
            <Route path="projetos/:id/dashboard" element={<GuestProjectGuard />}>
              <Route index element={<ProjetoDashboardPage />} />
            </Route>

            {/* Rotas internas — bloqueadas para convidado + verificação de menus ocultos */}
            <Route element={<InternalOnlyGuard />}>
            <Route element={<MenuGuard />}>
              <Route path="dashboard" element={<RoleGuard roles={['diretoria']}><DashboardPageReal /></RoleGuard>} />
              <Route path="meu-painel" element={<MeuPainelPage />} />
              <Route path="monday" element={<MondayPage />} />
              <Route path="monday/:boardId" element={<MondayBoardPage />} />

              {/* Fornecedores */}
              <Route path="fornecedores" element={<FornecedoresPage />} />
              <Route path="fornecedores/novo" element={<FornecedorForm />} />
              <Route path="fornecedores/:id" element={<FornecedorDetail />} />
              <Route path="fornecedores/:id/editar" element={<FornecedorForm />} />

              {/* Clientes */}
              <Route path="clientes" element={<ClientesPage />} />
              <Route path="clientes/novo" element={<ClienteForm />} />
              <Route path="clientes/:id" element={<ClienteDetail />} />
              <Route path="clientes/:id/editar" element={<ClienteForm />} />

              {/* Contratos */}
              <Route path="contratos" element={<ContratosPage />} />
              <Route path="contratos/novo" element={<ContratoForm />} />
              <Route path="contratos/:id" element={<ContratoDetail />} />
              <Route path="contratos/modelos" element={<ContratoModelosPage />} />
              <Route path="contratos/modelos/novo" element={<ContratoModeloForm />} />
              <Route path="contratos/modelos/:id" element={<ContratoModeloForm />} />

              {/* Projetos — listagem e criação (apenas internos) */}
              <Route path="projetos" element={<ProjetosPage />} />
              <Route path="projetos/novo" element={<ProjetoForm />} />
              <Route path="projetos/:id/editar" element={<ProjetoForm />} />

              {/* Lei de Incentivo */}
              <Route path="lei-incentivo" element={<LeiIncentivoPage />} />
              <Route path="lei-incentivo/novo" element={<ProjetoLeiForm />} />
              <Route path="lei-incentivo/:id" element={<ProjetoLeiDetail />} />
              <Route path="lei-incentivo/:id/editar" element={<ProjetoLeiForm />} />

              {/* Despesas Recorrentes */}
              <Route path="despesas-recorrentes" element={<DespesasRecorrentesPage />} />
              <Route path="despesas-recorrentes/nova" element={<DespesaRecorrenteForm />} />
              <Route path="despesas-recorrentes/:id/editar" element={<DespesaRecorrenteForm />} />

              {/* Funcionarios */}
              <Route path="funcionarios" element={<RoleGuard roles={['diretoria']}><FuncionariosPage /></RoleGuard>} />
              <Route path="funcionarios/novo" element={<RoleGuard roles={['diretoria']}><FuncionarioForm /></RoleGuard>} />
              <Route path="funcionarios/:id/editar" element={<RoleGuard roles={['diretoria']}><FuncionarioForm /></RoleGuard>} />

              {/* Folha de Pagamento */}
              <Route path="folha-pagamento" element={<RoleGuard roles={['diretoria']}><FolhasPagamentoPage /></RoleGuard>} />
              <Route path="folha-pagamento/nova" element={<RoleGuard roles={['diretoria']}><FolhaForm /></RoleGuard>} />
              <Route path="folha-pagamento/:id" element={<RoleGuard roles={['diretoria']}><FolhaDetail /></RoleGuard>} />
              <Route path="custos-pessoal" element={<RoleGuard roles={['diretoria']}><CustosPessoalDashboard /></RoleGuard>} />

              {/* Operacoes / Atendimento */}
              <Route path="operacoes" element={<OperacoesPage />} />
              <Route path="operacoes/:id" element={<OperacaoDetail />} />

              {/* Formularios */}
              <Route path="formularios" element={<FormulariosPage />} />
              <Route path="formularios/:id/editar" element={<FormularioEditor />} />
              <Route path="formularios/:id/respostas" element={<FormularioRespostas />} />

              {/* Estoque */}
              <Route path="produtos" element={<ProdutosPage />} />
              <Route path="estoque" element={<EstoquePage />} />
              <Route path="estoque/entrada" element={<MovimentacaoForm />} />
              <Route path="estoque/saida" element={<MovimentacaoForm />} />
              <Route path="estoque/dashboard" element={<RoleGuard roles={['gerente', 'diretoria']}><EstoqueDashboardPage /></RoleGuard>} />

              {/* Boletos DDA — financeiro+ */}
              <Route path="boletos-dda" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><BoletosDDAPage /></RoleGuard>} />

              {/* Painel Financeiro — financeiro+ */}
              <Route path="painel-financeiro" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><PainelFinanceiroPage /></RoleGuard>} />

              {/* Calendario de Projetos — todos internos */}
              <Route path="calendario-projetos" element={<CalendarioProjetosPage />} />

              {/* Sympla + CRM — gerente+ */}
              <Route path="sympla" element={<RoleGuard roles={['gerente', 'diretoria']}><SymplaConfigPage /></RoleGuard>} />
              <Route path="crm-eventos" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><CrmEventosPage /></RoleGuard>} />
              <Route path="crm-eventos/:cpf" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><PublicoDetailPage /></RoleGuard>} />

              {/* Contas a Pagar — todos internos */}
              <Route path="contas-a-pagar" element={<ContasAPagarPageReal />} />
              <Route path="contas-a-pagar/nova" element={<ContaPagarForm />} />
              <Route path="contas-a-pagar/:id" element={<ContaPagarDetail />} />
              <Route path="contas-a-pagar/:id/editar" element={<ContaPagarForm />} />

              {/* Dashboard Recebiveis — financeiro+ */}
              <Route path="dashboard-recebiveis" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><DashboardRecebiveisPage /></RoleGuard>} />

              {/* Contas a Receber — financeiro+ */}
              <Route path="contas-a-receber" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContasAReceberPageReal /></RoleGuard>} />
              <Route path="contas-a-receber/nova" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContaReceberForm /></RoleGuard>} />
              <Route path="contas-a-receber/:id" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContaReceberDetail /></RoleGuard>} />
              <Route path="contas-a-receber/:id/editar" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContaReceberForm /></RoleGuard>} />
              <Route path="notas-emitidas" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><NotasEmitidasPage /></RoleGuard>} />

              {/* Contas Bancarias — financeiro+ */}
              <Route path="contas-bancarias" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContasBancariasPage /></RoleGuard>} />
              <Route path="contas-bancarias/nova" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContaBancariaForm /></RoleGuard>} />
              <Route path="contas-bancarias/:id/editar" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ContaBancariaForm /></RoleGuard>} />

              {/* Fluxo de Caixa — financeiro+ */}
              <Route path="fluxo-de-caixa" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><FluxoDeCaixaPageReal /></RoleGuard>} />

              {/* Remessas CNAB — financeiro+ */}
              <Route path="remessas" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><RemessasPageReal /></RoleGuard>} />
              <Route path="remessas/:id" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><RemessaDetail /></RoleGuard>} />

              {/* Conciliação — financeiro+ */}
              <Route path="conciliacao" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><ConciliacaoPageReal /></RoleGuard>} />

              {/* Relatórios — gerente+ */}
              <Route path="dre" element={<RoleGuard roles={['gerente', 'diretoria']}><DREPageReal /></RoleGuard>} />
              <Route path="dashboards" element={<RoleGuard roles={['gerente', 'diretoria']}><DashboardsPage /></RoleGuard>} />
              <Route path="bi-pagamentos" element={<RoleGuard roles={['gerente', 'diretoria']}><BiPagamentosPage /></RoleGuard>} />
              <Route path="relatorio-competencia" element={<RoleGuard roles={['gerente', 'diretoria']}><RelatorioCompetenciaPage /></RoleGuard>} />

              {/* Cartoes Corporativos — financeiro+ */}
              <Route path="cartoes" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><CartoesCorporativosPage /></RoleGuard>} />
              <Route path="cartoes/novo" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><CartaoForm /></RoleGuard>} />
              <Route path="cartoes/:id/editar" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><CartaoForm /></RoleGuard>} />
              <Route path="cartoes/faturas/:id" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><FaturaDetail /></RoleGuard>} />

              {/* Creditos Fornecedores — financeiro+ */}
              <Route path="creditos-fornecedores" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><CreditosFornecedorPage /></RoleGuard>} />

              {/* Patrocínios — todos internos */}
              <Route path="patrocinios-anuais" element={<PatrociniosAnuaisPage />} />
              <Route path="patrocinios-anuais/:id" element={<PatrocinioAnualDetail />} />

              {/* Solicitações NF — todos internos */}
              <Route path="solicitacoes-nf" element={<SolicitacoesNFPage />} />
              <Route path="solicitacoes-nf/:id" element={<SolicitacaoNFDetail />} />

              {/* Fiscal — financeiro+ */}
              <Route path="fiscal" element={<RoleGuard roles={['financeiro', 'gerente', 'diretoria']}><FiscalPage /></RoleGuard>} />

              {/* Empresas — gerente+ */}
              <Route path="empresas" element={<RoleGuard roles={['gerente', 'diretoria']}><EmpresasPage /></RoleGuard>} />

              {/* Histórico — gerente+ */}
              <Route path="atividades" element={<RoleGuard roles={['gerente', 'diretoria']}><AtividadesPage /></RoleGuard>} />

              {/* Configurações — diretoria only */}
              <Route path="configuracoes" element={<RoleGuard roles={['diretoria']}><ConfiguracoesPageReal /></RoleGuard>} />
              <Route path="configuracoes/templates-orcamento" element={<RoleGuard roles={['gerente', 'diretoria']}><OrcamentoTemplatePage /></RoleGuard>} />
            </Route>
            </Route>
          </Route>
        </Route>

        {/* Fallback: redireciona rotas desconhecidas */}
        <Route path="*" element={<SmartRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
