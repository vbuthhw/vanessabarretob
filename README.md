# Radar de vagas de cybersecurity

Site em português que coleta todos os dias vagas de cybersecurity e guarda o histórico no Netlify Blobs.

Empresas lidas por completo (no Radar, entram com todas as áreas): Anthropic e Nubank (Greenhouse) e OpenAI (Ashby).

Empresas em que o robô busca só vagas de cyber (também no Radar): Barclays, Capital One, Bank of America, Wells Fargo e Citigroup (Workday), JPMorganChase (Oracle), Microsoft e HSBC (Eightfold), Amazon, Apple, Meta, BNP Paribas, Crédit Agricole e Société Générale (sites próprios). Antes de cada acesso o robô confere o `robots.txt`; se o site proíbe ou bloqueia, a empresa aparece com o aviso e nada é contornado. Os endereços foram montados sem acesso aos sites: `npx tsx scripts/coleta-real.ts` testa todos em uma rede aberta.

## Como funciona

- `netlify/functions/agendador.mts`: roda todo dia às 9h UTC (6h em Brasília) e dispara uma coleta por empresa.
- `netlify/functions/coletar.mts`: coleta uma empresa em segundo plano (limite de 15 minutos).
- `netlify/functions/vagas.mts`: entrega os dados para a página em `public/`.
- `src/filtro.ts`: termos de inclusão e exclusão.
- `src/links.ts`: abre o link de cada vaga antes de gravar; link inválido fecha a vaga.
- `src/historico.ts`: regras de vaga nova e fechada. Uma coleta que falha não fecha vagas.
- `src/analise.ts`: lista de skills, grupos de cargos e regras do resumo. Ao mudar, aumente `VERSAO_ANALISE`.
- `src/perfil.ts`: o que cada vaga faz e exige, tirado do texto do anúncio.
- `src/portugues.ts`: regras para anúncios em português.
- `src/secoes.ts`: separa responsabilidades e requisitos do anúncio.
- `src/cargos.ts`: nome do cargo sem nível e motivos de alerta de nova carreira.
- `src/radar.ts`: aba Radar de carreiras (famílias, O*NET, temas novos e retratos semanais), sem IA.
- `src/empresas.ts`: lista de empresas.

## Comandos

- `npm run verificar`: confere os tipos e roda os testes (com dados fictícios).
- `npm run coleta:real`: consulta as APIs de verdade e mostra o resultado, sem gravar.

## Publicar na Netlify

1. Em app.netlify.com, escolha **Add new project** e importe este repositório do GitHub.
2. Mantenha as configurações sugeridas, que vêm do `netlify.toml`, e publique.
3. Nas configurações de acesso do projeto, deixe o site público. Com login obrigatório, a coleta automática também é bloqueada.
4. Abra o site: a primeira visita inicia a primeira coleta. As seguintes rodam todo dia às 6h.
