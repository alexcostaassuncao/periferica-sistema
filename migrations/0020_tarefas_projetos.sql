-- Tarefas de Projetos (site, e-commerce, catálogo, landing page, portal, branding) saem da Gestão.
-- Elas ficam com a categoria "projeto" e passam a ser da área de Projetos. "Material gráfico" continua na Gestão.
UPDATE tasks SET category='projeto'
WHERE category IN ('social','video_organico')
  AND upper(title) NOT LIKE '%MATERIAL GR_FICO%'
  AND (
    ' '||upper(title) LIKE '% SITE%' OR upper(title) LIKE '%WEBSITE%' OR upper(title) LIKE '%COMMERCE%'
    OR upper(title) LIKE '%LANDING%' OR upper(title) LIKE '%CAT_LOGO%' OR upper(title) LIKE '%LOJA VIRTUAL%'
    OR upper(title) LIKE '%PORTAL%' OR upper(title) LIKE '%IDENTIDADE VISUAL%' OR upper(title) LIKE '%REBRANDING%'
  );
