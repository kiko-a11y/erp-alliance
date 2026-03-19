// ============================================================
// Parser de XML de NF-e e NFS-e
// Reutilizado no módulo Fiscal, Contas a Receber e Contas a Pagar
// Suporta:
//   - NF-e 4.0 (mercadorias/produtos) — SEFAZ
//   - NFS-e ABRASF (serviços) — prefeituras (BH, etc.)
// ============================================================

// ---------- Interfaces ----------

export interface NFData {
  chave_acesso?: string
  emitente_cnpj?: string
  emitente_razao?: string
  destinatario_cnpj?: string
  valor?: number // centavos
  data_emissao?: string
  numero_nf?: string
}

export interface NFItemData {
  descricao: string
  valor: number // centavos
  quantidade: number
}

export interface NFDataExtended extends NFData {
  // Impostos
  iss_aliquota?: number // percentual (ex: 5.00)
  iss_valor?: number // centavos
  iss_retido?: boolean
  icms_valor?: number // centavos
  pis_valor?: number // centavos
  cofins_valor?: number // centavos
  irrf_valor?: number // centavos
  csll_valor?: number // centavos

  // Emitente
  municipio_emitente?: string
  uf_emitente?: string

  // Classificação
  tipo_nf?: 'servico' | 'produto' | 'misto'
  cfop?: string // CFOP principal (ex: 5102, 6102)

  // Descrição
  descricao_servico?: string
  serie?: string
  itens?: NFItemData[]

  // Líquido
  valor_liquido?: number // centavos (valor - retenções)
}

// ---------- Helpers ----------

function getTagText(parent: Element | Document, tag: string): string | undefined {
  const el = parent.querySelector(tag)
  return el?.textContent?.trim() || undefined
}

function toReais(value: string | undefined): number | undefined {
  if (!value) return undefined
  const parsed = parseFloat(value)
  if (isNaN(parsed)) return undefined
  return Math.round(parsed * 100)
}

// ---------- Parser NF-e 4.0 (mercadoria/produto) ----------

function parseNFe(doc: Document): NFDataExtended | null {
  const infNFe = doc.querySelector('infNFe')
  const chaveAcesso = infNFe?.getAttribute('Id')?.replace('NFe', '') || undefined

  const emit = doc.querySelector('emit')
  const dest = doc.querySelector('dest')
  const total = doc.querySelector('total ICMSTot')
  const ide = doc.querySelector('ide')

  const emitenteCnpj = getTagText(emit || doc, 'CNPJ')
  const emitenteRazao = getTagText(emit || doc, 'xNome')
  const destCnpj = dest ? getTagText(dest, 'CNPJ') : undefined

  const valor = toReais(getTagText(total || doc, 'vNF'))

  const dhEmi = getTagText(ide || doc, 'dhEmi')
  const dataEmissao = dhEmi ? dhEmi.split('T')[0] : undefined

  const nNF = getTagText(ide || doc, 'nNF')
  const serie = getTagText(ide || doc, 'serie')

  // Endereço do emitente
  const enderEmit = emit?.querySelector('enderEmit')
  const municipioEmitente = getTagText(enderEmit || doc, 'xMun')
  const ufEmitente = getTagText(enderEmit || doc, 'UF')

  // Impostos totais
  const icmsValor = toReais(getTagText(total || doc, 'vICMS'))
  const pisValor = toReais(getTagText(total || doc, 'vPIS'))
  const cofinsValor = toReais(getTagText(total || doc, 'vCOFINS'))

  // ISS — pode existir em NF-e se tiver serviços (tag ISSQN nos itens)
  let issValorTotal = 0
  let issAliquota: number | undefined
  let issRetido = false
  let temServico = false

  const detalhes = doc.querySelectorAll('det')
  const itens: NFItemData[] = []

  // CFOP — pegar do primeiro item
  let cfop: string | undefined

  detalhes.forEach((det) => {
    const prod = det.querySelector('prod')
    const imposto = det.querySelector('imposto')

    // Item
    if (prod) {
      const descItem = getTagText(prod, 'xProd') || ''
      const valorItem = toReais(getTagText(prod, 'vProd')) || 0
      const qtdItem = parseFloat(getTagText(prod, 'qCom') || '1') || 1
      itens.push({ descricao: descItem, valor: valorItem, quantidade: qtdItem })

      // CFOP do primeiro item
      if (!cfop) {
        cfop = getTagText(prod, 'CFOP')
      }
    }

    // ISS no item
    const issqn = imposto?.querySelector('ISSQN')
    if (issqn) {
      temServico = true
      const vISSQN = toReais(getTagText(issqn, 'vISSQN'))
      if (vISSQN) issValorTotal += vISSQN

      const aliq = getTagText(issqn, 'vAliq')
      if (aliq && !issAliquota) {
        issAliquota = parseFloat(aliq)
      }

      const indISS = getTagText(issqn, 'indISS')
      if (indISS === '1') issRetido = true // 1 = retido
    }
  })

  // Classificar tipo
  const temProduto = itens.length > 0 && !temServico
  const tipo_nf: NFDataExtended['tipo_nf'] = temServico && temProduto
    ? 'misto'
    : temServico
      ? 'servico'
      : 'produto'

  // Descrição do serviço (juntar descrições dos itens de serviço)
  const descricaoServico = itens.length > 0
    ? itens.map((i) => i.descricao).filter(Boolean).join('; ').slice(0, 500)
    : undefined

  // Retenções tributárias federais (bloco <retTrib> em ICMSTot)
  const retTrib = doc.querySelector('retTrib')
  const irrfValor = toReais(getTagText(retTrib || doc, 'vRetIR'))
  const csllValor = toReais(getTagText(retTrib || doc, 'vRetCSLL'))

  // Valor líquido
  const retencoes = (issRetido ? issValorTotal : 0) + (irrfValor || 0) + (csllValor || 0)
  const valorLiquido = valor ? valor - retencoes : undefined

  return {
    chave_acesso: chaveAcesso,
    emitente_cnpj: emitenteCnpj,
    emitente_razao: emitenteRazao,
    destinatario_cnpj: destCnpj,
    valor,
    data_emissao: dataEmissao,
    numero_nf: nNF,
    serie,
    municipio_emitente: municipioEmitente,
    uf_emitente: ufEmitente,
    tipo_nf,
    cfop,
    iss_aliquota: issAliquota,
    iss_valor: issValorTotal > 0 ? issValorTotal : undefined,
    iss_retido: issRetido,
    icms_valor: icmsValor,
    pis_valor: pisValor,
    cofins_valor: cofinsValor,
    irrf_valor: irrfValor,
    csll_valor: csllValor,
    descricao_servico: descricaoServico,
    itens: itens.length > 0 ? itens : undefined,
    valor_liquido: valorLiquido,
  }
}

// ---------- Parser NFS-e ABRASF (serviços) ----------

function parseNFSe(doc: Document): NFDataExtended | null {
  // NFS-e ABRASF tem múltiplas variações. Tratamos as mais comuns:
  // <CompNfse> → <Nfse> → <InfNfse>
  // <ConsultarNfseResposta> → <ListaNfse> → <CompNfse>

  const infNfse =
    doc.querySelector('InfNfse') ||
    doc.querySelector('Nfse') ||
    doc.querySelector('CompNfse')

  if (!infNfse) return null

  // Número da NFS-e
  const numeroNf =
    getTagText(infNfse, 'Numero') ||
    getTagText(doc, 'Numero')

  // Data de emissão
  const dataEmissaoRaw =
    getTagText(infNfse, 'DataEmissao') ||
    getTagText(doc, 'DataEmissao')
  const dataEmissao = dataEmissaoRaw ? dataEmissaoRaw.split('T')[0] : undefined

  // Competência
  // Competência (parsed but not currently used)
  // const competenciaRaw = getTagText(infNfse, 'Competencia') || getTagText(doc, 'Competencia')

  // Prestador (emitente do serviço)
  const prestador =
    doc.querySelector('PrestadorServico') ||
    doc.querySelector('Prestador') ||
    doc.querySelector('DadosPrestador')

  const emitenteCnpj =
    (prestador ? getTagText(prestador, 'Cnpj') : undefined) ||
    (prestador ? getTagText(prestador, 'CNPJ') : undefined) ||
    getTagText(doc, 'CpfCnpj Cnpj')

  const emitenteRazao =
    (prestador ? getTagText(prestador, 'RazaoSocial') : undefined) ||
    (prestador ? getTagText(prestador, 'NomeFantasia') : undefined)

  // Município do prestador
  const enderecoPrestador = prestador?.querySelector('Endereco')
  const codigoMunicipio =
    (enderecoPrestador ? getTagText(enderecoPrestador, 'CodigoMunicipio') : undefined) ||
    getTagText(doc, 'MunicipioIncidencia')
  const municipioEmitente =
    (enderecoPrestador ? getTagText(enderecoPrestador, 'Cidade') : undefined) ||
    (enderecoPrestador ? getTagText(enderecoPrestador, 'xMun') : undefined) ||
    codigoMunicipio // fallback para código IBGE
  const ufEmitente = enderecoPrestador ? getTagText(enderecoPrestador, 'Uf') || getTagText(enderecoPrestador, 'UF') : undefined

  // Tomador (destinatário / naSala)
  const tomador = doc.querySelector('TomadorServico') || doc.querySelector('Tomador')
  const destCnpj =
    (tomador ? getTagText(tomador, 'Cnpj') : undefined) ||
    (tomador ? getTagText(tomador, 'CNPJ') : undefined) ||
    getTagText(doc, 'TomadorServico CpfCnpj Cnpj')

  // Valores
  const servico = doc.querySelector('Servico') || doc.querySelector('DeclaracaoPrestacaoServico Servico')
  const valores =
    (servico ? servico.querySelector('Valores') : null) ||
    doc.querySelector('ValoresNfse') ||
    doc.querySelector('Valores')

  const valorServicos = toReais(
    (valores ? getTagText(valores, 'ValorServicos') : undefined) ||
    getTagText(doc, 'ValorServicos')
  )

  const valorLiquidoNfse = toReais(
    (valores ? getTagText(valores, 'ValorLiquidoNfse') : undefined) ||
    getTagText(doc, 'ValorLiquidoNfse')
  )

  // ISS
  const issAliquotaStr =
    (valores ? getTagText(valores, 'Aliquota') : undefined) ||
    getTagText(doc, 'Aliquota')
  let issAliquota = issAliquotaStr ? parseFloat(issAliquotaStr) : undefined
  // Algumas prefeituras enviam como decimal (0.05), outras como percentual (5.00)
  if (issAliquota && issAliquota < 1) {
    issAliquota = issAliquota * 100
  }

  const issValor = toReais(
    (valores ? getTagText(valores, 'ValorIss') : undefined) ||
    getTagText(doc, 'ValorIss')
  )

  const issRetidoRaw =
    (valores ? getTagText(valores, 'IssRetido') : undefined) ||
    getTagText(doc, 'IssRetido')
  // ABRASF: 1 = Sim (retido), 2 = Não
  const issRetido = issRetidoRaw === '1' || issRetidoRaw?.toLowerCase() === 'true'

  // PIS/COFINS
  const pisValor = toReais(
    (valores ? getTagText(valores, 'ValorPis') : undefined) ||
    getTagText(doc, 'ValorPis')
  )
  const cofinsValor = toReais(
    (valores ? getTagText(valores, 'ValorCofins') : undefined) ||
    getTagText(doc, 'ValorCofins')
  )

  // Descrição do serviço
  const descricaoServico =
    (servico ? getTagText(servico, 'Discriminacao') : undefined) ||
    getTagText(doc, 'Discriminacao') ||
    (servico ? getTagText(servico, 'xServ') : undefined)

  // Código de verificação (pode servir como chave de acesso para NFS-e)
  const codigoVerificacao =
    getTagText(infNfse, 'CodigoVerificacao') ||
    getTagText(doc, 'CodigoVerificacao')

  // IRRF e CSLL (ABRASF ValorIr, ValorCsll)
  const irrfValor = toReais(
    (valores ? getTagText(valores, 'ValorIr') : undefined) ||
    getTagText(doc, 'ValorIr')
  )
  const csllValor = toReais(
    (valores ? getTagText(valores, 'ValorCsll') : undefined) ||
    getTagText(doc, 'ValorCsll')
  )

  const valor = valorServicos || 0
  const retencoes = (issRetido && issValor ? issValor : 0) + (irrfValor || 0) + (csllValor || 0)
  const valorLiquido = valorLiquidoNfse || (valor > 0 ? valor - retencoes : undefined)

  return {
    chave_acesso: codigoVerificacao,
    emitente_cnpj: emitenteCnpj,
    emitente_razao: emitenteRazao,
    destinatario_cnpj: destCnpj,
    valor,
    data_emissao: dataEmissao,
    numero_nf: numeroNf,
    serie: undefined, // NFS-e não tem série
    municipio_emitente: municipioEmitente,
    uf_emitente: ufEmitente,
    tipo_nf: 'servico',
    iss_aliquota: issAliquota,
    iss_valor: issValor,
    iss_retido: issRetido,
    icms_valor: undefined, // NFS-e não tem ICMS
    pis_valor: pisValor,
    cofins_valor: cofinsValor,
    irrf_valor: irrfValor,
    csll_valor: csllValor,
    descricao_servico: descricaoServico?.slice(0, 1000),
    itens: descricaoServico
      ? [{ descricao: descricaoServico.slice(0, 500), valor, quantidade: 1 }]
      : undefined,
    valor_liquido: valorLiquido,
  }
}

// ---------- Parser NFS-e SPED (novo padrão nacional) ----------

function parseNFSeSPED(doc: Document): NFDataExtended | null {
  const infNFSe = doc.querySelector('infNFSe')
  if (!infNFSe) return null

  // Chave de acesso
  const chaveAcesso = infNFSe.getAttribute('Id')?.replace('NFS', '') || undefined

  // Número da NFS-e
  const numeroNf = getTagText(infNFSe, 'nNFSe')

  // Emitente
  const emit = infNFSe.querySelector('emit')
  const emitenteCnpj = getTagText(emit || doc, 'CNPJ')
  const emitenteRazao = getTagText(emit || doc, 'xNome')

  // Endereço emitente
  const enderEmit = emit?.querySelector('enderNac')
  const municipioEmitente = getTagText(infNFSe, 'xLocEmi') || undefined
  const ufEmitente = getTagText(enderEmit || doc, 'UF')

  // Tomador (quem contratou o serviço)
  const dps = infNFSe.querySelector('DPS')
  const toma = dps?.querySelector('toma')
  const destCnpj = getTagText(toma || doc, 'CNPJ')

  // Data emissão
  const dhEmi = getTagText(dps || doc, 'dhEmi')
  const dataEmissao = dhEmi ? dhEmi.split('T')[0] : undefined

  // Valores principais
  const valoresNfse = infNFSe.querySelector('valores')
  const valorBC = toReais(getTagText(valoresNfse || doc, 'vBC'))
  const valorLiquido = toReais(getTagText(valoresNfse || doc, 'vLiq'))

  // ISS
  const issAliquota = parseFloat(getTagText(valoresNfse || doc, 'pAliqAplic') || '0') || undefined
  const issValor = toReais(getTagText(valoresNfse || doc, 'vISSQN'))

  // Retenções — buscar na DPS/valores/trib
  const tribFed = dps?.querySelector('tribFed')
  const pisCofinsTrib = tribFed?.querySelector('piscofins')

  const pisValor = toReais(getTagText(pisCofinsTrib || doc, 'vPis'))
  const cofinsValor = toReais(getTagText(pisCofinsTrib || doc, 'vCofins'))
  const irrfValor = toReais(getTagText(tribFed || doc, 'vRetIRRF'))
  const csllValor = toReais(getTagText(tribFed || doc, 'vRetCSLL'))

  // Verificar se ISS é retido (tpRetISSQN: 2 = retido pelo tomador)
  const tribMun = dps?.querySelector('tribMun')
  const tpRetISSQN = getTagText(tribMun || doc, 'tpRetISSQN')
  const issRetido = tpRetISSQN === '2'

  // Total retenções do cabeçalho
  const vTotalRet = toReais(getTagText(valoresNfse || doc, 'vTotalRet'))

  // Descrição do serviço
  const serv = dps?.querySelector('serv')
  const descricaoServico = getTagText(serv || doc, 'xDescServ')

  const valor = valorBC || 0
  const retencoes = vTotalRet || ((issRetido && issValor ? issValor : 0) + (irrfValor || 0) + (csllValor || 0) + (pisValor || 0) + (cofinsValor || 0))

  // PIS/COFINS retidos? — verificar tpRetPisCofins (3 = retido pelo tomador)
  const tpRetPisCofins = getTagText(pisCofinsTrib || doc, 'tpRetPisCofins')
  const pisRetido = tpRetPisCofins === '3'

  return {
    chave_acesso: chaveAcesso,
    emitente_cnpj: emitenteCnpj,
    emitente_razao: emitenteRazao,
    destinatario_cnpj: destCnpj,
    valor,
    data_emissao: dataEmissao,
    numero_nf: numeroNf,
    serie: undefined,
    municipio_emitente: municipioEmitente,
    uf_emitente: ufEmitente,
    tipo_nf: 'servico',
    iss_aliquota: issAliquota,
    iss_valor: issValor,
    iss_retido: issRetido,
    icms_valor: undefined,
    pis_valor: pisRetido ? pisValor : undefined,
    cofins_valor: pisRetido ? cofinsValor : undefined,
    irrf_valor: irrfValor,
    csll_valor: csllValor,
    descricao_servico: descricaoServico?.slice(0, 1000),
    itens: descricaoServico
      ? [{ descricao: descricaoServico.slice(0, 500), valor, quantidade: 1 }]
      : undefined,
    valor_liquido: valorLiquido || (valor > 0 ? valor - retencoes : undefined),
  }
}

// ---------- Detector de tipo + Wrapper ----------

function detectXMLType(doc: Document): 'nfe' | 'nfse' | 'nfse-sped' | 'unknown' {
  // NF-e 4.0
  if (
    doc.querySelector('NFe') ||
    doc.querySelector('nfeProc') ||
    doc.querySelector('infNFe')
  ) {
    return 'nfe'
  }

  // NFS-e SPED (novo padrão nacional — sped.fazenda.gov.br)
  if (
    doc.querySelector('NFSe') ||
    doc.querySelector('infNFSe') ||
    doc.querySelector('DPS')
  ) {
    return 'nfse-sped'
  }

  // NFS-e ABRASF
  if (
    doc.querySelector('CompNfse') ||
    doc.querySelector('Nfse') ||
    doc.querySelector('InfNfse') ||
    doc.querySelector('ConsultarNfseResposta') ||
    doc.querySelector('EnviarLoteRpsResposta') ||
    doc.querySelector('tcCompNfse') ||
    doc.querySelector('DeclaracaoPrestacaoServico')
  ) {
    return 'nfse'
  }

  return 'unknown'
}

/**
 * Parse XML de NF-e ou NFS-e.
 * Detecta automaticamente o tipo e extrai dados completos incluindo impostos.
 */
export function parseNFeXML(xmlString: string): NFDataExtended | null {
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(xmlString, 'text/xml')

    // Verificar erros de parse
    const parseError = doc.querySelector('parsererror')
    if (parseError) return null

    const tipo = detectXMLType(doc)

    switch (tipo) {
      case 'nfe':
        return parseNFe(doc)
      case 'nfse-sped':
        return parseNFSeSPED(doc)
      case 'nfse':
        return parseNFSe(doc)
      default:
        // Tentar NF-e como fallback
        return parseNFe(doc)
    }
  } catch {
    return null
  }
}
