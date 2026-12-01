-- Posts da tarefa (igual aos "formulários" do eKyte): uma tarefa (ex.: Campanha Novembro) tem vários posts.
-- A ETAPA (briefing → copy → design → aprovação interna) é da tarefa; cada post tem a sua aprovação do cliente e a sua publicação.
-- format: feed | carrossel_feed | stories | carrossel_story | reels | banner | arte_grafica | banner_site
-- channels: JSON ["instagram","facebook","linkedin","google","site"]
-- approval: '' (não enviado) | aguardando | aprovado | ajustes | reprovado | cancelado
-- pub_manual: JSON {rede:{at,by}} — canais marcados como publicados à mão (sem integração ou publicados por fora)
CREATE TABLE task_posts (
  id text PRIMARY KEY NOT NULL,
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  title text NOT NULL DEFAULT '',
  format text NOT NULL DEFAULT 'feed',
  channels text NOT NULL DEFAULT '["instagram","facebook"]',
  paid integer NOT NULL DEFAULT 0,
  hide_sponsored integer NOT NULL DEFAULT 0,
  direction text NOT NULL DEFAULT '',
  caption text NOT NULL DEFAULT '',
  art_text text NOT NULL DEFAULT '',
  headline text NOT NULL DEFAULT '',
  publish_at text NOT NULL DEFAULT '',
  tags text NOT NULL DEFAULT '[]',
  approval text NOT NULL DEFAULT '',
  approval_note text NOT NULL DEFAULT '',
  approval_at integer,
  pub_manual text NOT NULL DEFAULT '{}',
  created_by text NOT NULL DEFAULT '',
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX task_posts_task ON task_posts(task_id, position);
--> statement-breakpoint
ALTER TABLE task_versions ADD COLUMN post_id text;
--> statement-breakpoint
ALTER TABLE task_refs ADD COLUMN post_id text;
--> statement-breakpoint
ALTER TABLE task_comments ADD COLUMN post_id text;
--> statement-breakpoint
ALTER TABLE task_history ADD COLUMN post_id text;
--> statement-breakpoint
ALTER TABLE publications ADD COLUMN post_id text;
--> statement-breakpoint
CREATE INDEX task_versions_post ON task_versions(post_id, version);
--> statement-breakpoint
-- Lote de aprovação agora leva POSTS (vários posts da mesma tarefa podem ir no mesmo link).
CREATE TABLE approval_batch_posts (
  batch_id text NOT NULL REFERENCES approval_batches(id) ON DELETE CASCADE,
  post_id text NOT NULL REFERENCES task_posts(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (batch_id, post_id)
);
--> statement-breakpoint
CREATE INDEX approval_batch_posts_post ON approval_batch_posts(post_id);
--> statement-breakpoint
-- Cada tarefa que já existe vira uma tarefa com 1 post (mesmo conteúdo, mesma arte, mesma aprovação).
INSERT INTO task_posts (id,task_id,position,title,format,channels,paid,caption,art_text,publish_at,approval,approval_note,created_by,created_at,updated_at)
SELECT 'p-'||id,id,0,title,
  CASE WHEN format IN ('feed','stories','reels') THEN format ELSE 'feed' END,
  CASE channels WHEN 'instagram' THEN '["instagram"]' WHEN 'facebook' THEN '["facebook"]' ELSE '["instagram","facebook"]' END,
  CASE WHEN category IN ('campanha','video_campanha') THEN 1 ELSE 0 END,
  caption,art_text,publish_date,
  CASE WHEN stage='aprovada' THEN 'aprovado' WHEN stage='cliente' THEN 'aguardando'
       WHEN client_status='ajustes' THEN 'ajustes' WHEN client_status='reprovada' THEN 'reprovado' ELSE '' END,
  client_feedback,created_by,created_at,updated_at
FROM tasks;
--> statement-breakpoint
UPDATE task_versions SET post_id='p-'||task_id WHERE post_id IS NULL;
--> statement-breakpoint
UPDATE publications SET post_id='p-'||task_id WHERE task_id IS NOT NULL AND post_id IS NULL;
--> statement-breakpoint
INSERT OR IGNORE INTO approval_batch_posts (batch_id,post_id,position) SELECT batch_id,'p-'||task_id,position FROM approval_batch_items;
