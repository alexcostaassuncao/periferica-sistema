-- Lotes de aprovação: a equipe escolhe alguns conteúdos (ex.: 3 ou 4) e manda UM link para o cliente.
-- O cliente aprova, pede ajuste ou reprova cada conteúdo do lote, independente dos outros.
CREATE TABLE approval_batches (
  id text PRIMARY KEY NOT NULL,
  client_id text NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  message text NOT NULL DEFAULT '',
  created_by text NOT NULL DEFAULT '',
  created_by_name text NOT NULL DEFAULT '',
  created_at integer NOT NULL,
  expires_at integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX approval_batches_token ON approval_batches(token_hash);
--> statement-breakpoint
CREATE INDEX approval_batches_client ON approval_batches(client_id, created_at);
--> statement-breakpoint
CREATE TABLE approval_batch_items (
  batch_id text NOT NULL REFERENCES approval_batches(id) ON DELETE CASCADE,
  task_id text NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (batch_id, task_id)
);
--> statement-breakpoint
CREATE INDEX approval_batch_items_task ON approval_batch_items(task_id);
