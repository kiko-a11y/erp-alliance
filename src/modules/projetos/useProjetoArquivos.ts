import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

export interface ProjetoArquivo {
  id: string
  projeto_id: string
  pasta: string
  nome: string
  url: string
  tamanho: number
  tipo: string | null
  created_by: string | null
  created_at: string
}

export function useProjetoArquivos(projetoId?: string) {
  return useQuery<ProjetoArquivo[]>({
    queryKey: ['projeto-arquivos', projetoId],
    enabled: !!projetoId,
    queryFn: async () => {
      const { data, error } = await db
        .from('projeto_arquivos')
        .select('*')
        .eq('projeto_id', projetoId)
        .order('pasta')
        .order('nome')

      if (error) throw error
      return data ?? []
    },
  })
}

export function useUploadProjetoArquivo() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({
      projetoId,
      pasta,
      file,
      userId,
    }: {
      projetoId: string
      pasta: string
      file: File
      userId: string
    }) => {
      // Sanitizar nome do arquivo (remover acentos, caracteres especiais, espaços)
      const sanitizedName = file.name
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
        .replace(/[^a-zA-Z0-9._-]/g, '_') // substitui caracteres especiais por _
        .replace(/_+/g, '_') // colapsa múltiplos _

      // Upload to Supabase Storage
      const fileName = `${projetoId}/${pasta ? pasta + '/' : ''}${Date.now()}_${sanitizedName}`
      const { error: uploadError } = await supabase.storage
        .from('projeto-arquivos')
        .upload(fileName, file, { upsert: false })

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from('projeto-arquivos')
        .getPublicUrl(fileName)

      // Insert record
      const { data, error } = await db
        .from('projeto_arquivos')
        .insert({
          projeto_id: projetoId,
          pasta,
          nome: file.name,
          url: urlData.publicUrl,
          tamanho: file.size,
          tipo: file.type || null,
          created_by: userId,
        })
        .select('*')
        .single()

      if (error) throw error
      return data as ProjetoArquivo
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-arquivos', vars.projetoId] })
    },
  })
}

export function useDeleteProjetoArquivo() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, projetoId: _pid, url }: { id: string; projetoId: string; url: string }) => {
      void _pid
      // Try to delete from storage
      try {
        const path = url.split('/projeto-arquivos/')[1]
        if (path) {
          await supabase.storage.from('projeto-arquivos').remove([decodeURIComponent(path)])
        }
      } catch {
        // não bloqueia se falhar
      }

      const { error } = await db.from('projeto_arquivos').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-arquivos', vars.projetoId] })
    },
  })
}

export function useCreatePasta() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({
      projetoId,
      pasta,
      userId,
    }: {
      projetoId: string
      pasta: string
      userId: string
    }) => {
      // Criar um registro "marcador" de pasta (arquivo vazio)
      const { data, error } = await db
        .from('projeto_arquivos')
        .insert({
          projeto_id: projetoId,
          pasta,
          nome: '.pasta',
          url: '',
          tamanho: 0,
          tipo: 'folder',
          created_by: userId,
        })
        .select('*')
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['projeto-arquivos', vars.projetoId] })
    },
  })
}
