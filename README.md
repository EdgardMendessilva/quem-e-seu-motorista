# Quem é seu motorista

Página pessoal de Edgard Mendes, aberta por QR Code no carro. Apresenta quem é o motorista, estudos, projetos e links, com tema claro/escuro, fundo que muda com a rolagem e comentários moderados.

Feita sem frameworks e sem rastreadores: HTML, CSS e JavaScript puros, hospedada na Cloudflare Pages.

## Recursos

- Tema claro e escuro (segue o aparelho, não grava nada no navegador).
- Fundo que se transforma conforme a rolagem e quadros que aparecem ao entrar na tela (respeita `prefers-reduced-motion`).
- Comentários públicos **com moderação**: nada aparece até ser aprovado.
- Registro de segurança do envio (IP, país, navegador, data/hora), com consentimento explícito, visível só no painel e apagado em 90 dias.
- Painel de moderação em endereço secreto, protegido por chave.
- Páginas-isca: caminhos comuns de varredura (`/admin`, `/.env`, `/wp-login.php` etc.) respondem 403 com uma mensagem bem-humorada.
- Política de segurança de conteúdo restritiva e cabeçalhos de segurança (`_headers`).
- Página de privacidade e LGPD (`/privacidade`).

## Estrutura

```
index.html            página principal
style.css, app.js     estilo e comportamento
boot.js               tema inicial e marcador de JS
blocked.js            sequência de avisos nas páginas-isca
404.html              página não encontrada
privacidade/          aviso de privacidade e LGPD
admin-ui/             painel de moderação (servido só no caminho secreto)
functions/
  _middleware.js      páginas-isca e roteamento do painel secreto
  api/comments.js     GET (aprovados) e POST (fila de moderação)
  api/moderate.js     aprovar, rejeitar e apagar (exige chave)
fonts/                Bricolage Grotesque e IBM Plex (licença OFL)
_headers, _redirects  segurança e redirecionamentos
.well-known/          security.txt
```

## Rodar localmente

A página abre direto pelo arquivo `index.html`, mas comentários, painel e páginas-isca precisam do ambiente da Cloudflare:

```
npx wrangler pages dev . --kv COMMENTS --binding ADMIN_KEY=troque-por-uma-chave-longa ADMIN_PATH=gestao-troque-este-valor
```

## Publicar na Cloudflare Pages

1. Conecte este repositório em **Workers & Pages > Create > Pages > Connect to Git**. Sem comando de build e com diretório de saída `/`.
2. Crie um **KV namespace** e ligue ao projeto com o nome de variável `COMMENTS` (Settings > Bindings).
3. Em **Settings > Variables and Secrets**, crie dois segredos:
   - `ADMIN_KEY`: senha longa (24 caracteres ou mais) do painel.
   - `ADMIN_PATH`: endereço secreto do painel (12 caracteres ou mais, letras, números e hífen). O painel abre em `/<ADMIN_PATH>/`.

Os dois segredos ficam só na Cloudflare, nunca neste repositório.

## Segurança em resumo

- O endereço secreto é só uma camada extra; a proteção real é a `ADMIN_KEY`, comparada em tempo constante.
- Comentários e dados de segurança ficam em KV, nunca são expostos na API pública.
- Textos são inseridos com `textContent`, sem HTML, e a CSP não permite scripts ou estilos inline.
- Limite de 1 envio por minuto por IP e campo-isca contra robôs.

Contato para relatar falhas: ver `/.well-known/security.txt`.
