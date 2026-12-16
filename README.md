# FUT BURGER — Sistema próprio de delivery

Sistema full-stack de pedidos, acompanhamento, administração, cozinha e entregadores da FUT BURGER.

## Visão geral

- **Loja virtual responsiva**: cardápio oficial (8 combos), carrinho, checkout, acompanhamento.
- **Admin**: dashboard, pedidos em tempo real, cardápio, entregadores, configurações, relatórios.
- **Cozinha**: tela específica com novos pedidos em destaque, som configurável e impressão de comandas.
- **API real** em Node.js + Express + SQLite persistente.
- **Tempo real** via WebSocket.
- **Autenticação** com JWT + bcrypt, papéis: `admin`, `staff`, `kitchen`.
- **Backup** e restauração do banco.

## Estrutura

```
FutBurgerDelivery/
├── server/               API, banco SQLite, regras de negócio
│   ├── src/index.js      rotas e regras
│   ├── src/db.js         schema, seed, configurações
│   ├── src/auth.js       login/JWT/permissões
│   ├── data/futburger.db banco de dados (criado automaticamente)
│   └── scripts/          backup, restore, smoke test
└── web/                  frontend React (Vite)
    └── dist/             build de produção
```

## Executar localmente (desenvolvimento)

Terminal 1 — API:

```powershell
cd server
npm install
npm run dev
```

Terminal 2 — site:

```powershell
cd web
npm install
npm run dev
```

Acesso:

- Site: http://localhost:5173
- API: http://localhost:3001
- Admin: http://localhost:5173/admin

## Compartilhar sem publicar na internet

### Mesma rede (Wi-Fi do cliente)

1. Dê dois cliques em `INICIAR.bat` na raiz do projeto.
2. Ele mostra dois links:
   - `http://localhost:3001` — somente no seu PC.
   - `http://SEU-IP:3001` — use este no celular do cliente, conectado na mesma Wi-Fi.
3. Deixe a janela aberta. Se fechar, o site para.

Se o celular não conseguir abrir, libere a porta uma vez (PowerShell **como administrador**):

```powershell
New-NetFirewallRule -DisplayName "FUT BURGER 3001" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow
```

Redes com “isolamento de clientes” (hotel, some condomínios) podem bloquear a comunicação entre dispositivos. Nesse caso, use um túnel temporário ou a publicação.

### Cliente fora da rede, usando seu PC como servidor

Sim, é possível. Seu PC continua sendo o servidor; o que muda é o caminho até ele. O IP local (`10.x`, `192.168.x`) **não funciona** em outra rede. Escolha uma destas opções:

#### Opção A — Link temporário simples (recomendado para enviar por WhatsApp)

1. Troque a senha padrão no painel: **Usuários e acessos** → editar `admin@futburger.com` → nova senha.
2. Defina um `JWT_SECRET` forte antes de expor (veja seção Primeiro acesso).
3. Baixe o `cloudflared.exe` oficial:
   `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe`
4. Salve como `cloudflared.exe` na raiz do projeto.
5. Abra `INICIAR.bat` (servidor) e, em outra janela, `TUNEL.bat`.
6. Copie o link `https://...trycloudflare.com` mostrado e envie ao cliente.

O link funciona enquanto o PC estiver ligado e as duas janelas abertas. Não precisa abrir portas no roteador nem contratar hospedagem. Isso é um link público temporário — por isso a senha forte é obrigatória.

#### Opção B — Acesso privado (sem link público)

Use **Tailscale**:

1. Instale o Tailscale no seu PC e no dispositivo do cliente: `https://tailscale.com/download`.
2. Entre com a mesma conta nos dois dispositivos.
3. No seu PC, descubra o IP da interface Tailscale (`ipconfig`, algo como `100.x.y.z`).
4. No cliente, abra `http://100.x.y.z:3001`.

Ninguém fora da sua rede privada consegue acessar. Exige instalação no dispositivo do cliente.

#### Opção C — Abrir porta no roteador (não recomendado)

Você precisaria de IP público fixo, port forwarding e DDNS. A maioria das conexões usa CGNAT, que impede isso. Além disso, expõe o PC diretamente à internet. Use apenas se souber o que está fazendo.

**Resumo:** para cliente em outra rede, use `INICIAR.bat` + `TUNEL.bat` (link temporário) ou Tailscale (acesso privado). Seu PC continua sendo o servidor em ambos os casos.

## Executar em produção (um único servidor)

### Local (seu PC como servidor)

```powershell
cd web
npm run build
cd ../server
npm install
npm start
```

Acesso único: http://localhost:3001 (o servidor entrega os arquivos do frontend e a API).

### Na nuvem — opção A: Frontend no Vercel + API no Render

O Vercel hospeda apenas o frontend estático. Como o backend precisa rodar continuamente (Node.js + SQLite + WebSocket), hospede a API no Render (ou Railway) e conecte os dois pela variável `VITE_API_BASE`.

Veja o passo a passo completo em **DEPLOY_VERCEL.md**.

### Na nuvem — opção B: Tudo em um só serviço (Render)

Use o `Dockerfile` já incluído e hospede como um único serviço web com disco persistente no Render. Veja **DEPLOY.md**.


## Primeiro acesso

- E-mail: `admin@futburger.com`
- Senha: `futburger123`

**Importante:** troque a senha do administrador no painel, em **Usuários e acessos** → editar administrador → nova senha. Defina também `JWT_SECRET` no ambiente em produção.

Exemplo:

```powershell
$env:JWT_SECRET="uma-chave-longa-e-aleatoria"
npm start
```

## Cardápio oficial

Os 8 combos e preços exatos estão cadastrados no seed do banco (`server/src/db.js`):

| Código | Nome | Preço |
|---|---|---|
| 01 | CRAQUE BACON + CAMISA 10 | R$ 55,99 |
| 02 | HAT-TRICK + VIRADA | R$ 59,99 |
| 03 | SUB 20 + CAMISA 10 | R$ 47,99 |
| 04 | CAMISA 10 | R$ 33,99 |
| 05 | CRAQUE BACON | R$ 36,99 |
| 06 | HAT-TRICK | R$ 36,99 |
| 07 | VIRADA | R$ 34,99 |
| 08 | SUB 20 | R$ 29,99 |

Descrições oficiais cadastradas:
- Combos 01–03: Batata 150g. Refrigerante 1 litro.
- Combos 04–07: Batata 200g. Refrigerante em lata.
- Combo 08: Batata 150g. Refrigerante em lata.

Ingredientes individuais não foram inventados: o campo está disponível no cadastro para preenchimento posterior pela administração.

## Configurações obrigatórias antes de publicar

No painel **Configurações**:

1. Telefone e WhatsApp com DDD (sem espaços ou traços no WhatsApp).
2. Endereço da loja.
3. Taxa de entrega real (0,00 se não houver).
4. Horários de funcionamento (por padrão, loja aberta o dia todo até você configurar).
5. Formas de pagamento aceitas.
6. Senha do administrador.

## Fluxo de pedidos

Estados: `recebido → confirmado → em preparação → saiu para entrega → entregue`, com cancelamento permitido antes da saída para entrega.

O cliente consulta em `/acompanhar` informando código do pedido e os 4 últimos dígitos do telefone.

## Impressão

- No painel de pedidos: botão **Imprimir comanda** abre uma janela otimizada para impressora térmica (com todos os dados obrigatórios).
- Na cozinha: botão **Imprimir** no ticket.
- Configure a impressora do navegador para imprimir sem cabeçalho/rodapé.

## Backup e recuperação

```powershell
cd server
npm run backup
```

Cria `server/data/backups/futburger-AAAAAMMDD-HHMMSS.db` e mantém os 14 backups mais recentes.

Restaurar (com o servidor parado):

```powershell
npm run restore -- data/backups/futburger-20261216-083801.db
```

O comando salva uma cópia do banco atual antes de substituir.

## Testes

Com a API rodando:

```powershell
cd server
npm test
```

O smoke test valida: saúde da API, cardápio oficial, preços exatos, login, autorização, criação de pedido, cálculo feito no servidor, consulta pelo cliente, proteção de dados, transições de status e relatórios.

## Segurança implementada

- Senhas com hash bcrypt.
- Sessões JWT com expiração.
- Perfis e rotas protegidas (`admin`, `staff`, `kitchen`).
- Preços calculados **sempre no servidor** — o cliente não pode alterar valores.
- Consulta de pedido exige código + telefone.
- Validação de dados de entrada.
- Registro de alterações importantes em `audit_logs`.
- Banco SQLite persistente com backup.

## Observações importantes

- O pagamento é registrado como forma escolhida; integração com gateway de pagamento/gestão de troco deve ser conectada conforme o meio real usado pela FUT BURGER. Nenhuma cobrança automática é inventada.
- As fotos são de hambúrgueres reais obtidas de imagens públicas (Unsplash) e podem ser trocadas pelo painel por fotos oficiais da loja.
- O logotipo original não foi fornecido nos arquivos do projeto. A identidade foi construída com símbolo de bola de futebol e tipografia própria; substitua o componente `Brand` e o ícone da tela de login pelo logotipo oficial quando disponível.
- Este sistema não depende de marketplaces e não cobra comissão por pedido.

## Status das fases

- Fase 1 — Loja virtual e cardápio: implementada.
- Fase 2 — Carrinho e finalização: implementada.
- Fase 3 — Painel administrativo: implementado (escopo de gestão operacional; relatórios e auditoria inclusos).
- Fase 4 — Cozinha e impressão: implementada.
- Fase 5 — Entregadores e acompanhamento: implementada.
- Fase 6 — Segurança e testes: implementada (autenticação, permissões, validação, backup, smoke test).

**Não marque como publicado** até realizar testes reais de pedido, pagamento, impressão em impressora física e uso em celular, conforme solicitado.
