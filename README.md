# 🔨 LEILÃO DA RESENHA

Jogo multiplayer online em tempo real para navegador onde grupos de amigos (2 a 12 jogadores + espectadores) começam com **R$ 100 fictícios** para disputar objetos valiosos, combos secretos e ciladas hilárias — e descobrir quem montou a melhor coleção!

---

## ✨ Funcionalidades

- **Multiplayer em Tempo Real (Socket.IO)**:
  - Salas privadas com código de 6 caracteres e **link direto compartilhável no WhatsApp**.
  - **2 a 12 jogadores** + **modo espectador** (pode assistir ao vivo mesmo com a partida em andamento).
  - Sem cadastro: basta escolher apelido e avatar emoji.
  - **Reconexão automática** mantendo saldo, coleção e estado exato da partida caso a internet caia ou a página recarregue.
  - **Modos de partida**: `MD1` (1 rodada) e `MD3` (3 rodadas com 3 temas distintos e orçamento reiniciado em R$ 100 a cada rodada).
- **Sistema de Leilão 100% Autoritativo no Servidor**:
  - **Lance inicial digitado** (abra o leilão em R$ 1 ou já chegue intimidando em R$ 15!) + botões rápidos **`+R$ 1`**, **`+R$ 5`**, **`+R$ 10`** e valor personalizado.
  - Cronômetro sincronizado no servidor (`10s` padrão, `7s` ou `5s`) que reinicia a cada lance válido.
  - Bloqueio automático de auto-lance (o líder não pode aumentar o próprio lance), validação estrita de saldo e proteção contra corridas de clique.
  - Dinheiro descontado **somente quando o jogador vence o leilão**; objetos sem lance são retirados automaticamente.
- **3 Modos de Decisão do Vencedor**:
  - **Misto (Pontos + Voto da Galera)**: critérios do tema + combos + penalidades + voto dos amigos (+15 pts por voto).
  - **Votação da Galera (100% Voto)**: os próprios jogadores debatem e votam entre si quem montou a melhor coleção do tema (bloqueando auto-voto; nota técnica usada apenas em empate).
  - **Automático (Juiz da Arena)**: apuração 100% determinística por critérios e combos.
- **Eventos & Caos da Resenha**:
  - ⚡ **Leilão Relâmpago (5s)**
  - 🎁 **Caixa Misteriosa** (item mascarado no servidor — anti-trapaça — revelado só ao bater o martelo!)
  - 💎 **Itens Raros, Lendários, Ciladas e Surpresa (+10 pts)**
  - 🔥 **Rodada Turbo (1.5x pontos)** e 💸 **Bolsa-Resenha + Cashback**
  - Reações ao vivo (`🔥 😂 💸 😱 🤡 👏`) e efeitos sonoros sintetizados via Web Audio API (com botão de mudo).
- **15 Temas Originais × 20 Objetos = 300 Itens** + **Painel de Temas** para criar novos temas e objetos direto no banco de dados.
- **Tela de Resultados Estilo Competição de TV**:
  - Pódio dourado animado, confete, ranking completo, **6 prêmios especiais** (Melhor Coleção, Melhor Compra, Item Mais Disputado, Maior Lance, Economizou Mais, Favorito da Galera), compartilhamento no WhatsApp e **download de Card PNG** gerado no navegador.
- **Histórico de Partidas** persistido em PostgreSQL.

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, Socket.IO Client |
| **Backend** | Node.js, Express 4, Socket.IO 4, TypeScript |
| **Banco de Dados** | PostgreSQL (`pg` em produção/Render) com fallback automático para **PostgreSQL embarcado (`@electric-sql/pglite`)** localmente quando `DATABASE_URL` está vazio |
| **Testes** | Vitest (unitários + motor de leilão) e Playwright (E2E com 3 jogadores em navegadores distintos + espectador) |

---

## 🚀 Como Rodar Localmente

### Pré-requisitos
- **Node.js 20+** (testado também em Node 26)
- **PostgreSQL** *(opcional para desenvolvimento local — se `DATABASE_URL` estiver vazio, o servidor sobe automaticamente um PostgreSQL embarcado em `./data/pglite` com o mesmo dialeto SQL!)*

### Passo a passo

```bash
# 1. Instalar dependências de todos os workspaces
npm install

# 2. (Opcional) Copiar variáveis de ambiente
cp .env.example .env

# 3. Modo desenvolvimento (Backend em :3001 + Frontend Vite em :5173 com proxy)
npm run dev
```

Acesse **http://localhost:5173** no navegador!

### Rodar em Modo Produção Localmente

```bash
npm run build
npm start
```

Acesse **http://localhost:3001** (o servidor Express serve automaticamente o frontend compilado em `client/dist`, a API `/api/*` e o Socket.IO na mesma porta).

---

## 🧪 Testes Automatizados

```bash
# Testes unitários (15 temas/300 itens, pontuação, sinergias, motor de leilão, anti-trapaça, PostgreSQL)
npm test

# Teste E2E completo com 3 jogadores em navegadores separados (desktop + mobile) + 1 espectador
npm run build
npm run test:e2e
```

---

## 🎨 Como Adicionar Novos Temas e Objetos

Você tem duas opções:

1. **Pelo Painel no Próprio Jogo**: acesse **`/temas`** (botão **Temas** no menu), clique em **Novo Tema** ou **Adicionar Objeto** — tudo é salvo imediatamente no PostgreSQL e já fica jogável em novas salas.
2. **Pelos Arquivos de Dados**: edite ou adicione temas em `server/src/data/themes/` (`group1.ts`, `group2.ts`, `group3.ts` e `index.ts`). Ao reiniciar o servidor, o seed faz `UPSERT` automático preservando temas customizados.

---

## ☁️ Deploy na Render (Pronto para Produção)

O projeto já inclui `render.yaml`, escuta em `0.0.0.0` usando `process.env.PORT` e possui endpoint de health check em `/api/health`.

### Opção 1 — Deploy Automático com Blueprint (`render.yaml`) — Recomendado
1. Suba este repositório para o GitHub ou GitLab.
2. No painel da [Render](https://render.com), clique em **New + → Blueprint**.
3. Selecione o repositório. A Render lerá automaticamente o arquivo `render.yaml` e criará:
   - O **PostgreSQL gerenciado** (`leilao-da-resenha-db`)
   - O **Web Service Node.js** (`leilao-da-resenha`) já conectado via `DATABASE_URL`
4. Clique em **Apply** e aguarde o build (`npm install && npm run build`) e o start (`npm start`).
5. Pronto! Compartilhe o link gerado pela Render no grupo do WhatsApp.

### Opção 2 — Deploy Manual na Render
1. Crie um banco **PostgreSQL** na Render e copie a **Internal Database URL**.
2. Crie um **Web Service** conectado ao repositório:
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Em **Environment Variables**, configure:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = *(cole a Internal Database URL do PostgreSQL)*
   - `DATABASE_SSL` = `true`
4. Salve e faça o deploy!

---

## 📁 Estrutura do Projeto

```text
├── render.yaml             # Blueprint de deploy da Render (Web Service + PostgreSQL)
├── .env.example            # Exemplo de variáveis de ambiente
├── shared/                 # Tipos, contratos Socket.IO, avatares e motor de pontuação
├── server/                 # Express, Socket.IO, motor autoritativo de leilão, DB e 15 temas (300 itens)
├── client/                 # React, TypeScript, Tailwind CSS, Framer Motion, Web Audio API
└── tests/e2e/              # Teste Playwright E2E com 3 jogadores + espectador
```
