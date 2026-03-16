import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import {
  fetchSymplaEvents,
  fetchSymplaParticipants,
  fetchSymplaOrders,
  extractCustomField,
  normalizeCPF,
  normalizeSexo,
  parseTicketPrice,
} from './symplaApi'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ============================================================
// Helpers
// ============================================================

function parseDateStr(str: string): string | null {
  if (!str) return null
  // Try DD/MM/YYYY (Brazilian format)
  const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`
  // Try YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str
  return null
}

// ============================================================
// Config hooks
// ============================================================

export function useSymplaConfigs(buId?: string) {
  return useQuery({
    queryKey: ['sympla-configs', buId],
    queryFn: async () => {
      let query = db
        .from('sympla_config')
        .select('*, business_units(nome)')
        .eq('ativo', true)
        .order('created_at', { ascending: false })

      if (buId) {
        query = query.eq('bu_id', buId)
      }

      const { data, error } = await query
      if (error) throw error
      return data as any[]
    },
  })
}

export function useCreateSymplaConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (config: Record<string, any>) => {
      const { data, error } = await db
        .from('sympla_config')
        .insert(config)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sympla-configs'] })
      toast.success('Configuracao Sympla criada com sucesso')
    },
    onError: (err: Error) => {
      toast.error(`Erro ao criar configuracao: ${err.message}`)
    },
  })
}

export function useDeleteSymplaConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db
        .from('sympla_config')
        .update({ ativo: false })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sympla-configs'] })
      toast.success('Configuracao removida')
    },
    onError: (err: Error) => {
      toast.error(`Erro ao remover configuracao: ${err.message}`)
    },
  })
}

// ============================================================
// Eventos hooks
// ============================================================

export function useSymplaEventos(configId?: string) {
  return useQuery({
    queryKey: ['sympla-eventos', configId],
    queryFn: async () => {
      let query = db
        .from('sympla_eventos')
        .select('*, business_units(nome)')
        .order('start_date', { ascending: false })

      if (configId) {
        query = query.eq('config_id', configId)
      }

      const { data, error } = await query
      if (error) throw error
      return data as any[]
    },
    enabled: !!configId,
  })
}

export function useAllSymplaEventos() {
  return useQuery({
    queryKey: ['sympla-eventos-all'],
    queryFn: async () => {
      const { data, error } = await db
        .from('sympla_eventos')
        .select('id, nome, start_date')
        .order('start_date', { ascending: false })
      if (error) throw error
      return data as any[]
    },
  })
}

export function useSyncEventos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      configId,
      sToken,
      buId,
    }: {
      configId: string
      sToken: string
      buId: string
    }) => {
      const events = await fetchSymplaEvents(sToken)

      for (const event of events) {
        const { error } = await db
          .from('sympla_eventos')
          .upsert(
            {
              sympla_event_id: event.id,
              bu_id: buId,
              config_id: configId,
              nome: event.name || event.title || 'Sem nome',
              start_date: event.start_date,
              end_date: event.end_date,
              location: event.address?.name || event.location?.name || null,
              url: event.url,
              image: event.image,
              status: event.published ? 'publicado' : 'rascunho',
            },
            { onConflict: 'sympla_event_id' }
          )
        if (error) throw error
      }

      const { error: updateError } = await db
        .from('sympla_config')
        .update({ last_sync_at: new Date().toISOString() })
        .eq('id', configId)
      if (updateError) throw updateError

      queryClient.invalidateQueries({ queryKey: ['sympla-eventos'] })
      queryClient.invalidateQueries({ queryKey: ['sympla-configs'] })

      return events.length
    },
    onSuccess: (count) => {
      toast.success(`${count} evento(s) sincronizado(s) com sucesso`)
    },
    onError: (err: Error) => {
      toast.error(`Erro ao sincronizar eventos: ${err.message}`)
    },
  })
}

// ============================================================
// Importacao hooks
// ============================================================

export function useImportacoes(eventoId?: string) {
  return useQuery({
    queryKey: ['sympla-importacoes', eventoId],
    queryFn: async () => {
      let query = db
        .from('sympla_importacoes')
        .select('*, sympla_eventos(nome)')
        .order('created_at', { ascending: false })

      if (eventoId) {
        query = query.eq('sympla_evento_id', eventoId)
      }

      const { data, error } = await query
      if (error) throw error
      return data as any[]
    },
    enabled: !!eventoId || eventoId === undefined,
  })
}

export function useAllImportacoes() {
  return useQuery({
    queryKey: ['sympla-importacoes-all'],
    queryFn: async () => {
      const { data, error } = await db
        .from('sympla_importacoes')
        .select('*, sympla_eventos(nome)')
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return data as any[]
    },
  })
}

// ============================================================
// Import participantes mutation
// ============================================================

export function useImportarParticipantes() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      eventoInternoId,
      symplaEventId,
      sToken,
      userId,
      onProgress,
    }: {
      eventoInternoId: string
      symplaEventId: string
      sToken: string
      userId: string
      onProgress?: (fetched: number, total: number) => void
    }) => {
      // 1. Create importacao record
      const { data: importacao, error: importError } = await db
        .from('sympla_importacoes')
        .insert({
          sympla_evento_id: eventoInternoId,
          importado_por: userId,
          status: 'em_andamento',
        })
        .select()
        .single()
      if (importError) throw importError

      const importacaoId = importacao.id
      let novos = 0
      let atualizados = 0
      let ignorados = 0

      try {
        // 2. Fetch orders first to get buyer names/emails
        const orders = await fetchSymplaOrders(sToken, symplaEventId)
        const orderMap = new Map<string, { name: string; email: string }>()
        for (const order of orders) {
          const name = `${order.buyer_first_name || ''} ${order.buyer_last_name || ''}`.trim()
          orderMap.set(order.id, {
            name: name || 'Participante',
            email: order.buyer_email || '',
          })
        }

        // 3. Fetch participants from Sympla API
        const participants = await fetchSymplaParticipants(sToken, symplaEventId, onProgress)

        // 4. Process in batches of 50
        for (let i = 0; i < participants.length; i += 50) {
          const batch = participants.slice(i, i + 50)

          const publicoMap: Map<string, any> = new Map()
          const participantsByCpf: Map<string, typeof batch[number][]> = new Map()

          for (const p of batch) {
            // a. Extract CPF from custom_form or invoice
            const cpfRaw = extractCustomField(p, 'cpf')
            if (!cpfRaw) {
              ignorados++
              continue
            }
            const cpf = normalizeCPF(cpfRaw)
            if (!cpf) {
              ignorados++
              continue
            }

            // b. Get name/email from order
            const orderInfo = orderMap.get(p.order_id)
            const nome = orderInfo?.name || 'Participante'
            const email = orderInfo?.email || null

            // c. Extract telefone from custom_form
            const telefone = extractCustomField(p, 'telefone') || extractCustomField(p, 'celular') || null

            // d. Extract data_nascimento from custom_form
            const nascimentoRaw = extractCustomField(p, 'nascimento') || extractCustomField(p, 'data de nascimento') || ''
            const data_nascimento = parseDateStr(nascimentoRaw)

            // e. Extract and normalize sexo from custom_form
            const sexoRaw = extractCustomField(p, 'sexo') || extractCustomField(p, 'genero') || extractCustomField(p, 'gênero') || ''
            const sexo = sexoRaw ? normalizeSexo(sexoRaw) : null

            // Deduplicate by CPF (same person can have multiple tickets)
            if (!publicoMap.has(cpf)) {
              publicoMap.set(cpf, { cpf, nome, email, telefone, data_nascimento, sexo })
            }

            // Track all participants for this CPF (for ingressos)
            if (!participantsByCpf.has(cpf)) {
              participantsByCpf.set(cpf, [])
            }
            participantsByCpf.get(cpf)!.push(p)
          }

          const publicoBatch = Array.from(publicoMap.values())

          if (publicoBatch.length === 0) continue

          // f. Upsert publico batch and get IDs
          const { data: publicoRows, error: publicoError } = await db
            .from('publico')
            .upsert(publicoBatch, { onConflict: 'cpf' })
            .select('id, cpf')
          if (publicoError) throw publicoError

          // g. Build and upsert ingressos (one CPF can have multiple tickets)
          const ingressosBatch: any[] = []

          for (const row of (publicoRows || [])) {
            const cpfParticipants = participantsByCpf.get(row.cpf)
            if (!cpfParticipants) continue

            for (const participant of cpfParticipants) {
              ingressosBatch.push({
                publico_id: row.id,
                sympla_evento_id: eventoInternoId,
                sympla_participant_id: participant.id,
                ticket_name: participant.ticket_name,
                ticket_price: parseTicketPrice(participant.ticket_sale_price),
                order_status: participant.order_status,
                order_date: participant.order_date,
                checkin: participant.checkin?.check_in || false,
                checkin_date: participant.checkin?.check_in_date || null,
              })
            }
          }

          if (ingressosBatch.length > 0) {
            const { error: ingressoError } = await db
              .from('publico_ingressos')
              .upsert(ingressosBatch, { onConflict: 'sympla_participant_id' })
            if (ingressoError) throw ingressoError
          }

          atualizados += (publicoRows || []).length
        }

        const totalProcessed = atualizados
        novos = totalProcessed
        atualizados = 0

        const total = participants.length

        // 5. Update importacao record
        const { error: finishError } = await db
          .from('sympla_importacoes')
          .update({
            status: 'concluido',
            total_participantes: total,
            total_novos: novos,
            total_atualizados: atualizados,
            finished_at: new Date().toISOString(),
          })
          .eq('id', importacaoId)
        if (finishError) throw finishError

        // 6. Update evento total_participantes
        const { count: participantCount } = await db
          .from('publico_ingressos')
          .select('*', { count: 'exact', head: true })
          .eq('sympla_evento_id', eventoInternoId)

        await db
          .from('sympla_eventos')
          .update({ total_participantes: participantCount || 0 })
          .eq('id', eventoInternoId)

        return { total, novos, atualizados, ignorados }
      } catch (err: any) {
        // 7. On error, update importacao
        await db
          .from('sympla_importacoes')
          .update({
            status: 'erro',
            erro_mensagem: err.message || 'Erro desconhecido',
            finished_at: new Date().toISOString(),
          })
          .eq('id', importacaoId)

        throw err
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['sympla-importacoes'] })
      queryClient.invalidateQueries({ queryKey: ['sympla-eventos'] })
      queryClient.invalidateQueries({ queryKey: ['crm-publico'] })
      toast.success(
        `Importacao concluida: ${result.total} participantes (${result.novos} novos, ${result.atualizados} atualizados, ${result.ignorados} ignorados)`
      )
    },
    onError: (err: Error) => {
      queryClient.invalidateQueries({ queryKey: ['sympla-importacoes'] })
      toast.error(`Erro na importacao: ${err.message}`)
    },
  })
}
