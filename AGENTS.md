# Diretrizes Operacionais — `weth_icons` (WETH Icon Studio)

Este arquivo define as regras locais de governança e descoberta de agentes para o projeto **WETH Icon Studio** no Google Gemini / Antigravity.

---

## 1. Contexto e Stack do Projeto

- **Propósito:** Estúdio oficial de criação, busca, preview e exportação/vetorização de ícones Material Symbols para o ecossistema WETH (`viewBox 50x50` SVG e `128x128` PNG).
- **Stack:** Frontend estático vanilla (**HTML5**, **CSS3** + Milligram CSS, **JavaScript** ES6+ sem bundler/framework) e utilitário **Python 3** (`scripts/sync_catalog.py`) para sincronização do catálogo (`js/material_icons_catalog.js`).
- **Estrutura Principal:**
  - `index.html` — Interface do estúdio (sidebar de categorias, grid de ícones, inspector lateral).
  - `css/style.css` e `css/milligram.min.css` — Estilização e layout.
  - `js/weth_icon.js` — Classe `WETH_ICON` e lógica de renderização/exportação SVG/PNG.
  - `js/material_icons_catalog.js` — Catálogo gerado de ícones e sinônimos PT-BR.
  - `scripts/sync_catalog.py` — Script de atualização do catálogo a partir da API oficial do Google Fonts / Material Design.

---

## 2. Coordenação Inteligente e Skills WETH

Consulte e aplique a coordenação canônica disponível em `.agents/skills/weth-agent-coordination/SKILL.md` (vinculada a `/home/arcanus/Workspace/skills/gemini/weth-agent-coordination/SKILL.md`).

- **Skills Tier 1 disponíveis localmente em `.agents/skills/`:**
  - `weth-agent-coordination` (coordenação central WETH)
  - `weth-multi-agent-workflow` (orquestração multiagente local)
  - `frontend-ui-engineering`, `frontend-design`, `design-systems`, `emil-design-eng`, `svg-design`, `impeccable`, `web-design-guidelines`
- **Restrições de Escopo:**
  - Não introduzir frameworks/bundlers (React, Tailwind, Vite, `shadcn`) sem solicitação explícita do usuário.
  - Manter `js/material_icons_catalog.js` como artefato gerado via `scripts/sync_catalog.py` (evitar edições manuais diretas no catálogo minificado).
  - Consultar skills Tier 2 (ex.: `openchart`, `opendata-api`) apenas sob demanda.

---

## 3. Equipe Multiagente Local

Os perfis canônicos estão disponíveis em `.agents/agents/`:
- `orchestrator`
- `architect`
- `developer`
- `qa-security`
- `reviewer`

Artefatos temporários de execução paralela (`.worktrees/`, `.agents/state/`, `progress.md`) devem permanecer ignorados no `.gitignore`.

---

## 4. Hierarquia Normativa

Em caso de conflito, respeite a precedência:
1. Solicitação e restrições explícitas do usuário.
2. Protocolo e regras de infraestrutura WETH (`/home/arcanus/Workspace/AGENTS.md` — zero bind em `0.0.0.0`, roteamento `*.test` via Caddy quando aplicável, persistência em `/home/arcanus/Workspace/dados/`).
3. Este `AGENTS.md` local e convenções do repositório.
4. Orientações das skills especializadas em `.agents/skills/`.

