# Deploy: Frontend no Vercel + API no Render (ou similar)

O Vercel hospeda **apenas o frontend estático**. Como o backend precisa rodar continuamente (Node.js + SQLite + WebSocket), você deve hospedar a API em outro serviço que aceite servidor contínuo, como o **Render** (grátis para começar).

O frontend se comunica com a API pela variável de ambiente `VITE_API_BASE`.

---

## Passo 1: Hospedar a API (Render)

1. Crie uma conta em https://render.com e conecte seu GitHub.
2. **New → Web Service** → selecione o repositório `futburger`.
3. Configure:
   - **Runtime**: `Node`
   - **Root Directory**: `server`
   - **Build Command**: `npm ci`
   - **Start Command**: `npm start`
   - **Plan**: `Free`
4. **Environment Variables** (obrigatórios):
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = uma chave longa e aleatória (mínimo 32 caracteres)
   - `ADMIN_EMAIL` = seu e-mail
   - `ADMIN_PASSWORD` = senha forte
5. **Disk** (para o banco SQLite não sumir):
   - Vá em **Disk → Add Disk**
   - Name: `futburger-data`
   - Mount Path: `/data`
   - Size: `1 GB`
6. Anote a URL gerada, ex: `https://futburger-api.onrender.com`

> Alternativa ao Render: Railway, Fly.io, ou qualquer hospedagem que aceite Node.js contínuo com disco persistente.

---

## Passo 2: Hospedar o frontend no Vercel

1. Crie uma conta em https://vercel.com e conecte seu GitHub.
2. **Add New → Project** → importe o repositório `futburger`.
3. Configure:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `web`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. **Environment Variables**:
   - `VITE_API_BASE` = `https://futburger-api.onrender.com` (coloque a URL da API do passo 1)
5. Clique em **Deploy**.

O Vercel gera uma URL como `https://futburger.vercel.app`. Esse é o link que você envia ao cliente.

---

## Passo 3: Primeiro acesso

Acesse `https://SEU-SITE.vercel.app/admin`, faça login com o `ADMIN_EMAIL` e `ADMIN_PASSWORD` que você definiu, e troque a senha no painel **Usuários e acessos**.

---

## Por que não colocar 100% no Vercel?

| Recurso | Funciona no Vercel? | Motivo |
|---|---|---|
| Frontend (React build) | ✅ Sim | Arquivos estáticos servidos pela CDN |
| API Node.js contínua | ❌ Não | Serverless functions desligam entre requisições |
| SQLite persistente | ❌ Não | Sistema de arquivos é efêmero (dados somam) |
| WebSocket tempo real | ❌ Não | Não suportado em serverless functions |

Por isso a arquitetura dividida: **Vercel para o site, Render/Railway para a API.**

---

## Se quiser tudo em um só serviço (não Vercel)

Use o `Dockerfile` já incluído no projeto e hospede no **Render** como um único serviço web com disco persistente. Veja `DEPLOY.md`.

---

## Deletar depois (se não vender)

- **Vercel**: delete o projeto no painel.
- **Render**: delete o serviço web e o disk.

Não há multa, fidelidade ou contrato de permanência.
