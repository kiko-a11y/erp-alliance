-- Adiciona coluna para personalizar menus visíveis por usuário
-- Armazena array de hrefs que devem ser OCULTOS para o usuário
-- Se vazio ou null, todos os menus (permitidos pela role) ficam visíveis
ALTER TABLE users ADD COLUMN IF NOT EXISTS menus_ocultos text[] DEFAULT '{}';

COMMENT ON COLUMN users.menus_ocultos IS 'Array de hrefs de menu ocultos para este usuário. Ex: {/fiscal,/dre}';
