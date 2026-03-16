-- Permitir cadastro publico de fornecedores (usuario anonimo)
CREATE POLICY "fornecedores_insert_anon"
  ON public.fornecedores FOR INSERT
  TO anon
  WITH CHECK (true);

-- Permitir SELECT anon para verificar duplicatas por CNPJ/CPF
CREATE POLICY "fornecedores_select_anon"
  ON public.fornecedores FOR SELECT
  TO anon
  USING (true);
