# 📘 Manual do ERP naSala

**Versão:** 1.0 — Março 2026
**Público-alvo:** Produtores, Financeiro e Gestores da naSala

---

## Sumário

1. [Visão Geral do Sistema](#1-visão-geral-do-sistema)
2. [Acessando o Sistema](#2-acessando-o-sistema)
3. [Níveis de Acesso (Quem vê o quê)](#3-níveis-de-acesso)
4. [Dashboard Principal](#4-dashboard-principal)
5. [Meu Painel](#5-meu-painel)
6. [Cadastro de Fornecedores](#6-cadastro-de-fornecedores)
7. [Cadastro de Clientes](#7-cadastro-de-clientes)
8. [Projetos e Orçamento](#8-projetos-e-orçamento)
9. [Contas a Pagar](#9-contas-a-pagar)
10. [Fluxo de Aprovação](#10-fluxo-de-aprovação)
11. [Contas a Receber](#11-contas-a-receber)
12. [Contas Bancárias](#12-contas-bancárias)
13. [Remessas CNAB](#13-remessas-cnab)
14. [Conciliação Bancária](#14-conciliação-bancária)
15. [Fluxo de Caixa](#15-fluxo-de-caixa)
16. [DRE (Demonstração de Resultado)](#16-dre)
17. [BI Pagamentos](#17-bi-pagamentos)
18. [Fiscal / NF-e](#18-fiscal-nf-e)
19. [Lei de Incentivo](#19-lei-de-incentivo)
20. [Configurações (Diretoria)](#20-configurações)
21. [Dicas e Boas Práticas](#21-dicas-e-boas-práticas)
22. [Glossário](#22-glossário)

---

## 1. Visão Geral do Sistema

O ERP naSala é o sistema financeiro e operacional completo da empresa. Ele centraliza **todo o ciclo financeiro** — do orçamento do projeto ao pagamento conciliado no banco.

### O que o sistema faz:

| Área | O que resolve |
|------|---------------|
| **Cadastros** | Fornecedores, clientes e projetos organizados num só lugar |
| **Orçamento** | Planilha estilo Monday.com com todos os custos por projeto |
| **Contas a Pagar** | Programar, aprovar e processar pagamentos |
| **Contas a Receber** | Registrar receitas, parcelas e recebimentos |
| **Bancos** | Gerar arquivos CNAB, importar extratos, conciliar tudo |
| **Relatórios** | DRE por projeto/empresa, BI analítico, fluxo de caixa |
| **Fiscal** | Controle de NFs emitidas e recebidas |
| **Lei de Incentivo** | Gestão de captação via leis de incentivo fiscal |

### Conceito importante: Unidades de Negócio (BUs)

Cada projeto pertence a uma **BU** (unidade de negócio). As BUs são os "braços" da empresa — por exemplo, NSCO, Eventos Cidade, Complex. Praticamente tudo no sistema é filtrado por BU, então é importante escolher a BU correta ao criar projetos e registros.

---

## 2. Acessando o Sistema

### Login

1. Acesse o endereço do sistema no navegador
2. Digite seu **e-mail** e **senha**
3. Clique em **Entrar**

O sistema vai te direcionar automaticamente:
- **Produtores e financeiro** → Dashboard principal
- **Convidados** → Direto para os projetos que foram atribuídos a eles

### Menu lateral (Sidebar)

O menu fica à esquerda e se adapta ao seu nível de acesso. Só aparecem os módulos que você tem permissão para usar.

---

## 3. Níveis de Acesso

O sistema tem **5 perfis de usuário**. Cada um vê coisas diferentes:

| Perfil | Quem é | O que acessa |
|--------|--------|--------------|
| **Operacional** | Produtores, assistentes | Cadastros, Projetos, Contas a Pagar (programar), Lei de Incentivo |
| **Financeiro** | Equipe financeira | Tudo do Operacional + Contas a Receber, Bancos, Remessas, Conciliação, Fiscal |
| **Gerente** | Gerentes de BU | Tudo do Financeiro + DRE, Dashboards, BI, Templates de Orçamento. Aprova pagamentos (nível 1) |
| **Diretoria** | Diretores | Acesso total, incluindo Configurações. Aprova pagamentos (nível 2 — aprovação final) |
| **Convidado** | Parceiros externos | Só vê os projetos que foram compartilhados com ele, modo leitura |

### Na prática, o que cada um faz no dia a dia:

**Produtor (Operacional):**
- Cadastra fornecedores
- Monta o orçamento do projeto
- Programa pagamentos (contas a pagar)
- Gerencia lei de incentivo

**Financeiro:**
- Faz triagem dos pagamentos
- Gera remessas CNAB para os bancos
- Importa extratos e faz conciliação
- Registra contas a receber
- Controla NFs

**Gerente:**
- Aprova pagamentos (1º nível)
- Analisa DRE e margem dos projetos
- Usa BI para análises mais profundas

**Diretoria:**
- Aprovação final de pagamentos (2º nível)
- Configura BUs, usuários e plano de contas
- Visão consolidada de tudo

---

## 4. Dashboard Principal

**Menu:** Dashboard → **Acesso:** Gerente e Diretoria

O Dashboard é a "sala de controle" do sistema. Em uma tela, você vê os indicadores mais importantes:

### Cards no topo:
- **Receita Total** — Soma de todas as receitas no período
- **Custos Totais** — Soma de todos os custos
- **Margem Bruta** — Receita menos custos diretos (em %)
- **Margem Líquida** — O lucro real depois de todos os custos (em %)

### Gráficos e listas:
- **Margens por BU** — Qual BU está dando mais lucro?
- **Resultado Anual** — Gráfico com evolução do resultado ao longo do ano
- **Fluxo de Caixa** — Visualização do saldo projetado
- **Próximos Vencimentos** — Contas a pagar que vencem em breve (para não atrasar!)
- **Próximos Recebimentos** — Dinheiro que vai entrar
- **Projetos Ativos** — Lista dos projetos em andamento com status

### Filtro por BU:
No topo da página, há um seletor de BU. Você pode ver os dados de **todas as BUs** juntas ou filtrar para uma BU específica.

---

## 5. Meu Painel

**Menu:** Meu Painel → **Acesso:** Todos os perfis

Cada usuário tem seu painel personalizado. Aqui você vê **apenas o que é seu**:

- **Minhas Programações** — Pagamentos que você criou, com valor total e quantidade
- **Minhas Contas a Pagar** — Filtro por mês/ano para acompanhar seus pagamentos
- **Meus Itens Atribuídos** — Itens do orçamento que estão sob sua responsabilidade
- **Top Grupos de Custo** — Onde você mais está gastando (gráfico pizza)
- **Top Fornecedores** — Seus fornecedores mais usados

Isso é muito útil para o produtor acompanhar tudo que programou.

---

## 6. Cadastro de Fornecedores

**Menu:** Cadastros → Fornecedores → **Acesso:** Todos (exceto convidados)

### Funcionalidades:

**Cadastro completo:**
- Razão Social, CNPJ/CPF
- Categoria (freelancer, PJ, etc.)
- Contato (responsável, telefone, e-mail)
- Dados bancários (para pagamento)
- Status: Ativo/Inativo

**Fluxo de aprovação de fornecedor:**
1. Produtor cadastra ou fornecedor se auto-cadastra (link público)
2. Fornecedor fica com status **"Pendente"**
3. Gerente ou financeiro analisa e **aprova** ou **rejeita**
4. Só fornecedores aprovados aparecem nos formulários de pagamento

**Cadastro público (auto-cadastro):**
Existe um link especial (`/cadastro-fornecedor`) que pode ser enviado diretamente ao fornecedor. Ele preenche seus dados e já entra no sistema como "Pendente". Não precisa de login!

**Importação em lote:**
Botão "Importar" permite carregar uma planilha com vários fornecedores de uma vez.

**Busca e filtros:**
- Pesquise por nome ou CNPJ
- Filtre por categoria ou status (aprovado, pendente, todos)

---

## 7. Cadastro de Clientes

**Menu:** Cadastros → Clientes → **Acesso:** Todos (exceto convidados)

Semelhante ao módulo de Fornecedores, mas para os clientes da naSala.

**Campos:**
- Razão Social, CNPJ/CPF
- Responsável, telefone, e-mail
- Status ativo/inativo

**Recursos:**
- Busca por nome ou CNPJ
- Importação em lote via planilha
- Os clientes cadastrados aparecem nos seletores de Projetos, Contas a Receber e NFs

---

## 8. Projetos e Orçamento

**Menu:** Cadastros → Projetos → **Acesso:** Todos

Este é o **coração do sistema** para os produtores. Cada projeto representa um evento/produção.

### 8.1 Lista de Projetos

A tela principal mostra todos os projetos com:
- **Nome** do projeto
- **Cliente** vinculado
- **BU** (unidade de negócio)
- **Status:** Em Orçamento → Aprovado → Em Execução → Finalizado
- **Fechamento Operacional/Financeiro** (checkmarks indicando conclusão)
- **Valor do Orçamento** e **Valor Contratado**
- **Data do Evento**

**Filtros:**
- Por status (Em Orçamento, Aprovado, Em Execução, etc.)
- Por BU
- Busca por nome

### 8.2 Criando/Editando um Projeto

Ao criar ou editar, você preenche:
- **Nome** do projeto
- **Cliente** (seletor dos clientes cadastrados)
- **BU** (qual unidade vai executar)
- **Data do evento** (pode ter múltiplas datas)
- **Valor contratado** pelo cliente
- **Sócios** (internos e externos com % de participação)
- **Tipos de Receita** (patrocínio, contratação, lei de incentivo, etc.)

### 8.3 Planilha de Orçamento (o grande diferencial!)

Clicando em um projeto, você acessa a **planilha de orçamento estilo Monday.com**. Essa é a ferramenta principal do produtor.

**Como funciona:**

A planilha é organizada em **Grupos** e **Subgrupos** de custo (ex: "Produção Técnica" > "Sonorização", "Iluminação", etc.). Cada linha é um item de custo.

**Colunas disponíveis (19 no total):**

| Coluna | O que é |
|--------|---------|
| Item | Nome/descrição do custo |
| Fornecedor | Quem vai prestar o serviço |
| Responsável | Quem da equipe cuida deste item |
| Quantidade Orçada | Quantas unidades |
| Dias | Quantos dias de serviço |
| Valor Unitário | Preço por unidade |
| Total Orçado | Qtd × Dias × Valor Unit. (automático) |
| Quantidade Real | Quanto realmente usou |
| Dias Reais | Quantos dias realmente trabalhou |
| Valor Unit. Real | Preço real negociado |
| Total Real | Cálculo automático do realizado |
| Variação | Diferença entre orçado e real |
| Status | Orçando, Fechado ou Cancelado |
| Fixo/Variável | Tipo do custo |
| NF | Número da nota fiscal |
| Observação | Notas livres |
| Lei de Incentivo | Se é custo coberto por incentivo |
| Datas | Datas específicas do serviço |

**Recursos da planilha:**
- **Edição inline** — clique direto na célula para editar
- **Arrastar colunas** — reorganize a ordem das colunas
- **Mostrar/ocultar colunas** — cada usuário customiza o que quer ver
- **Itens sugeridos** — ao criar subgrupo, o sistema sugere itens do template
- **Totalização automática** — o rodapé mostra totais por grupo e geral
- **Exportar para Excel** — botão de download da planilha completa

**Dica para produtores:** Comece preenchendo a coluna "Orçado" para montar o budget. Conforme o projeto evolui, preencha as colunas "Real" para acompanhar a execução.

### 8.4 Templates de Orçamento

**Menu:** Gestão → Templates Orçamento → **Acesso:** Gerente e Diretoria

Os templates definem quais **itens de custo** aparecem como sugestão quando o produtor está montando a planilha. Eles são organizados por tipo de BU (NSCO, Eventos Cidade).

---

## 9. Contas a Pagar

**Menu:** Financeiro → Contas a Pagar → **Acesso:** Todos (exceto convidados)

Este módulo gerencia **todo o ciclo de um pagamento**, do pedido até a baixa.

### 9.1 Programando um Pagamento (o que o Produtor faz)

1. Clique em **"+ Nova Conta"**
2. Preencha os campos:

| Campo | O que preencher |
|-------|----------------|
| **Fornecedor** | Selecione da lista (precisa estar aprovado) |
| **Projeto** | A qual projeto esse custo pertence |
| **BU** | Preenchido automaticamente pelo projeto |
| **Subgrupo de Custo** | Categoria do gasto (ex: Sonorização, Catering) |
| **Descrição** | Detalhe do que está sendo pago |
| **Quantidade e Valor Unitário** | O sistema calcula o total |
| **Data de Vencimento** | Quando o boleto vence |
| **Data de Pagamento Desejada** | Quando você quer que o financeiro pague |
| **Forma de Pagamento** | Boleto, TED, PIX, GPS, DARF ou Concessionária |
| **Dados bancários** | Se for TED/PIX, preencher banco/agência/conta |
| **NF** | Anexar a nota fiscal (upload de arquivo) |
| **Observação** | Notas para o financeiro/aprovador |

3. Clique em **Salvar**
4. O pagamento entra com status **"Pendente"** e vai para aprovação

**Pagamentos recorrentes:**
Ao criar, você pode marcar como **recorrente** (mensal, quinzenal ou semanal). O sistema cria automaticamente os próximos pagamentos.

### 9.2 Abas da tela de Contas a Pagar

| Aba | O que mostra |
|-----|-------------|
| **Pendentes** | Aguardando aprovação |
| **Aprovadas** | Aprovadas e prontas para processamento |
| **Processadas** | Já incluídas em remessa CNAB ou pagas |
| **Todas** | Visão completa sem filtro de status |

### 9.3 Filtros disponíveis

- **Busca** por número, descrição, fornecedor ou NF
- **BU** — filtrar por unidade de negócio
- **Projeto** — filtrar por projeto específico
- **Período** — data início e fim
- **Triagem** — ver só os itens marcados para processamento

### 9.4 Triagem (Financeiro)

O financeiro usa o ícone de **estrela** para marcar quais pagamentos serão processados naquela semana. Itens triados ficam com uma borda dourada para destaque visual.

### 9.5 Cards de resumo

No topo da página, cards mostram totais por BU, por projeto e por cliente.

### 9.6 Exportar para Excel

Botão no topo exporta toda a lista filtrada em formato XLSX com formatação.

### 9.7 Programar pelo celular

Existe uma tela especial em `/programar` otimizada para celular, onde o produtor pode programar pagamentos de forma rápida sem o menu lateral.

---

## 10. Fluxo de Aprovação

**Acesso:** Gerente (nível 1) e Diretoria (nível 2)

O sistema usa **aprovação em 2 níveis** para garantir controle financeiro.

### Como funciona:

```
Produtor programa → Gerente aprova (nível 1) → Diretoria aprova (nível 2) → Financeiro processa
```

**Passo a passo:**

1. **Produtor** cria o pagamento → Status: `Pendente`
2. **Gerente** vê na aba "Pendentes", revisa e:
   - ✅ **Aprova** → Status muda para `Aprovado Gerente`
   - ❌ **Rejeita** → Volta para o produtor com justificativa
   - ↩️ **Devolve** → Pede correções ao produtor
3. **Diretoria** vê os itens aprovados pelo gerente e:
   - ✅ **Aprova** → Status muda para `Aprovado Diretoria` (pronto para pagar!)
   - ❌ **Rejeita** ou ↩️ **Devolve**

**Aprovação em lote:**
Tanto o gerente quanto a diretoria podem selecionar vários itens com checkboxes e aprovar todos de uma vez.

**Rejeição com justificativa:**
Ao rejeitar, abre um modal pedindo o motivo. Isso fica registrado no histórico.

---

## 11. Contas a Receber

**Menu:** Financeiro → Contas a Receber → **Acesso:** Financeiro, Gerente, Diretoria

Aqui o financeiro controla **todo o dinheiro que a empresa tem para receber**.

### Status do ciclo:

```
A Faturar → Faturado → A Receber → Recebido → Conciliado
```

### Criando uma conta a receber:

| Campo | O que é |
|-------|---------|
| **Cliente** | Quem vai pagar |
| **Projeto** | A qual projeto pertence essa receita |
| **BU** | Unidade de negócio |
| **Tipo de Receita** | Patrocínio, Contratação, Lei de Incentivo, etc. |
| **Descrição** | Detalhamento |
| **Valor** | Quanto vai receber |
| **Data Prevista** | Quando espera receber |
| **Número NF** | Se já faturou, qual a NF |
| **Parcela** | Se é parcelado (1/3, 2/3, etc.) |

### Recebimentos parciais

Clicando em uma conta a receber, é possível registrar **recebimentos parciais**. Por exemplo, se o cliente paga 50% agora e 50% depois, cada entrada é registrada separadamente com data e forma de recebimento.

### Filtros:
- Por status (A Faturar, Faturado, A Receber, Recebido, Inadimplente)
- Por cliente, BU, projeto
- Por período
- Busca por texto

### Cards de resumo:
- **Total Geral** — Soma de todas as contas
- **Vencido** — O que já passou da data e não foi recebido (inadimplente)
- **A Vencer** — O que ainda vai vencer

### Exportar:
Botão para download em XLSX.

---

## 12. Contas Bancárias

**Menu:** Financeiro → Contas Bancárias → **Acesso:** Financeiro, Gerente, Diretoria

Cadastro das contas bancárias da empresa. Essas contas são usadas em:
- Contas a Pagar (conta de origem do pagamento)
- Remessas CNAB (qual banco gerar o arquivo)
- Conciliação Bancária (vincular o extrato à conta)

### Campos:
- **Nome** da conta (ex: "Santander Principal")
- **Banco** (código + nome)
- **Agência e Conta**
- **Tipo:** Corrente ou Poupança
- **PIX:** CPF, CNPJ, E-mail, Telefone ou Chave Aleatória
- **Status:** Ativa ou Inativa

---

## 13. Remessas CNAB

**Menu:** Processamento → Remessas CNAB → **Acesso:** Financeiro, Gerente, Diretoria

O CNAB 240 é o **formato padrão** que os bancos usam para processar pagamentos em lote. Em vez de pagar um a um no internet banking, você gera um arquivo e envia ao banco.

### 3 abas:

#### Aba "Gerar Remessa"
1. Selecione o **banco** (Santander, Bradesco ou Caixa)
2. Selecione a **conta bancária** de origem
3. O sistema mostra todos os pagamentos **aprovados** e prontos
4. Marque os que deseja incluir na remessa
5. Clique em **"Gerar Arquivo"**
6. O sistema gera o arquivo `.REM` no formato CNAB 240
7. Baixe o arquivo e envie pelo internet banking do banco

Cada pagamento recebe um **"Nosso Número"** único que serve para rastrear no retorno.

#### Aba "Remessas"
Lista de todas as remessas já geradas:
- Data de geração
- Banco
- Quantidade de registros
- Valor total
- Status: Gerada, Enviada ou Processada
- Quem gerou
- Botão para baixar o arquivo novamente

#### Aba "Retornos"
Quando o banco processa a remessa, ele devolve um **arquivo de retorno**:
1. Clique em **"Importar Retorno"**
2. Faça upload do arquivo `.RET` que o banco devolveu
3. O sistema lê automaticamente e atualiza o status de cada pagamento
4. Pagamentos confirmados ficam como **"Pago"**
5. Erros são sinalizados para tratamento manual

---

## 14. Conciliação Bancária

**Menu:** Processamento → Conciliação → **Acesso:** Financeiro, Gerente, Diretoria

A conciliação é o processo de **bater o extrato bancário com os registros do sistema**. Garante que tudo que aparece no banco está registrado e vice-versa.

### 3 abas:

#### Aba "Importar Extrato"
1. Selecione a **conta bancária**
2. Faça upload do arquivo de extrato (formato **OFX** ou **CSV**)
3. O sistema lê automaticamente todas as movimentações
4. Define o período e saldos inicial/final

#### Aba "Conciliar"
Esta é a tela principal de trabalho:

- **Lado esquerdo:** Lançamentos do extrato bancário que ainda não foram conciliados
- **Lado direito:** Contas a Pagar e Contas a Receber do sistema

**Como conciliar:**
1. Encontre um lançamento no extrato (ex: "TED para Fornecedor X — R$ 5.000")
2. Encontre a conta a pagar correspondente no sistema
3. Clique para **vincular** os dois
4. O status muda para **"Conciliado"**

**Match automático:** O sistema tenta casar automaticamente pelo valor e data. Quando encontra, sugere o vínculo.

**Ignorar:** Se um lançamento no extrato não tem correspondente no sistema (ex: tarifa bancária), você pode marcar como **"Ignorado"** com uma observação.

#### Aba "Histórico"
Lista de todos os extratos já importados, com detalhes de cada importação.

---

## 15. Fluxo de Caixa

**Menu:** Financeiro → Fluxo de Caixa → **Acesso:** Financeiro, Gerente, Diretoria

O Fluxo de Caixa mostra a **projeção de dinheiro entrando e saindo** ao longo do tempo.

### Períodos pré-configurados:
- Esta Semana
- Este Mês
- Próximos 30 dias
- Próximos 90 dias
- Trimestre Atual

### Agrupamento:
- **Semanal** — consolidado por semana
- **Mensal** — consolidado por mês

### Visualizações:

**Cards de resumo:**
- Saldo Inicial
- Total de Entradas (contas a receber)
- Total de Saídas (contas a pagar)
- Saldo Final (projetado)

**Timeline visual:** Gráfico mostrando a evolução do saldo ao longo do período.

**Tabela detalhada:** Linha a linha, todas as movimentações previstas com:
- Data
- Tipo (entrada/saída)
- Descrição
- Valor
- Saldo acumulado

### Filtro por BU:
Veja o fluxo de caixa consolidado ou por BU específica.

---

## 16. DRE

**Menu:** Relatórios → DRE → **Acesso:** Gerente, Diretoria

O DRE (Demonstração do Resultado do Exercício) mostra o **resultado financeiro** — quanto entrou, quanto saiu e quanto sobrou.

### 3 visões:

#### Por Projeto
Selecione um projeto e veja:
- **Receitas** (total contratado + captações)
- **Custos Variáveis** (diretos do projeto)
- **Custos Fixos** (overhead alocado)
- **Margem Bruta** (receita - custos diretos)
- **Margem Líquida** (resultado final)

Ideal para o gerente avaliar se um projeto está dando lucro.

#### Empresa (Consolidado)
Todos os projetos somados, com visão da empresa inteira:
- Total de receitas
- Total de custos
- Resultado consolidado
- EBITDA

#### Comparativo
Coloque **projetos lado a lado** para comparar performance:
- Qual projeto tem melhor margem?
- Onde estamos gastando mais?
- Análise de variação entre projetos

---

## 17. BI Pagamentos

**Menu:** Relatórios → BI Pagamentos → **Acesso:** Gerente, Diretoria

Uma ferramenta de **análise multidimensional** dos pagamentos. Permite cruzar dados de diversas formas.

### Dimensões disponíveis:
- BU
- Cliente
- Projeto
- Fornecedor (com CNPJ)
- Grupo e Subgrupo de Custo
- Mês e Ano
- Quem programou o pagamento

### Funcionalidades:
- **Ordenar** por qualquer coluna (clique no cabeçalho)
- **Filtrar** por fornecedor, projeto, BU, grupo, cliente, período
- **Mostrar/ocultar colunas** — personalize a visão
- **Exportar XLSX** — leve os dados para o Excel

### Métricas:
- Valor total gasto
- Quantidade de transações
- Breakdown por qualquer dimensão

**Exemplo de uso:** "Quero ver quanto gastei com sonorização (subgrupo) no projeto X nos últimos 3 meses." — Basta filtrar por projeto, subgrupo e período.

---

## 18. Fiscal / NF-e

**Menu:** Gestão → Fiscal / NF-e → **Acesso:** Financeiro, Gerente, Diretoria

Controle centralizado de todas as notas fiscais da empresa.

### 2 abas:

#### NFs Emitidas (notas que a naSala emitiu)
- **Tipo:** NFS-e (serviço) ou NF-e (mercadoria)
- **Campos:** Número NF, Série, Competência, Cliente, Projeto, BU, Data Emissão, Valor
- **Arquivos:** Upload de PDF e XML da nota
- **Status:** Emitida ou Cancelada
- **Filtros:** Por competência (mês/ano), BU, busca

#### NFs Recebidas (notas que fornecedores enviaram para nós)
- **Vínculo:** Ligada a uma conta a pagar
- **Campos:** Chave de Acesso, Número NF, Série, CNPJ e Razão Social do emitente
- **Status:** Pendente, Validada, Rejeitada
- **Arquivos:** Upload de PDF e XML
- **Filtros:** Por competência, BU, busca

### Cards de resumo:
- Total de NFs emitidas/recebidas no período
- Valor total por tipo
- Contagem por status

---

## 19. Lei de Incentivo

**Menu:** Cadastros → Lei de Incentivo → **Acesso:** Todos (exceto convidados)

Módulo para gestão de **captação via leis de incentivo fiscal** (Lei Rouanet, ProAC, etc.).

### 3 seções:

#### Projetos de Lei
Cada projeto de lei de incentivo tem:

| Campo | O que é |
|-------|---------|
| **Nome** | Nome do projeto cultural/esportivo |
| **Proponente** | Quem propôs (ex: associação, instituto) |
| **Projeto vinculado** | Qual projeto da naSala está associado |
| **BU** | Unidade de negócio |
| **Modalidade** | IR (Imposto de Renda) ou ICMS |
| **Número CA** | Número do Certificado de Aprovação |
| **Valor Inscrito** | Quanto foi aprovado para captar |
| **Status** | Inscrito → Aprovado → Prestação de Contas → Finalizado |

**Arquivos vinculados:**
- Planilha orçamentária
- PDF do projeto
- Prestação de contas

#### Proponentes
Cadastro das entidades que propõem projetos de lei:
- Nome
- CNPJ
- Contato (responsável, telefone, e-mail)
- Status ativo/inativo

#### Patrocinadores
Cadastro das empresas que patrocinam via incentivo:
- Razão Social
- CNPJ
- Contato
- Vínculo com cliente do sistema (para gerar conta a receber automaticamente)

### Alocação de Incentivo

A grande funcionalidade: quando um patrocinador aloca recurso a um projeto de lei, o sistema **automaticamente cria uma conta a receber** no projeto vinculado e atualiza a receita do tipo "Lei de Incentivo".

**Fluxo:**
1. Cadastre o projeto de lei vinculado a um projeto da naSala
2. Cadastre o patrocinador
3. Crie uma **alocação** (patrocinador → projeto de lei → valor)
4. O sistema cria automaticamente:
   - Uma **conta a receber** no projeto
   - Atualiza o **valor previsto** da receita "Lei de Incentivo"

---

## 20. Configurações

**Menu:** Gestão → Configurações → **Acesso:** Somente Diretoria

Painel administrativo do sistema.

### 5 abas:

#### Unidades de Negócio
- Criar/editar BUs
- Campos: Nome, Tipo (NSCO, Eventos Cidade, Complex), CNPJ, Cidade
- Ativar/desativar BUs

#### Usuários
- Criar novos usuários
- Definir o **perfil de acesso** (Operacional, Financeiro, Gerente, Diretoria)
- Ativar/desativar usuários
- Gerenciar e-mails

#### Plano de Contas
- Estrutura contábil da empresa
- Tipos: Despesa e Receita
- Código, Nome, Grupo, Ordem
- Importação via planilha
- Ativar/desativar contas

#### Centros de Custo
Gerencia a **hierarquia de grupos e subgrupos** que aparece na planilha de orçamento.

**Dois modos:**

**Templates (Globais):**
- Define a estrutura padrão por tipo de BU (NSCO, Eventos Cidade)
- Todo projeto novo herda automaticamente essa estrutura
- Adicionar/editar/excluir grupos e subgrupos

**Por Projeto:**
- Ajuste fino dos centros de custo de um projeto específico
- Selecione BU → Projeto → veja e edite os grupos/subgrupos daquele projeto
- Útil quando um projeto tem necessidades diferentes do template padrão

#### Geral
- Configurações gerais do sistema
- Preferências padrão

---

## 21. Dicas e Boas Práticas

### Para Produtores:

1. **Sempre cadastre o fornecedor antes** de programar o pagamento. Sem fornecedor aprovado, não dá para criar a conta a pagar.

2. **Use a planilha de orçamento** como ferramenta principal. Preencha o orçado no início e vá atualizando o realizado conforme o projeto avança.

3. **Programe pagamentos com antecedência.** O fluxo de aprovação leva tempo — gerente e diretoria precisam aprovar antes do financeiro processar.

4. **Preencha a data de pagamento desejada** corretamente. O financeiro usa essa data para organizar a remessa.

5. **Anexe sempre a NF** ao programar pagamento. Isso agiliza a aprovação.

6. **Use o Meu Painel** para acompanhar tudo que você programou e os itens atribuídos a você.

### Para o Financeiro:

1. **Faça a triagem semanal** — marque com a estrela os pagamentos que serão processados naquela semana.

2. **Importe extratos regularmente** para manter a conciliação em dia.

3. **Use o Fluxo de Caixa** para prever necessidades — se o saldo vai ficar negativo em 2 semanas, comunique a diretoria.

4. **Registre recebimentos parciais** — não espere o valor total chegar para dar baixa.

5. **Mantenha as NFs organizadas** — emitidas e recebidas devem estar no sistema com PDF e XML.

### Para Gerentes e Diretoria:

1. **Revise aprovações diariamente** — pagamentos parados na fila atrasam fornecedores.

2. **Use o DRE Comparativo** para identificar projetos problemáticos rapidamente.

3. **O Dashboard é seu ponto de partida** — os cards de "Próximos Vencimentos" e margens por BU dão o panorama rápido.

4. **Mantenha os templates de orçamento atualizados** — isso garante consistência entre projetos.

---

## 22. Glossário

| Termo | Significado |
|-------|-------------|
| **BU** | Business Unit — Unidade de Negócio (NSCO, Eventos Cidade, etc.) |
| **CNAB 240** | Formato padrão de arquivo bancário para pagamentos em lote |
| **Conciliação** | Processo de bater extrato bancário com registros do sistema |
| **DRE** | Demonstração do Resultado do Exercício — relatório de lucros e perdas |
| **Margem Bruta** | Receita menos custos diretos |
| **Margem Líquida** | Lucro final após todos os custos |
| **NF-e / NFS-e** | Nota Fiscal Eletrônica (mercadoria) / de Serviço |
| **OFX** | Open Financial Exchange — formato de extrato bancário |
| **Remessa** | Arquivo enviado ao banco para processar pagamentos |
| **Retorno** | Arquivo que o banco devolve confirmando os pagamentos |
| **RLS** | Row Level Security — segurança que garante que cada usuário só vê o que deve |
| **Triagem** | Processo do financeiro de selecionar pagamentos para a semana |
| **Centavos** | Todos os valores no banco são em centavos (R$ 100,00 = 10000) |
| **Proponente** | Entidade que propõe projetos de lei de incentivo |
| **Patrocinador** | Empresa que destina recursos via lei de incentivo |
| **Alocação** | Vínculo entre patrocinador e projeto de lei com valor definido |

---

## Resumo Visual — Fluxo Completo de um Projeto

```
1. INÍCIO
   Diretoria cria a BU e configura templates
   ↓
2. CADASTROS
   Produtor cadastra fornecedores e clientes
   ↓
3. PROJETO
   Produtor cria o projeto, vincula cliente e BU
   ↓
4. ORÇAMENTO
   Produtor monta a planilha de custos (orçado)
   ↓
5. EXECUÇÃO
   Produtor programa pagamentos (Contas a Pagar)
   ↓
6. APROVAÇÃO
   Gerente aprova (nível 1) → Diretoria aprova (nível 2)
   ↓
7. PROCESSAMENTO
   Financeiro faz triagem → gera remessa CNAB → envia ao banco
   ↓
8. RETORNO
   Banco devolve retorno → sistema atualiza status → "Pago"
   ↓
9. CONCILIAÇÃO
   Financeiro importa extrato → concilia com registros do sistema
   ↓
10. RECEITA
    Financeiro registra contas a receber → recebimentos → concilia
    ↓
11. RESULTADO
    Gerente/Diretoria analisa DRE, Dashboard, BI
    ↓
12. FECHAMENTO
    Projeto marcado como Finalizado (operacional + financeiro)
```

---

**Fim do Manual — Versão 1.0**

Dúvidas? Consulte seu gerente ou a equipe de TI.
