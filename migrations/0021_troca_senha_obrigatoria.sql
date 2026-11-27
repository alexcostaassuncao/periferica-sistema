-- Senha provisória (criada pelo administrador ou pela importação da equipe): a pessoa troca no primeiro acesso.
ALTER TABLE users ADD COLUMN must_change_password integer NOT NULL DEFAULT 0;
