-- Permitir cadastro publico de fornecedores (usuario anonimo)
CREATE POLICY "fornecedores_insert_anon"
  ON public.fornecedores FOR INSERT
  TO anon
  WITH CHECK (true);
