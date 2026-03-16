// Tipo gerado automaticamente pelo Supabase CLI
// Por enquanto, placeholder que será substituído após rodar `supabase gen types`
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTable = {
  Row: Record<string, any>
  Insert: Record<string, any>
  Update: Record<string, any>
  Relationships: any[]
}

export type Database = {
  public: {
    Tables: Record<string, AnyTable>
    Views: Record<string, AnyTable>
    Functions: Record<string, any>
    Enums: Record<string, any>
    CompositeTypes: Record<string, any>
  }
}
