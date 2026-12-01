-- Modelos de tarefa: ao criar a tarefa do mês, os posts já vêm criados na quantidade certa
-- (ex.: 2 posts por semana + 1 Reels por semana → dezembro com 5 semanas = 10 posts + 5 Reels).
-- items: JSON [{label, format, qty, freq: 'semana' | 'mes'}]
CREATE TABLE task_templates (
  id text PRIMARY KEY NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'social',
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  items text NOT NULL DEFAULT '[]',
  active integer NOT NULL DEFAULT 1,
  created_by text NOT NULL DEFAULT '',
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
INSERT INTO task_templates (id,name,category,title,description,items,created_by,created_at,updated_at) VALUES
('modelo-padrao','Planejamento mensal · 2 posts + 1 Reels por semana','social','PLANEJAMENTO MENSAL - {MES}','Conteúdos do mês: defina o tema, o objetivo e o direcionamento de cada post.',
 '[{"label":"Post","format":"feed","qty":2,"freq":"semana"},{"label":"Reels","format":"reels","qty":1,"freq":"semana"}]','sistema',0,0);
