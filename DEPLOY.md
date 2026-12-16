# Colocar o FUT BURGER online (hospedagem na nuvem)

Você pode hospedar o sistema na sua própria conta de nuvem e **deletar a qualquer momento** se não vender. Não há contrato de permanência.

## Opção recomendada: Render (Node.js + disco persistente)

O Render tem um plano gratuito para web services e você paga apenas o disco persistente (ou pode começar sem disco e testar). Como o banco é SQLite em arquivo, você precisa de um **volume/disco persistente**; do contrário, os pedidos somam a cada reinploy.

### 1. Subir o código no GitHub

```powershell
# Na pasta do projeto
git init
git add .
git commit -m "FUT BURGER - versao para deploy"
git branch -M main
# crie um repositório privado no GitHub e adicione como remote:
git remote add origin https://github.com/SEU-USUARIO/futburger.git
git push -u origin main
```

### 2. Criar o serviço no Render

1. Acesse https://dashboard.render.com e faça login com a conta GitHub.
2. Clique em **New → Web Service**.
3. Conecte o repositório `futburger`.
4. Configure:
   - **Runtime**: `Node`
   - **Build Command**: `cd server && npm ci && cd ../web && npm ci && npm run build`
   - **Start Command**: `cd server && npm start`
   - **Root Directory**: `.` (raiz do repositório)
   - **Plan**: `Free` (ou `Starter` se quiser evitar hibernação)

### 3. Variáveis de ambiente obrigatórias

No painel do Render, em **Environment Variables**, adicione:

| Chave | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | Uma frase longa e aleatória (mínimo 32 caracteres), ex: `xK9#mP2@vL7$qW8!nR4#tY6^uI1*oA3` |
| `ADMIN_EMAIL` | `seu-email@exemplo.com` |
| `ADMIN_PASSWORD` | Uma senha forte para o administrador |

> Sem `JWT_SECRET` em produção, o servidor não inicia (segurança).

### 4. Disco persistente (banco de dados)

No serviço do Render, vá em **Disk → Add Disk**:

- **Name**: `futburger-data`
- **Mount Path**: `/data`
- **Size**: `1 GB` (basta para SQLite)

Com isso, o banco fica em `/data/futburger.db` e não some nos deploys/reinícios.

### 5. Acesso

O Render libera um endereço como `https://futburger.onrender.com`. Esse é o link que você envia ao cliente.

### 6. Primeiro acesso na nuvem

Acesse `https://SEU-SERVICO.onrender.com/admin`, login com o `ADMIN_EMAIL` e `ADMIN_PASSWORD` que você definiu, e troque a senha no painel **Usuários e acessos**.

---

## Opção alternativa: Railway

Similar ao Render, com deploy a partir do GitHub e volume persistente opcional. Configure as mesmas variáveis de ambiente (`NODE_ENV`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

---

## Opção local (seu PC como servidor)

Se preferir não contratar nada agora, use seu próprio PC:

- `INICIAR.bat` — servidor na mesma rede (`http://SEU-IP:3001`).
- `TUNEL.bat` + `cloudflared.exe` — link temporário para cliente em outra rede.

---

## Deletar depois (se não vender)

No painel do Render/Railway, basta **deletar o serviço e o disco**. Não há multa nem fidelidade. O código continua no seu GitHub e no seu PC.
