# Registro de testes realizados

Este arquivo acompanha o README e registra o que foi efetivamente executado neste ambiente.

## Testes automatizados (API)

Comando: `cd server && npm test`

Resultado: aprovado.

Validações executadas:

- health da API;
- cardápio com 8 produtos;
- preços exatos de COMBO 01 (5599 centavos) e COMBO 08 (2999 centavos);
- configurações públicas;
- login administrativo;
- bloqueio de rota administrativa sem token (401);
- criação de pedido com cálculo no servidor;
- consulta pública por código + telefone;
- bloqueio de consulta com telefone errado (403);
- transições `recebido → confirmado → em preparação → saiu para entrega → entregue`;
- relatório financeiro.

## Teste manual em navegador (desktop 1000x700)

Realizado em browser real integrado:

- Página inicial carregou sem erros de console.
- 9 imagens de hambúrgueres carregadas (lazy loading verificado após rolagem).
- Todos os 8 combos exibidos com nomes e botões de adicionar.
- Carrinho: adicionar 2x COMBO 01, subtotal R$ 111,98, quantidade ajustável.
- Checkout: preenchimento de nome, telefone, rua, número, bairro e observação.
- Confirmação: pedido criado e redirecionado para acompanhamento com código e status.
- Acompanhamento exibiu linha do tempo, itens, total e dados do cliente.
- Login admin funcional.
- Dashboard exibiu pedidos e faturamento.
- Painel de pedidos: painel de colunas, avanço de status por clique (recebido → confirmado → preparação → saída → entregue).
- Páginas cardápio, entregadores, configurações e cozinha carregaram sem erros de console.
- Tela da cozinha renderiza isolada (sem sidebar do admin) e sem erros de console.

## Testes ainda pendentes para publicação

Conforme exigido no projeto, **não considerar publicado** até que sejam feitos:

- pedido real em celular físico;
- pagamento real no meio escolhido pela FUT BURGER (o sistema registra a forma; não cobra automaticamente);
- impressão em impressora térmica física;
- validação do WhatsApp com número real da loja;
- troca da senha padrão e definição de `JWT_SECRET`;
- configuração de taxa, endereço, telefone e horários reais no painel.

## Observação sobre dados de teste

Foram criados pedidos de teste no banco local para validação (`Cliente Teste`, `Teste Automatizado`, `Maria Teste`). Antes da produção, use um banco novo (apague `server/data/futburger.db`) ou limpe os pedidos de teste pelo painel/API. O seed recriará os 8 combos oficiais automaticamente.
