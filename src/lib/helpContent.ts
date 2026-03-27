// ---------- Types ----------

export interface HelpStep {
  title: string
  desc: string
}

export interface HelpField {
  name: string
  desc: string
}

export interface HelpTip {
  type: 'info' | 'warning' | 'success' | 'danger'
  text: string
}

export interface HelpStatusItem {
  label: string
  color: string
}

export interface HelpPageContent {
  title: string
  subtitle: string
  description?: string
  access?: string
  statusFlow?: HelpStatusItem[]
  steps?: HelpStep[]
  fields?: HelpField[]
  tips?: HelpTip[]
}

// ---------- Page IDs ----------

export type HelpPageId =
  | 'meu-painel'
  | 'programar-pagamento'
  | 'contas-a-pagar'
  | 'contas-a-receber'
  | 'dashboard-recebiveis'
  | 'painel-financeiro'
  | 'projetos'
  | 'projeto-orcamento'
  | 'projeto-detail'
  | 'fornecedores'
  | 'clientes'
  | 'contas-bancarias'
  | 'remessas'
  | 'conciliacao'
  | 'fluxo-de-caixa'
  | 'dre'
  | 'bi-pagamentos'
  | 'boletos-dda'
  | 'despesas-recorrentes'
  | 'patrocinios'
  | 'funcionarios'
  | 'folha-pagamento'
  | 'estoque'
  | 'produtos'
  | 'cmv'
  | 'fiscal'
  | 'empresas'
  | 'lei-incentivo'
  | 'operacoes'
  | 'formularios'
  | 'calendario'
  | 'configuracoes'
  | 'notas-emitidas'
  | 'dashboard'
  | 'sympla'
  | 'crm-eventos'
  | 'atividades'
  | 'solicitacoes-nf'
  | 'custos-pessoal'

// ---------- Guide URLs (mapeamento pageId → guia HTML completo) ----------

export const HELP_GUIDE_URLS: Partial<Record<HelpPageId, string>> = {
  'contas-a-pagar': '/docs/guia-contas-pagar.html',
  'programar-pagamento': '/docs/guia-contas-pagar.html',
  'painel-financeiro': '/docs/guia-contas-pagar.html',
  'contas-a-receber': '/docs/guia-contas-receber.html',
  'dashboard-recebiveis': '/docs/guia-contas-receber.html',
  'notas-emitidas': '/docs/guia-contas-receber.html',
  'remessas': '/docs/guia-remessas-cnab.html',
  'conciliacao': '/docs/guia-conciliacao-bancaria.html',
  'contas-bancarias': '/docs/guia-conciliacao-bancaria.html',
  'despesas-recorrentes': '/docs/guia-lancamentos-custos.html',
  'folha-pagamento': '/docs/guia-lancamentos-custos.html',
  'funcionarios': '/docs/guia-lancamentos-custos.html',
  'custos-pessoal': '/docs/guia-lancamentos-custos.html',
  'dre': '/docs/guia-dre-fechamento.html',
  'fluxo-de-caixa': '/docs/guia-dre-fechamento.html',
  'meu-painel': '/docs/guia-meu-painel.html',
  'projetos': '/docs/guia-projetos.html',
  'projeto-detail': '/docs/guia-projetos.html',
  'projeto-orcamento': '/docs/guia-orcamentos.html',
  'operacoes': '/docs/guia-fluxos.html',
  'calendario': '/docs/guia-projetos.html',
}

// ---------- Status colors ----------

const S_PENDING = 'bg-slate-200 text-slate-600'
const S_PROGRESS = 'bg-amber-100 text-amber-700'
const S_APPROVED = 'bg-blue-100 text-blue-700'
const S_DONE = 'bg-emerald-100 text-emerald-700'

// ---------- Content ----------

export const HELP_CONTENT: Record<HelpPageId, HelpPageContent> = {
  'meu-painel': {
    title: 'Meu Painel',
    subtitle: 'Sua visao pessoal do sistema',
    description: 'O Meu Painel e a sua pagina inicial personalizada. Mostra apenas as suas informacoes: pagamentos que voce programou, itens de orcamento sob sua responsabilidade, notificacoes e graficos.',
    access: 'Todos os perfis',
    fields: [
      { name: 'Notificacoes', desc: 'Mencoes no chat e alertas do sistema. Clique em uma notificacao para ir ao contexto' },
      { name: 'KPI Cards', desc: 'Total programado no mes, quantidade de programacoes, top fornecedor' },
      { name: 'Minhas Programacoes', desc: 'Lista dos pagamentos que voce criou. Use o filtro de mes para ver outros periodos' },
      { name: 'Meus Itens', desc: 'Itens de orcamento de projetos onde voce e o responsavel' },
      { name: 'Graficos', desc: 'Top grupos de custo e top fornecedores dos seus pagamentos' },
    ],
    tips: [
      { type: 'info', text: 'Use o seletor de mes no topo da secao "Minhas Programacoes" para navegar entre meses.' },
      { type: 'info', text: 'Clique em "Marcar todas" nas notificacoes para limpar as nao lidas.' },
    ],
  },

  'programar-pagamento': {
    title: 'Programar Pagamento',
    subtitle: 'Como criar uma nova programacao de pagamento',
    description: 'Preencha o formulario para solicitar um pagamento. Apos enviar, ele entra na fila de aprovacao (gerente e depois diretoria).',
    access: 'Todos os perfis',
    steps: [
      { title: 'Selecione a Empresa (CNPJ)', desc: 'Escolha de qual CNPJ do grupo o pagamento devera sair' },
      { title: 'Tipo de despesa', desc: '"Projeto" para gastos de um projeto especifico, "Administrativa" para gastos gerais' },
      { title: 'BU, Projeto e Grupo de Custo', desc: 'Se for Projeto: escolha a BU, projeto e grupo/subgrupo do orcamento' },
      { title: 'Selecione o Fornecedor', desc: 'Busque na lista. Se nao existir, cadastre primeiro em Fornecedores' },
      { title: 'Descricao, Valor e Data', desc: 'Descreva o pagamento, informe valor, numero da NF e data desejada' },
      { title: 'Forma de pagamento', desc: 'Boleto, TED, PIX, GPS, DARF ou Concessionaria' },
      { title: 'Anexe a NF (opcional)', desc: 'Upload da nota fiscal ou boleto em PDF' },
      { title: 'Enviar', desc: 'O pagamento entra como "Pendente" e aguarda aprovacao' },
    ],
    tips: [
      { type: 'warning', text: 'O valor deve ser em reais (ex: R$ 1.500,00). Confira antes de enviar!' },
      { type: 'info', text: 'Para despesas administrativas, selecione o plano de contas administrativo ao inves de grupo de custo do projeto.' },
    ],
  },

  'contas-a-pagar': {
    title: 'Contas a Pagar',
    subtitle: 'Gestao de todos os pagamentos da empresa',
    description: 'Visualize, filtre e gerencie todos os pagamentos. Use as abas para filtrar por status, e os filtros de BU/Projeto/Periodo para refinar a busca.',
    access: 'Todos programam | Financeiro+ gerencia | Gerente/Diretoria aprova',
    statusFlow: [
      { label: 'Pendente', color: S_PENDING },
      { label: 'Aprov. Gerente', color: S_PROGRESS },
      { label: 'Aprov. Diretoria', color: S_APPROVED },
      { label: 'Processado', color: S_PROGRESS },
      { label: 'Pago', color: S_DONE },
      { label: 'Conciliado', color: S_DONE },
    ],
    fields: [
      { name: 'Aba Pendentes', desc: 'Pagamentos aguardando aprovacao' },
      { name: 'Aba Aprovados', desc: 'Prontos para processar (ja aprovados pela diretoria)' },
      { name: 'Aba Processados', desc: 'Ja enviados ao banco' },
      { name: 'Aba Todos', desc: 'Visao completa sem filtro de status' },
      { name: 'Triagem', desc: 'Marca pagamentos para atencao especial do financeiro' },
    ],
    tips: [
      { type: 'info', text: 'Use os checkboxes + "Aprovar selecionados" para aprovar varios pagamentos de uma vez.' },
      { type: 'warning', text: 'Pagamentos rejeitados voltam para revisao. O criador pode editar e reenviar.' },
      { type: 'success', text: 'Use "Exportar Excel" para gerar uma planilha com todos os pagamentos filtrados.' },
    ],
  },

  'contas-a-receber': {
    title: 'Contas a Receber',
    subtitle: 'Gestao de recebiveis da empresa',
    description: 'Controle tudo que a empresa tem a receber de clientes. Registre recebiveis, acompanhe recebimentos parciais e monitore inadimplencia.',
    access: 'Financeiro, Gerente, Diretoria',
    statusFlow: [
      { label: 'A Faturar', color: S_PENDING },
      { label: 'Faturado', color: S_PROGRESS },
      { label: 'A Receber', color: S_APPROVED },
      { label: 'Recebido', color: S_DONE },
      { label: 'Conciliado', color: S_DONE },
    ],
    steps: [
      { title: 'Criar conta a receber', desc: 'Informe empresa, BU, projeto, cliente, tipo de receita, valor e vencimento' },
      { title: 'Acompanhar NF', desc: 'Marque se a nota fiscal foi emitida. Recebiveis sem NF ficam em destaque' },
      { title: 'Registrar recebimento', desc: 'Quando o cliente pagar, registre o recebimento (aceita parciais)' },
      { title: 'Conciliar', desc: 'Ao importar extrato, o sistema pode conciliar automaticamente' },
    ],
    fields: [
      { name: 'Tipos de receita', desc: 'Pagamento cliente, bilheteria, bar, camarotes, patrocinio, bonificacao e mais' },
      { name: 'Recebimento parcial', desc: 'Registre multiplos pagamentos ate completar o valor total' },
      { name: 'NF emitida', desc: 'Indica se a nota fiscal de saida ja foi emitida para o cliente' },
      { name: 'Totais por BU', desc: 'Cards com resumo de valores por unidade de negocio' },
    ],
    tips: [
      { type: 'success', text: 'Recebimentos parciais: o sistema atualiza o saldo automaticamente e muda o status quando atingir o total.' },
      { type: 'warning', text: 'Fique atento aos recebiveis sem NF. O Dashboard de Recebiveis tem uma aba dedicada para isso.' },
      { type: 'info', text: 'Filtre por "Inadimplente" para ver rapidamente todos os recebiveis vencidos.' },
    ],
  },

  'dashboard-recebiveis': {
    title: 'Dashboard de Recebiveis',
    subtitle: 'Visao consolidada de recebiveis, inadimplencia e NFs',
    description: 'Monitore a saude dos seus recebiveis com KPIs em tempo real. Os cards sao clicaveis e abrem a aba correspondente.',
    access: 'Financeiro, Gerente, Diretoria',
    fields: [
      { name: 'Vencendo esta semana', desc: 'Recebiveis com vencimento na semana atual (segunda a domingo)' },
      { name: 'Inadimplentes', desc: 'Recebiveis vencidos e nao recebidos. Card fica vermelho se houver' },
      { name: 'Recebido este mes', desc: 'Total ja recebido no mes corrente' },
      { name: 'Total em aberto', desc: 'Saldo total que ainda nao foi recebido/conciliado' },
      { name: 'Sem Nota Fiscal', desc: 'Recebiveis em aberto sem NF emitida. Card fica amarelo se houver' },
      { name: 'Aba Inadimplentes', desc: 'Detalhamento com faixas: ate 7 dias, 8-30d, 31-90d, +90 dias' },
      { name: 'Aba Por Cliente', desc: 'Cards por cliente com barra de progresso de recebimento' },
    ],
    tips: [
      { type: 'danger', text: 'O badge vermelho no menu lateral mostra quantos recebiveis estao inadimplentes. Se aparecer, e hora de cobrar!' },
      { type: 'info', text: 'Clique nos KPI Cards para navegar entre as abas. Cada card abre a aba correspondente.' },
    ],
  },

  'painel-financeiro': {
    title: 'Painel Financeiro',
    subtitle: 'Central de execucao de pagamentos da semana',
    description: 'Tela principal do dia a dia do financeiro. Mostra pagamentos aprovados prontos para processar, com fila da semana, parcelas, calendario e historico.',
    access: 'Financeiro, Gerente, Diretoria',
    fields: [
      { name: 'Pagar esta semana', desc: 'Total de pagamentos aprovados com vencimento na semana' },
      { name: 'Atrasados', desc: 'Pagamentos aprovados com data vencida (fundo vermelho se > 0)' },
      { name: 'Fila da Semana', desc: 'Pagamentos para execucao. Marque como pago, adie ou atribua responsavel' },
      { name: 'Parcelas', desc: 'Pagamentos parcelados agrupados com visao do total' },
      { name: 'Calendario', desc: 'Visao em calendario com pagamentos por dia' },
      { name: 'Historico', desc: 'Ultimos pagamentos processados e pagos' },
    ],
    tips: [
      { type: 'info', text: 'Use "Marcar pago" quando fizer pagamento manual (fora da remessa CNAB).' },
      { type: 'info', text: 'Use "Adiar" para mover um pagamento para outra data sem rejeita-lo.' },
    ],
  },

  projetos: {
    title: 'Projetos',
    subtitle: 'Listagem e gestao de projetos do grupo',
    description: 'Todos os projetos do grupo ficam aqui. Cada projeto tem orcamento, receitas, datas e equipe. Use os filtros para encontrar projetos por status ou BU.',
    access: 'Todos os perfis (Convidados veem apenas seus projetos)',
    statusFlow: [
      { label: 'Em Orcamento', color: S_PENDING },
      { label: 'Aprovado', color: S_APPROVED },
      { label: 'Em Execucao', color: S_PROGRESS },
      { label: 'Finalizado', color: S_DONE },
    ],
    steps: [
      { title: 'Criar projeto', desc: 'Botao "+ Novo". Preencha nome, BU, cliente, datas' },
      { title: 'Montar orcamento', desc: 'Dentro do projeto, acesse a planilha de orcamento estilo Monday.com' },
      { title: 'Configurar receitas', desc: 'Na aba do projeto, defina receitas previstas por tipo' },
      { title: 'Acompanhar execucao', desc: 'Compare orcado vs realizado durante a execucao do projeto' },
    ],
    tips: [
      { type: 'success', text: 'Compartilhe o orcamento com convidados externos via link. Eles veem apenas o projeto vinculado.' },
    ],
  },

  'projeto-orcamento': {
    title: 'Planilha de Orcamento',
    subtitle: 'Orcamento detalhado do projeto (estilo Monday.com)',
    description: 'Planilha interativa com grupos de custo e itens. Cada item tem quantidade, valor unitario orcado e realizado, responsavel e status.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Adicionar grupo de custo', desc: 'Ex: Talentos, Infraestrutura, Producao. Use o botao "+ Grupo"' },
      { title: 'Adicionar itens', desc: 'Dentro de cada grupo, adicione itens com descricao e valores' },
      { title: 'Preencher orcado', desc: 'Quantidade, dias e valor unitario do orcamento original' },
      { title: 'Preencher realizado', desc: 'Conforme execucao, atualize valores reais' },
      { title: 'Acompanhar diferencas', desc: 'O sistema calcula automaticamente orcado vs realizado' },
    ],
    tips: [
      { type: 'info', text: 'Voce pode exportar o orcamento para Excel e importar de volta.' },
      { type: 'warning', text: 'Ao fechar o projeto, o orcamento fica travado e nao pode mais ser editado.' },
    ],
  },

  'projeto-detail': {
    title: 'Detalhe do Projeto',
    subtitle: 'Visao completa de um projeto especifico',
    description: 'Veja todas as informacoes do projeto: dados gerais, orcamento resumido, receitas, datas, equipe e acoes disponiveis.',
    access: 'Todos os perfis',
    fields: [
      { name: 'Grupos', desc: 'Categorias de custo do projeto (talentos, infra, producao, etc.)' },
      { name: 'Receitas', desc: 'Receita prevista por tipo: publico, patrocinio, bar, camarotes' },
      { name: 'Patrocinadores', desc: 'Lista de patrocinadores com itens e valores individuais' },
      { name: 'Datas', desc: 'Multiplas datas do projeto (montagem, evento, desmontagem)' },
      { name: 'Status', desc: 'Ciclo de vida: Em Orcamento > Aprovado > Em Execucao > Finalizado' },
    ],
  },

  fornecedores: {
    title: 'Fornecedores',
    subtitle: 'Base de fornecedores da empresa',
    description: 'Cadastre e gerencie fornecedores. Eles podem se auto-cadastrar pelo link publico (/cadastro-fornecedor) e a equipe interna aprova.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Cadastrar novo', desc: 'Clique em "+ Novo" e preencha CNPJ/CPF, razao social, categoria, dados bancarios' },
      { title: 'Importar em lote', desc: 'Use "Importar" para subir planilha com multiplos fornecedores' },
      { title: 'Aprovar cadastro publico', desc: 'Fornecedores que se cadastraram via link aparecem como "Pendente"' },
      { title: 'Ativar/Desativar', desc: 'Inativos nao aparecem nas buscas ao programar pagamentos' },
    ],
    tips: [
      { type: 'danger', text: 'Verifique os dados bancarios antes de aprovar! Dados errados causam rejeicao na remessa CNAB.' },
      { type: 'info', text: 'Compartilhe o link /cadastro-fornecedor para que fornecedores preencham o cadastro por conta propria.' },
    ],
  },

  clientes: {
    title: 'Clientes',
    subtitle: 'Cadastro de clientes do grupo',
    description: 'Base de clientes (patrocinadores, compradores, empresas parceiras). Os clientes sao usados em Contas a Receber e nos projetos.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Cadastrar cliente', desc: 'CNPJ/CPF, razao social, contato e dados adicionais' },
      { title: 'Importar em lote', desc: 'Use a funcao de importacao para subir uma planilha com multiplos clientes' },
    ],
  },

  'contas-bancarias': {
    title: 'Contas Bancarias',
    subtitle: 'Contas bancarias do grupo',
    description: 'Cadastre as contas bancarias da empresa. Elas sao usadas para gerar remessas CNAB, importar extratos e conciliar.',
    access: 'Financeiro, Gerente, Diretoria',
    fields: [
      { name: 'Banco', desc: 'Santander (033), Bradesco (237) ou Caixa (104) — suportados para CNAB' },
      { name: 'Agencia / Conta', desc: 'Dados bancarios para geracao da remessa' },
      { name: 'Tipo', desc: 'Corrente ou Poupanca' },
      { name: 'Empresa vinculada', desc: 'Qual CNPJ do grupo esta conta pertence' },
    ],
    tips: [
      { type: 'warning', text: 'Preencha todos os dados corretamente. Informacoes erradas impedem a geracao de remessas CNAB.' },
    ],
  },

  remessas: {
    title: 'Remessas CNAB',
    subtitle: 'Geracao de arquivos de pagamento para o banco',
    description: 'Gere arquivos CNAB 240 para enviar pagamentos ao banco. Suporta Santander, Bradesco e Caixa.',
    access: 'Financeiro, Gerente, Diretoria',
    steps: [
      { title: 'Veja pagamentos aprovados', desc: 'Todos os pagamentos "Aprovado Diretoria" aparecem automaticamente' },
      { title: 'Selecione a conta bancaria', desc: 'Escolha de qual conta os pagamentos devem sair' },
      { title: 'Marque os pagamentos', desc: 'Use checkboxes para selecionar quais incluir na remessa' },
      { title: 'Gerar arquivo CNAB', desc: 'Clique em "Gerar Remessa" — o arquivo .rem e baixado automaticamente' },
      { title: 'Envie ao banco', desc: 'Faca upload do arquivo .rem no internet banking' },
      { title: 'Importe o retorno', desc: 'Apos processamento, importe o arquivo de retorno para atualizar os status' },
    ],
    tips: [
      { type: 'danger', text: 'Confira dados bancarios dos fornecedores ANTES de gerar a remessa! Dados incorretos causam rejeicao.' },
      { type: 'info', text: 'O retorno do banco atualiza automaticamente o status dos pagamentos para "Pago" ou "Rejeitado".' },
    ],
  },

  conciliacao: {
    title: 'Conciliacao Bancaria',
    subtitle: 'Casar extrato do banco com registros do sistema',
    description: 'Importe extratos bancarios (OFX ou CSV) e case cada lancamento com uma conta a pagar ou receber. O auto-match tenta conciliar automaticamente por valor e data.',
    access: 'Financeiro, Gerente, Diretoria',
    steps: [
      { title: 'Importar extrato', desc: 'Upload do arquivo OFX ou CSV do banco na aba "Importar"' },
      { title: 'Auto-conciliar', desc: 'Clique em "Auto-conciliar" para match automatico por valor/data' },
      { title: 'Match manual', desc: 'Para lancamentos nao casados, selecione o match correto' },
      { title: 'Ignorar', desc: 'Marque como "Ignorado" lancamentos sem correspondencia (taxas, tarifas)' },
    ],
    tips: [
      { type: 'success', text: 'O sistema agora concilia recebiveis "A Receber" automaticamente — criando o recebimento quando o deposito e identificado!' },
      { type: 'info', text: 'O auto-match so concilia quando encontra EXATAMENTE 1 match com valor identico. Na duvida, faz match manual.' },
      { type: 'info', text: 'Voce pode desfazer uma conciliacao caso tenha casado errado.' },
    ],
  },

  'fluxo-de-caixa': {
    title: 'Fluxo de Caixa',
    subtitle: 'Projecao de entradas e saidas de dinheiro',
    description: 'Visualize a projecao de caixa ao longo do tempo. Identifique periodos de aperto financeiro e planeje pagamentos.',
    access: 'Financeiro, Gerente, Diretoria',
    fields: [
      { name: 'Saldo inicial', desc: 'Saldo das contas no inicio do periodo selecionado' },
      { name: 'Entradas', desc: 'Total de recebiveis previstos no periodo' },
      { name: 'Saidas', desc: 'Total de pagamentos previstos no periodo' },
      { name: 'Saldo final', desc: 'Projecao do saldo ao final do periodo' },
      { name: 'Agrupamento', desc: 'Por semana, por mes ou por conta bancaria' },
    ],
    tips: [
      { type: 'info', text: 'Use o periodo "Proximos 90 dias" para planejar com antecedencia.' },
      { type: 'warning', text: 'O fluxo de caixa e baseado nas datas programadas. Se um pagamento for adiado, o fluxo atualiza automaticamente.' },
    ],
  },

  dre: {
    title: 'DRE',
    subtitle: 'Demonstrativo de Resultado do Exercicio',
    description: 'Veja o resultado financeiro (receitas - custos = lucro/prejuizo) por projeto, empresa ou comparativo entre projetos.',
    access: 'Gerente, Diretoria',
    fields: [
      { name: 'Por Projeto', desc: 'DRE de um projeto especifico — rentabilidade do evento' },
      { name: 'Empresa', desc: 'DRE consolidado de toda a empresa' },
      { name: 'Comparativo', desc: 'Comparacao lado a lado entre varios projetos' },
      { name: 'Receitas', desc: 'Todas as fontes de receita' },
      { name: 'Custos variaveis', desc: 'Custos diretos do projeto' },
      { name: 'Margem bruta', desc: 'Receita menos custos variaveis' },
      { name: 'Resultado liquido', desc: 'Lucro ou prejuizo final' },
    ],
    tips: [
      { type: 'info', text: 'Use o DRE Comparativo para identificar quais projetos sao mais rentaveis.' },
    ],
  },

  'bi-pagamentos': {
    title: 'BI Pagamentos',
    subtitle: 'Business Intelligence de pagamentos',
    description: 'Graficos e metricas avancadas sobre pagamentos. Tendencias de gastos, distribuicao por fornecedor, por BU e por periodo.',
    access: 'Gerente, Diretoria',
  },

  'boletos-dda': {
    title: 'Boletos DDA',
    subtitle: 'Importacao e gestao de boletos via DDA',
    description: 'Importe boletos recebidos via DDA (Debito Direto Autorizado) e vincule-os a pagamentos existentes ou crie novos.',
    access: 'Financeiro, Gerente, Diretoria',
    steps: [
      { title: 'Importar arquivo DDA', desc: 'Faca upload do arquivo de boletos recebido do banco' },
      { title: 'Revisar boletos', desc: 'O sistema lista todos os boletos encontrados' },
      { title: 'Vincular a pagamentos', desc: 'Associe cada boleto a uma conta a pagar existente' },
      { title: 'Criar novos', desc: 'Para boletos sem pagamento cadastrado, crie uma nova programacao' },
    ],
  },

  'despesas-recorrentes': {
    title: 'Despesas Recorrentes',
    subtitle: 'Despesas fixas que se repetem periodicamente',
    description: 'Cadastre despesas fixas (aluguel, internet, seguros). O sistema gera automaticamente as programacoes de pagamento conforme a frequencia.',
    access: 'Financeiro, Gerente, Diretoria',
    fields: [
      { name: 'Frequencia', desc: 'Mensal, quinzenal ou semanal' },
      { name: 'Valor fixo', desc: 'Valor que se repete a cada periodo' },
      { name: 'Fornecedor', desc: 'A quem sera feito o pagamento' },
      { name: 'Empresa/BU', desc: 'De qual CNPJ e unidade sai o pagamento' },
    ],
  },

  patrocinios: {
    title: 'Patrocinios Anuais',
    subtitle: 'Controle de contratos de patrocinio',
    description: 'Gerencie contratos de patrocinio anuais com parcelas, contrapartidas e acompanhamento de receita prevista vs realizada.',
    access: 'Todos os perfis',
  },

  funcionarios: {
    title: 'Funcionarios',
    subtitle: 'Cadastro de funcionarios da empresa',
    description: 'Cadastre funcionarios com dados pessoais, cargo, salario e centro de custo. Os cadastros alimentam a Folha de Pagamento.',
    access: 'Gerente, Diretoria',
  },

  'folha-pagamento': {
    title: 'Folha de Pagamento',
    subtitle: 'Processamento mensal da folha',
    description: 'Crie folhas mensais, vincule funcionarios, calcule proventos e descontos. A folha gera automaticamente as programacoes de pagamento.',
    access: 'Gerente, Diretoria',
    steps: [
      { title: 'Criar nova folha', desc: 'Selecione mes/ano e vincule os funcionarios' },
      { title: 'Revisar valores', desc: 'Confira proventos, descontos e liquido de cada funcionario' },
      { title: 'Gerar pagamentos', desc: 'A folha cria automaticamente as programacoes de pagamento' },
    ],
  },

  estoque: {
    title: 'Estoque Central',
    subtitle: 'Controle de estoque do grupo',
    description: 'Registre entradas e saidas de produtos. Controle saldos por produto e local de armazenamento.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Registrar entrada', desc: 'Cadastre recebimento de produtos com quantidade e valor' },
      { title: 'Registrar saida', desc: 'Registre consumo vinculado a um projeto especifico' },
      { title: 'Consultar saldo', desc: 'Veja quantidade disponivel de cada produto' },
    ],
  },

  produtos: {
    title: 'Produtos',
    subtitle: 'Cadastro de produtos para estoque',
    description: 'Cadastre produtos com codigo, nome, categoria e unidade de medida. Os produtos sao usados no controle de estoque.',
    access: 'Todos os perfis',
  },

  cmv: {
    title: 'CMV por Projeto',
    subtitle: 'Custo da Mercadoria Vendida por projeto',
    description: 'Calculo do CMV para projetos com bar e alimentacao. Mostra custo total de mercadorias consumidas em cada evento.',
    access: 'Gerente, Diretoria',
  },

  fiscal: {
    title: 'Fiscal / NF-e',
    subtitle: 'Gestao de notas fiscais',
    description: 'Importacao de XML de NF-e, vinculacao com contas a pagar/receber e acompanhamento de obrigacoes fiscais.',
    access: 'Financeiro, Gerente, Diretoria',
  },

  empresas: {
    title: 'Empresas / CNPJs',
    subtitle: 'Gestao dos CNPJs do grupo',
    description: 'Gerencie os diferentes CNPJs do grupo. Cada empresa e um CNPJ, e pagamentos saem de um CNPJ especifico.',
    access: 'Gerente, Diretoria',
  },

  'lei-incentivo': {
    title: 'Lei de Incentivo',
    subtitle: 'Projetos de lei de incentivo fiscal',
    description: 'Gestao de projetos Lei Rouanet, ProAC e similares. Controle captacao, prestacao de contas e orcamento aprovado pelo orgao regulador.',
    access: 'Todos os perfis',
  },

  operacoes: {
    title: 'Monday nSco (Operacoes)',
    subtitle: 'Gestao de tarefas e atendimento estilo Kanban',
    description: 'Cada operacao representa uma demanda, tarefa ou atendimento. Possui chat integrado com @mencoes — ao mencionar alguem, a pessoa recebe notificacao.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Criar operacao', desc: 'Defina titulo, descricao, responsavel e prioridade' },
      { title: 'Usar o chat', desc: 'Converse dentro da operacao. Use @nome para mencionar colegas' },
      { title: 'Anexar arquivos', desc: 'Upload de documentos diretamente no chat' },
      { title: 'Acompanhar status', desc: 'Mova entre colunas do Kanban conforme o andamento' },
    ],
    tips: [
      { type: 'info', text: 'Quando voce menciona alguem com @, a pessoa recebe uma notificacao no Meu Painel automaticamente.' },
    ],
  },

  formularios: {
    title: 'Formularios',
    subtitle: 'Criacao de formularios personalizados',
    description: 'Crie formularios para coleta de dados (briefings, checkins, pesquisas). Compartilhe via link publico e veja respostas centralizadas.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Criar formulario', desc: 'Defina titulo e adicione campos (texto, numero, selecao, etc.)' },
      { title: 'Compartilhar link', desc: 'Copie o link publico e envie para quem precisa responder' },
      { title: 'Ver respostas', desc: 'Acesse as respostas recebidas na aba do formulario' },
    ],
  },

  calendario: {
    title: 'Calendario de Projetos',
    subtitle: 'Visao em calendario de todos os projetos',
    description: 'Veja todas as datas dos projetos do grupo em formato de calendario. Cada projeto pode ter multiplas datas (montagem, evento, desmontagem).',
    access: 'Todos os perfis',
  },

  configuracoes: {
    title: 'Configuracoes',
    subtitle: 'Configuracoes gerais do sistema',
    description: 'Ajustes gerais do ERP, permissoes de usuarios e parametros do sistema.',
    access: 'Apenas Diretoria',
  },

  dashboard: {
    title: 'Dashboard',
    subtitle: 'Visao geral do grupo',
    description: 'Painel com metricas consolidadas do grupo: receitas, despesas, projetos em andamento e indicadores principais.',
    access: 'Todos os perfis',
  },

  sympla: {
    title: 'Sympla',
    subtitle: 'Integracao com a plataforma Sympla',
    description: 'Configure a integracao com a API da Sympla para importar dados de eventos, ingressos vendidos e receitas de bilheteria.',
    access: 'Gerente, Diretoria',
  },

  'crm-eventos': {
    title: 'CRM Publico',
    subtitle: 'Gestao de relacionamento com publico de eventos',
    description: 'Base de dados do publico dos eventos. Consulte historico de presenca, gastos e perfil de cada pessoa.',
    access: 'Financeiro, Gerente, Diretoria',
  },

  atividades: {
    title: 'Historico de Atividades',
    subtitle: 'Log de acoes realizadas no sistema',
    description: 'Registro de todas as acoes importantes: quem criou, aprovou, editou ou excluiu registros. Util para auditoria.',
    access: 'Gerente, Diretoria',
  },

  'solicitacoes-nf': {
    title: 'Solicitacoes de NF',
    subtitle: 'Solicitacoes de emissao de nota fiscal',
    description: 'Solicite a emissao de notas fiscais para o setor fiscal. Acompanhe o status de cada solicitacao.',
    access: 'Todos os perfis',
    steps: [
      { title: 'Criar solicitacao', desc: 'Preencha dados do destinatario, valores e tipo de NF' },
      { title: 'Acompanhar', desc: 'Veja o status: pendente, em processamento ou emitida' },
      { title: 'Vincular', desc: 'A NF emitida e vinculada automaticamente a conta a receber' },
    ],
  },
  'notas-emitidas': {
    title: 'Notas Emitidas',
    subtitle: 'Controle de notas fiscais emitidas pela naSala',
    description: 'Visualize todas as notas fiscais emitidas, com valores brutos, retencoes e liquidos. Filtre por BU, status e busque por numero de NF.',
    access: 'Financeiro, Gerente, Diretoria',
    steps: [
      { title: 'Consultar', desc: 'Veja a lista de todas as NFs emitidas com detalhes' },
      { title: 'Filtrar', desc: 'Filtre por BU, status (a receber, recebido) ou busque por numero' },
      { title: 'Detalhar', desc: 'Clique na nota para ver detalhes e registrar recebimento' },
    ],
  },
  'custos-pessoal': {
    title: 'Custos de Pessoal',
    subtitle: 'Dashboard de custos com funcionarios',
    description: 'Visao consolidada de custos com funcionarios ativos: salarios, beneficios, encargos, provisoes e projecao anual.',
    access: 'Gerente, Diretoria',
    steps: [
      { title: 'Resumo', desc: 'Cards com total de funcionarios, custo mensal, medio e provisoes' },
      { title: 'Por BU', desc: 'Custo total agrupado por business unit' },
      { title: 'Detalhamento', desc: 'Tabela com custo individual de cada funcionario' },
    ],
  },
}
