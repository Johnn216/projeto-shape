# Projeto Shape

App de treino, dieta e peso que calcula a carga de cada exercício pelo histórico da pessoa. É um PWA em JavaScript puro, sem etapa de build e sem IA dentro: só regras explícitas. No ar em https://projeto-shape.netlify.app, com os dados no Supabase.

## Pastas

| Pasta | O que tem |
| --- | --- |
| `site/` | O app. É exatamente o que a Netlify publica. |
| `site/js/` | O código do app. Lista logo abaixo. |
| `testes/` | Testes automáticos. `testes/navegador/` abre o app inteiro no Chromium. |
| `banco/` | Migrações do Supabase (convites, contas e dieta), com os testes delas. Ver `banco/LEIA-ME.md`. |
| `ferramentas/` | `gera_alimentos.py` gera `site/js/alimentos.js` a partir da TACO (`ferramentas/taco/taco4.csv`) e das medidas caseiras; as fontes estão no começo do arquivo. `gera_corpo.py` gera `site/js/corpo-desenho.js` a partir do pacote `muscle-map`. |
| `.github/workflows/` | O que o GitHub roda em cada pull request. |

O que tem em `site/js/` (uma linha por arquivo):

- `tema.js`: cores e temas, aplicados antes de a tela aparecer
- `pecas.js`: ícones, disco com ícone e medidor em forma de anilha, usados por todas as telas
- `semente.js`: dados iniciais e modelos de treino
- `nucleo.js`: dados e sincronização
- `treinador.js`: regras do treinador
- `catalogo-itens.js`: os exercícios da biblioteca, só dados (a chave de cada um é para sempre)
- `desenhos.js`: desenho animado de cada movimento, em SVG
- `catalogo.js`: monta a biblioteca, busca, exercício próprio e ligação com a conta (só vai para a conta o que a pessoa usa)
- `exercicio-tela.js`: lista de escolher exercício e página do exercício, usadas por todas as telas
- `corpo-desenho.js`: contorno do corpo e das 31 partes dos músculos, só dados (gerado; licença CC BY-SA 4.0, com crédito nos Ajustes)
- `corpo-mapa.js`: que partes cada exercício trabalha e o desenho do corpo em todas as telas (`MC`)
- `classificacao.js`: recordes, classe de cada exercício, treino contra o anterior e nível de força
- `plano.js` e `editor.js`: editor de treino
- `gerador.js`: programa por objetivo, ciclo de semanas, troca por dor, variedade e exercícios recusados
- `programas.js`: programas prontos; `planos-tela.js`: planos guardados, programas e arquivo para enviar
- `alimentos.js`: tabela de alimentos (gerada)
- `dieta.js`: cardápio do dia e da semana, porções, opções econômica, vegetariana e vegana
- `compras.js`: lista de compras e cozinhar para vários dias, a partir do cardápio
- `dieta-tela.js`: tela da dieta
- `calculos.js`: anilhas, aquecimento, quilos e libras
- `ajustes.js`: peças dos Ajustes, preferências do treino, seções que abrem no toque (`AJ.secao`, `AJ.grupo`) e palavras explicadas (`AJ.termo`)
- `lugares.js`: lugares de treino (academia, casa, viagem): o que dá para fazer em cada um, a troca do dia e a carga que existe lá (`LU`)
- `treino-regras.js`: regras do treino em andamento (tipos de série, superséries, medidas, troca de exercício, atualizar a rotina), sem tela
- `treino.js`: tela de treino, descanso e cronômetro da série
- `guiado.js`: treino guiado sem as mãos e cronômetro de rounds, com sino e voz do aparelho
- `jeito.js`: o Hoje de cada um (blocos e ordem), objetivo, frases e modo foco do treino
- `corpo.js`: tela Corpo
- `dados.js`: planilhas e importação do Strong e do Hevy
- `semana.js`: cardio, luta e esporte com esforço, perna poupada depois de um dia forte e pausa (`SM`)
- `historico.js`: lista de treinos, calendário e relatórios
- `evolucao.js`: resposta "você está avançando?" e, em seções, mapa do corpo, treinos por semana, gráfico de cada exercício, força e check-in
- `pwa.js`: instalação, versão nova e uso sem internet
- `imagem.js`: imagem do treino para compartilhar
- `batimentos.js`: cinta cardíaca
- `avisos.js`: notificações
- `registros.js`: cartão "Seu dia" (água, sono, passos, frase que anota tudo, dias anteriores), últimos 7 dias e os endereços de atalho
- `prescricao.js`: conferência do treino e da dieta que um profissional publica e contas com os dados do aluno, sem tela
- `profissional.js` e `profissional-dieta.js`: área de quem atende (alunos, convite, treino e dieta); só aparece para quem tem papel no banco (`banco/PROFISSIONAIS.md`)
- `desafios.js`: desafios entre amigos, sem foto; só aparece com a migração 016 no banco (`banco/DESAFIOS.md`)
- `app.js`: demais telas
- `config.js`: endereço e chave publicável do banco

## Como uma mudança chega ao site

```
branch da frente  ──pull request──▶  desenvolvimento  ──pull request──▶  main  ──▶  site no ar
   (uma por assunto)      testes          (junção)           testes       (Netlify publica)
```

1. Crie uma branch a partir da `desenvolvimento`, uma por assunto (por exemplo `visual/temas` ou `dieta/alimentos`).
2. Abra um pull request para a `desenvolvimento`. Os testes rodam sozinhos e o pull request só entra com eles verdes.
3. Quando a `desenvolvimento` está pronta e testada por inteiro, sai dela um único pull request para a `main`, já com a `VERSAO` do `site/sw.js` trocada.
4. A `main` é sempre a versão no ar. Ninguém envia direto para ela.

Para voltar atrás: reverta o merge na `main` (botão Revert do pull request) ou republique um deploy anterior no painel da Netlify.

## App instalável e uso sem internet

- `site/sw.js` guarda o app inteiro no aparelho (lista `CASCA`) e responde sempre dessa cópia no site publicado. A troca de versão acontece quando a `VERSAO` muda. Em prévia de pull request a rede vem primeiro, para o envio novo aparecer sem trocar a versão. No instante da troca, cada página recebe só arquivos da versão que a entregou: a que veio da anterior continua com a cópia anterior e, ao abrir, vai direto para a nova. Se mesmo assim a página de uma versão receber o `app.js` de outra, ele percebe que falta peça (`PECAS_DO_APP`) e abre de novo uma vez; se não resolver, mostra o botão "Abrir de novo".
- Quando a versão nova entra: ao abrir o app depois de 6 horas ou mais, ele pergunta ao servidor (até 2 s) e, se saiu versão, espera ela descer e já abre nela, antes de a antiga ler ou gravar qualquer coisa. Com o app aberto, a faixa oferece atualizar; quem sai por mais de um minuto e volta já encontra a nova, menos com treino em andamento ou campo por salvar. Com o app fechado, cada lembrete que chega (e, no Android e no computador, a conferência periódica do navegador) também baixa a versão nova. Só desce de novo o arquivo que mudou.
- `site/js/novidades.js` guarda o que mudou em cada publicação. Quem publica acrescenta um bloco no alto quando muda algo para quem usa; a faixa mostra uma vez, depois de atualizar, e a lista fica em Ajustes, no cartão "Aplicativo".
- `node ferramentas/gera-abertura.js` refaz as imagens de abertura do iPhone e do iPad (`site/icons/abertura/`) e as linhas delas no `index.html`. Aparelho com tela de tamanho novo entra na lista desse arquivo.
- No Android, com o app instalado, dá para mandar planilha ou arquivo de plano pelo menu Compartilhar; no computador, por "Abrir com". A pessoa vê a prévia antes de gravar. O iPhone não permite.
- `site/js/pwa.js` cuida da instalação guiada por aparelho, do aviso de versão nova, do compartilhar e do cartão "Aplicativo" dos Ajustes. As telas só encaixam `PWA.convite()`, `PWA.cartao()`, `PWA.ajusteTela()` e `PWA.botaoCompartilhar()`.
- Registro feito sem internet fica no aparelho e entra numa fila (`js/nucleo.js`), que sobe quando a conexão volta.
- As fontes ficam em `site/fontes/`. Nada do app vem de outro site, só os dados, do Supabase.
- `node ferramentas/gera-marca.js` refaz a marca em imagem (ícone do app, aba do navegador, iPhone e aviso) a partir dos desenhos `#marca-g` e `#marca-p` do `site/index.html`. Se o desenho mudar, mude também o nome dos arquivos: o Chrome só troca o ícone de quem já instalou quando o endereço dele muda.
- `node ferramentas/gera-pwa.js` refaz os ícones dos atalhos e as telas do aviso de instalação. Rode depois de mudança visual grande.
- Endereços que anotam sem passar por telas, para o ícone, etiqueta NFC ou o app Atalhos: `#agua`, `#agua=500`, `#deitar`, `#acordei`, `#anotar` e `#anotar=frase` (a frase só grava depois do toque).
- `site/js/imagem.js` desenha o resumo do treino (Story e Post) para compartilhar. Peso, medidas, dor e notas não entram na imagem.
- `site/js/batimentos.js` lê a cinta cardíaca por Bluetooth (Chrome e Edge, no Android e no PC). No iPhone o botão não aparece.
- `site/js/avisos.js` liga as notificações (cartão "Avisos" dos Ajustes). O agendador do banco chama a função de borda `banco/funcoes/enviar-avisos`, que cifra e entrega; `site/sw.js` mostra e abre a tela certa. No iPhone só funciona com o app instalado.
- Os avisos estão ligados no banco real desde 29/12/2026. Para refazer do zero ou trocar as chaves: com as tabelas no banco, rode `node ferramentas/gera-chaves-avisos.mjs`, guarde os segredos no Supabase, ponha a chave pública em `avisos` no `site/js/config.js` e publique a função com `verify_jwt` desligado. Sem a chave pública o cartão não aparece.
- A cinta só aparece na conta quando o banco já tem a tabela dela (`N.tem`). No modo demonstração aparece sempre.
- No computador de quem desenvolve o service worker fica desligado. Abra com `?sw=1` para ligar.

## Testes

Precisa do Node 22 ou mais novo.

```
npm ci
npx playwright install chromium   # só na primeira vez
npm test                          # regras do treinador, plano e estrutura do site
npm run test:navegador            # o app inteiro no navegador, em tela de celular e em 1920 x 1080
```

Os testes de navegador rodam no modo demonstração e barram qualquer pedido para fora da máquina, então nunca gravam nada no banco. As seções de Hoje, Plano e Ajustes nascem fechadas; o servidor de teste entrega todas abertas, e `secoes.test.js` testa o app como vai ao ar.

Mudou uma regra do treinador ou o editor de plano? Mude o teste junto, no mesmo pull request. Tela nova? Acrescente um passo em `testes/navegador/app.test.js` e outro em `testes/navegador/tamanhos.test.js`, que confere cada tela nos tamanhos de celular, tablet e computador.

## Regras da casa

- **O repositório é público.** Nada de dado pessoal no código: plano, metas, lesões e medidas de cada pessoa ficam na conta dela no banco. Um teste barra isso.
- **Nenhuma chave secreta no código.** A única chave no site é a publicável do Supabase (`sb_publishable_...`), que pode ser pública porque o banco protege cada linha por dono (RLS). Chave secreta, senha e token nunca entram aqui.
- **Tela, cartão ou botão novo segue o [DESIGN.md](DESIGN.md).** Cores, letras, peças prontas e o que conferir.
- **Arquivo novo em `site/`** entra no `index.html` e na lista `CASCA` do `site/sw.js`, senão o app quebra offline. A peça que ele cria (`window.XX`) entra em `PECAS_DO_APP`, no `site/js/app.js`; um teste confere.
- **Sem script embutido no HTML** (`<script>` sem `src`, `onclick=`): a política de segurança em `site/_headers` bloqueia.
- **A `VERSAO` do `site/sw.js` muda a cada publicação.** É ela que faz o app instalado baixar os arquivos novos e avisar "Nova versão disponível". O pull request para a `main` é recusado se o site mudou e a versão não.

## Publicação

A Netlify publica a pasta `site/` da branch `main`, sem build (`netlify.toml`). Os cabeçalhos de segurança e de cache estão em `site/_headers`.
