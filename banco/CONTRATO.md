# Contrato de campos do banco (funções novas do treino)

Versão 11, 30/12/2026 (migração 018: semana única e pausa; na versão 10: o app baixa só o que mudou; na versão 9, rodada 9 da auditoria: fila longa e cache coberto pela outra aba; na versão 8, rodada 8 da auditoria: a fila de uma aba não cobre a da outra; na versão 7, rodada 7 da auditoria: aba na versão anterior aberta junto com a nova; na versão 6, rodada 6 da auditoria: uma ligação com o Supabase por conta aberta; na versão 5, rodada 4 da auditoria: mudança no meio do envio e casas decimais; na versão 4, rodada 2 da auditoria: duas abas, campos que combinam, série por fazer e espaço no aparelho; na versão 3 entraram a fila por coluna, `N.descarta` e regras entre aparelhos no fim da seção; na versão 2 entraram `N.gravaLote` e a origem `shape` em `tb_importacao`). Dona: frente Banco. As frentes programam por este arquivo no modo demonstração; o banco real só muda depois do sim do Johnn.
Se um campo não servir, avise a frente Banco: não crie campo por conta própria, porque o pacote é um só.

## Regras gerais

- **Ausente ou `null` = como o app funciona hoje.** Todas as colunas novas em tabelas que já existem são opcionais. Nenhuma linha antiga muda.
- Leia com `== null`, nunca `=== null`: linha antiga guardada no aparelho não tem a chave.
- Gravar e ler continua igual: `N.grava(tabela, linha)`, `N.apaga`, `N.por`, `N.de`. `usuario_id` entra sozinho.
- Pesos sempre em quilos. Datas `AAAA-MM-DD`. Horários em ISO com fuso.
- Recurso que depende de tabela nova só aparece se `N.tem('tb_...')` (na demonstração é sempre verdadeiro).
- Ler preferência já com os padrões: `N.pref('tb_preferencia_treino')`.

## Funções novas do nucleo.js

| Função | Para que serve |
| --- | --- |
| `N.pref(tabela)` | A linha de preferência da conta por cima dos padrões. Vale para `tb_preferencia_treino`, `tb_preferencia_programa` e `tb_preferencia_tela` |
| `N.apagaArvore(tabela, linha)` | Apaga a linha e tudo que depende dela (treino feito, plano, importação) com um pedido só ao banco. Devolve quantas linhas saíram, ou `false` se algo em uso impede (exercício que está num treino). `N.apaga` continua apagando uma linha |
| `N.gravaLote([[tabela, linhas], ...])` | Muitas linhas de várias tabelas de uma vez. Tudo ou nada: devolve `false` e não deixa nada se não couber no aparelho. Avisa a tela uma vez só |
| `N.recusados()` | O que o banco recusou e está guardado na fila: `[{tabela, chave, linha, erro, desde, passageira}]` |
| `N.descarta(lista)` | Desiste do que foi recusado (itens de `N.recusados()`, ou tudo, sem lista) e volta ao que está no banco. Não se desfaz: peça confirmação |
| `U.uuidDe(texto)` | uuid sempre igual para o mesmo texto e a mesma conta. Dois aparelhos sem internet geram a mesma linha em vez de duplicar |

A fila não descarta mais gravação recusada pelo banco: guarda, avisa e tenta de novo.

Entre aparelhos e abas:
- Só sobe a coluna que mudou. Se os dois mudaram o mesmo campo, vale a mudança mais nova onde a tabela guarda a hora (`tb_medicao`, `tb_perfil`, preferências, `tb_plano_guardado`); nas outras, a que chegar por último.
- Repetir um envio é seguro. Linha nova só entra se a chave estiver livre e nunca cobre a que já está no banco; mudança leva só as colunas mudadas, e só se elas ainda estiverem como foram lidas; troca de ordem leva só a ordem e o que o banco exige. Se a resposta de um envio se perde, o aparelho lê o banco antes de mandar de novo.
- Depois de um envio sem resposta, campo que está diferente no banco foi mudado pelo outro aparelho, e vale o de lá. Exclusão sem resposta só se repete se o que está no banco for igual ao que foi apagado; se não for, tudo volta.
- Linha com a mesma chave criada nos dois (catálogo, importação, preferências): campo vazio não apaga o preenchido, valor de nascença não desfaz o corrigido, e as notas ficam juntas.
- O envio manda cada linha como ela está no instante em que o pedido sai, e confere a linha de novo depois de cada resposta. Mudar, apagar, criar ou recriar durante o envio é seguro, com ou sem resposta.
- Linha criada de novo com a mesma chave de uma que foi apagada (ou debaixo dela, ou que a exclusão levaria junto, como as sessões de uma importação desfeita) só sobe depois que a exclusão for atendida. Apagar algo que já está debaixo de uma exclusão na fila não gera outro pedido.
- Número é arredondado para as casas que o banco guarda na hora de gravar (peso 80,4567 vira 80,46). Sem isso, a exclusão com a internet caindo parecia mudança de outro aparelho.
- Limite: se o outro aparelho devolveu o campo exatamente ao valor de antes, não dá para saber se o envio sem resposta tinha entrado, e a mudança daqui é mandada de novo.
- Com o app à vista, a cada 15 s (60 s depois de 10 min sem registrar nada) ele pergunta se os treinos e as medidas (água, sono, passos, peso) de ontem e hoje mudaram, e só baixa se mudaram. Dois aparelhos que começam o mesmo treino dentro desses 15 s, ou sem internet, ainda criam dois registros.
- Coluna nova obrigatória e sem padrão em `tb_treino`, `tb_treino_exercicio`, `tb_treino_serie`, `tb_sessao_exercicio` ou `tb_serie` precisa entrar em `OBRIGA` (`js/nucleo.js`).
- `registrada_em` de `tb_medicao` passa a ser a hora da última correção do valor.
- Treino, exercício ou fechamento apagado em um aparelho e mexido em outro volta inteiro. Sem mexida, some dos dois.
- Plano, fase ou ciclo aberto nos dois: fica o que começou por último (no empate, o do aparelho que está enviando) e o outro é fechado na véspera.
- Limite: fechar a fase ou a meta antiga e criar a nova são dois pedidos. Se a internet cai entre eles, o outro aparelho fica sem meta até o primeiro voltar a ter internet; nada se perde. Só uma função no banco que faça os dois de uma vez resolve.
- Série ou exercício na mesma posição: o segundo vai para o próximo lugar livre.
- Duas abas na mesma linha: vale a mudança mais nova, mesmo que a outra aba esteja no meio de um envio. Sair numa aba fecha as outras.
- Pedido preso na internet pode chegar ao banco depois de o app ter lido a linha e mandado de novo. A fila guarda o que cada envio sem resposta levou (`s` e `z`), para não tomar o próprio valor antigo por mudança de outro aparelho.
- O navegador leva a gravação de uma aba à outra com um pequeno atraso. O carimbo (`ps2:v`) diz quais gravações de cada aba já estavam na fila guardada; a aba que não vê a sua ali repõe o que foi coberto. Só `poeP()` e `carimba()` gravam essas duas chaves, sempre nessa ordem, e nada fora do `nucleo.js` mexe nelas.
- A fila leva a linha junto até ela subir. Com mais de 300 linhas (importação), fica só com as 150 mudadas por último; as outras estão só no cache (`ps2:c` ou `ps2:z`), que a outra aba também pode gravar por cima. A aba que tem a linha a repõe (`repoe()`), e item sem linha em lugar nenhum espera um minuto antes de sair da fila.
- Limite com duas abas: se uma travar enquanto a outra marca, o que acabou de subir pode aparecer como por fazer por alguns segundos. O banco está certo, e a tela se acerta na leitura seguinte.
- Limites com duas abas, todos dentro do atraso (milésimos de segundo, ou o tempo que uma aba ficar travada): as duas na mesma linha, ou duas correções seguidas do mesmo campo, podem ficar com o valor mais antigo; série tirada ou desmarcada enquanto a outra aba envia pode voltar como feita; e o que foi coberto se perde se a aba dona fecha antes de repor.
- Trocar de conta no mesmo aparelho: o que estava esperando a internet para uma conta é descartado na troca, mesmo que a mesma pessoa volte logo depois. Quem escreve código que espera a rede no `nucleo.js` compara `vez` (conta as trocas), não só o `uid`.
- Limite: série marcada e desmarcada com o primeiro pedido preso na internet volta a "feita" se a pessoa fecha o app e o pedido só chega ao banco depois da leitura do app reaberto. O comum é o navegador derrubar o pedido ao fechar, e aí dá certo.
- Cada conta aberta tem a própria ligação com o Supabase (`clienteDa` no `nucleo.js`), que morre na troca de conta: resposta atrasada de entrada, senha nova, renovação, saída, leitura ou envio não muda a conta aberta nem o que está na tela. Só `abre()` põe uma conta no aparelho, e só a última tentativa de entrar vale. Código novo usa `N.rpc`, `N.novaSenha` e as outras funções do núcleo, nunca um cliente do Supabase próprio.
- Aba na versão anterior do app, aberta junto com a nova: quem muda a conta do aparelho (`abre()`, `sair()`, login recusado) chama `avisaAntiga()`, que manda no canal com o nome da chave do login o que está guardado no aparelho. Não mude o nome dessa chave nem o do canal.
- Quando o app abre na versão nova, o service worker recarrega uma vez as abas que já estavam abertas antes dela, porque a versão anterior grava o guardado inteiro por cima e registro feito sem internet nas duas se perdia. O que foi anotado já está guardado; só texto pela metade se perde. Sozinha, a aba antiga espera a pessoa tocar em atualizar.
- Limite: se o navegador não deixar recarregar a aba antiga e as duas anotarem sem internet na mesma conta, vale o guardado da última que gravou.
- Limite: duas abas na versão anterior, as duas com registro feito sem internet. Abrir a versão nova antes de a internet voltar perde o da primeira que gravou, porque a versão anterior já tinha gravado uma por cima da outra. Ao publicar, pedir à pessoa que deixe uma aba só, com internet. Da versão nova para a seguinte não acontece.
- Limite: aba antiga travada por mais de 3 s quando a nova abre perde o que foi anotado nela no último 0,9 s.
- Limite: recarregar com Ctrl+Shift+R logo na publicação abre a nova sem o service worker, e a aba antiga não recarrega. Sem internet nas duas, vale o guardado da última que gravou.
- Sair da conta vale só para este aparelho (`signOut({scope: 'local'})`). Os outros continuam na conta.
- `N.rpc` e `N.novaSenha` dão erro ("A conta mudou neste aparelho.") se a conta mudou na espera. A tela não mostra esse resultado para a conta seguinte.
- O que uma aba envia enquanto a outra baixa continua na tela das duas.
- Série mexida numa aba no instante em que a outra apaga o treino sai junto com o treino.
- Limite: dois planos criados quase ao mesmo tempo em duas abas aparecem abertos até a próxima leitura do banco, que deixa aberto só o mais novo.
- Campos que o banco só aceita combinando (pausa e término, início e término, faixa de repetições): se a junção de dois aparelhos não combinar, o grupo todo vem de um lado só. Na sessão, do lado que concluiu.
- `N.apaga('tb_serie', linha)` de uma série por fazer só apaga no banco se ela continuar por fazer. Se outro aparelho já a fez, ela volta na descida seguinte. Série que a pessoa viu feita sai como antes. Apagar o exercício ou o treino inteiro continua levando todas as séries.
- Exercício ou check-in criado nos dois aparelhos: vira um só, campo vazio não apaga o preenchido e as notas ficam juntas. Se não couberem, a do aparelho que chegou depois vira recado.
- Voltar para a tela baixa de novo, no mínimo 10 s depois da última descida. `'dados'` sai ao fim de cada descida e quando outra aba grava.
- `N.estado.rejeitados` não conta o conflito que ainda vai ser resolvido na descida seguinte; `N.recusados()` lista tudo e marca esse conflito com `passageira: true`, para a tela não oferecer o descarte dele.

### Baixar só o que mudou (migração 012, `N.baixarTudo`)

- `N.baixar` e `N.baixarNova` pedem ao banco só o que mudou desde a última vez (`fn_mudancas`), num pedido só. Para as telas nada muda: o resultado é igual ao de baixar tudo.
- A **marca** (até onde as mudanças do banco já estão no aparelho) não usa relógio: é o número da transação mais antiga ainda aberta quando o banco respondeu. Gravação que termina atrasada vem na descida seguinte.
- A marca fica no mesmo texto que as linhas (`sinc`, dentro de `ps2:c` e `ps2:z`). Regra: toda linha fora da fila está pelo menos tão nova quanto a marca. Nunca gravar a marca à parte. Ao juntar o guardado de outra aba, vale a mais velha das duas.
- Toda descida confere quantas linhas a conta tem em cada tabela. Se não bate, baixa tudo na hora.
- O app baixa a conta inteira: na primeira vez; uma vez por semana; se o relógio do aparelho voltou; depois de `N.descarta`, de uma exclusão recusada ou de uma linha apagada em outro aparelho enquanto era mudada aqui; quando o banco ganha ou perde tabela; com mais de 2000 linhas mudadas; depois de mais de 45 dias parado; e pelo botão "Sincronizar agora" (`N.baixarTudo()`).
- Banco sem a 012: baixa tudo, como antes, e pergunta de novo depois de 1 hora.
- **Tabela nova que o app baixa** (está em `TAB`): na migração dela, `select privado.fn_liga_mudancas('tb_nome');`. A tabela precisa de `usuario_id`. Sem isso, o app volta a baixar tudo de todas.
- **Migração que muda linhas ou colunas**: gravar em linhas (`update`) já é anotado. Coluna nova com valor padrão e linha nova em lista fixa (`tb_tipo_...`, `tb_regra_treinador`) não são: terminar a migração com `update privado.tb_mudanca_estado set epoca = gen_random_uuid();`, que manda cada aparelho baixar tudo uma vez. O mesmo vale depois de restaurar uma cópia do banco, ou de `truncate` e de desligar gatilhos.

## Tabelas que já existem: campos novos

### tb_sessao (o treino feito): funções 5, 12, 27, 38, 44, 54, 59

| Campo | Formato | Regra |
| --- | --- | --- |
| `treino_id` | uuid ou null | Já existe; agora aceita null = treino vazio ou importado, sem rotina |
| `nome` | texto, 1 a 60 | Obrigatório quando `treino_id` é null. Com rotina, null = nome da rotina |
| `pausa_segundos` | inteiro, 0 a 86400 | Total de pausa já encerrada. Duração = concluida_em − iniciada_em − pausa_segundos |
| `pausada_em` | horário ou null | Preenchido enquanto está em pausa; ao voltar, soma em `pausa_segundos` e vira null. Tem de ser null ao concluir |
| `eh_deload` | booleano | **A marca de deload vale por treino feito.** true = não conta como queda de força |
| `prontidao_aplicada` | booleano | true = a pessoa aceitou o ajuste do dia (função 59); desfazer = false |
| `importacao_id` | uuid ou null | De qual importação veio |
| `perna_poupada` | booleano ou null | Da 018. true = a pessoa aceitou poupar a perna depois de um dia forte de luta, corrida ou esporte: só os exercícios de perna valem como carga segurada (`T.doExercicio`) |

- Agora cabe mais de um treino por dia, inclusive da mesma rotina. `T.sessaoDe(treino, data)` devolve só o primeiro.
- A nota do treino continua em `observacao` (até 600).

### tb_sessao_exercicio (exercício do treino feito): funções 7, 9, 11

| Campo | Formato | Regra |
| --- | --- | --- |
| `grupo_superserie` | inteiro, 1 a 20 | Mesmo número no mesmo treino = mesma supersérie. null = sozinho |
| `observacao` | texto, até 300 | Nota só daquele dia. A nota fixa continua em `tb_exercicio.anotacao` |

- `ordem` continua única por treino, mas o banco só confere no fim do envio: pode trocar 1 com 2 gravando as duas linhas. Vale também para `tb_serie`, `tb_treino` e `tb_treino_exercicio`.
- Trocar de exercício: mude `exercicio_id` e mantenha `treino_exercicio_id`.

### tb_serie: funções 6, 8

| Campo | Formato | Regra |
| --- | --- | --- |
| `tipo_serie_id` | texto | Além de `trabalho` e `aquecimento`: `falha` e `drop`. Os dois contam volume |
| `tempo_segundos` | inteiro, 1 a 86400 | **Duração da série** |
| `distancia_m` | número, até 1 casa, maior que 0 e até 500000 | Em metros |

- Série concluída precisa de pelo menos um: `repeticoes`, `tempo_segundos` ou `distancia_m`. Em série por tempo, `repeticoes` fica null (hoje `T.feita` exige repetições: precisa mudar junto).
- `carga_kg` já aceita 2 casas decimais. Em `corpo_ajuda` ela é o peso da ajuda, positivo.
- Limites mais largos: `ordem` até 50 (era 20) e `repeticoes` até 1000 (era 200).

### tb_exercicio: funções 8, 34, 54, 62

| Campo | Formato | Regra |
| --- | --- | --- |
| `tipo_registro_id` | texto (tabela abaixo) | **Diz se o exercício é medido por tempo.** null = `corpo_reps` se o equipamento é `peso_corporal`, senão `carga_reps` |
| `catalogo_id` | texto, 1 a 60 | Item do catálogo, ex.: `supino-reto-barra`. null = criado pela pessoa. Pode repetir (duplicar) |
| `progressao_desligada` | booleano | true = repete a última carga e não recebe sugestão |
| `importacao_id` | uuid ou null | Criado por uma importação |

O nome continua único por conta.

**`tb_tipo_registro`** (domínio, só leitura): `tipo_registro_id, nome, usa_carga, usa_repeticoes, usa_tempo, usa_distancia, ordem`

| id | Carga | Repetições | Tempo | Distância |
| --- | --- | --- | --- | --- |
| `carga_reps` | sim | sim | | |
| `corpo_reps` | | sim | | |
| `corpo_lastro` | sim | sim | | |
| `corpo_ajuda` | sim (ajuda) | sim | | |
| `tempo` | | | sim | |
| `tempo_carga` | sim | | sim | |
| `distancia_tempo` | | | sim | sim |
| `distancia_carga` | sim | | | sim |

Medido por tempo = `usa_tempo` do tipo.

### tb_tipo_equipamento: linhas novas

`kettlebell` (sobe de 4 em 4 kg), `elastico` (0), `anilha` (2,5), `suspensao` (0), `outro` (2,5). Nenhum é por lado.
Os grupos musculares continuam os 10 de hoje.

### tb_treino_exercicio (a rotina): funções 7, 22

| Campo | Formato | Regra |
| --- | --- | --- |
| `grupo_superserie` | inteiro, 1 a 20 | Igual ao do treino feito |
| `observacao` | texto, até 300 | Nota fixa do exercício naquela rotina |

`series_alvo`, `repeticoes_min` e `repeticoes_max` continuam obrigatórios. Em exercício por tempo ou distância, deixe valores válidos (ex.: 8 e 12), a tela ignora, e o alvo vai em `tb_treino_serie`.

### tb_plano: função 20

| Campo | Formato | Regra |
| --- | --- | --- |
| `plano_guardado_id` | uuid ou null | De qual plano guardado veio o plano em uso |

### tb_medicao: funções 50, 54

- `importacao_id` (uuid ou null).
- Indicadores novos: `ombros_cm`, `abdomen_cm`, `braco_esquerdo_cm`, `braco_direito_cm`, `antebraco_esquerdo_cm`, `antebraco_direito_cm`, `coxa_esquerda_cm`, `coxa_direita_cm`, `panturrilha_esquerda_cm`, `panturrilha_direita_cm`, `gordura_pct` (2 a 70).
- `braco_cm` e `coxa_cm` continuam valendo para o que já foi gravado.
- Uma medição por indicador e dia, como hoje. Ao importar, pule o dia que já tem valor.

### tb_regra_treinador: linhas novas (para poder dispensar o aviso)

`prontidao_baixa`, `retorno_treino`, `veredito_semana`, `ciclo_treino`, `troca_por_dor`, `variar_exercicio`.

## Tabelas novas

### tb_preferencia_treino (uma linha por conta): funções 14 a 17

| Campo | Formato | Padrão |
| --- | --- | --- |
| `usuario_id` | chave | |
| `unidade` | `kg` ou `lb` | `kg` |
| `barra_kg`, `smith_kg`, `maquina_anilha_kg` | número, 0 a 100, 2 casas | 20, 0, 0 |
| `anilhas_kg` | lista de 1 a 12 números | [25,20,15,10,5,2.5,1.25] |
| `anilhas_lb` | lista de 1 a 12 números, em libras | [45,35,25,10,5,2.5] |
| `aquecimento` | lista de 0 a 6 `{"pct": 0 a 95, "reps": 1 a 30}` | [{"pct":50,"reps":8},{"pct":70,"reps":4},{"pct":85,"reps":2}] |
| `descanso_padrao_segundos` | inteiro, 15 a 600 | 90 |
| `som`, `vibracao`, `tela_acesa` | booleano | true |
| `ultima_vez` | `rotina` ou `qualquer` | `qualquer` |

### tb_preferencia_programa (uma linha por conta): funções 24, 29

| Campo | Formato | Padrão |
| --- | --- | --- |
| `usuario_id` | chave | |
| `objetivo` | `hipertrofia`, `forca`, `resistencia` ou `saude` | null = nunca respondeu |
| `nivel` | `iniciante`, `intermediario` ou `avancado` | null |
| `dias_semana` | inteiro, 1 a 7 | null |
| `minutos_treino` | inteiro, 15 a 180 | null |
| `equipamentos` | lista de `tipo_equipamento_id` | [] = todos |
| `musculos_foco` | lista de `grupo_muscular_id` | [] |
| `variedade` | `manter`, `por_ciclo` ou `toda_semana` | `manter` |
| `exercicios_recusados` | lista de até 500: `catalogo_id` ou, se não houver, `exercicio_id` | [] |

### tb_preferencia_tela (uma linha por conta, migração 019): o jeito de cada um

| Campo | Formato | Padrão |
| --- | --- | --- |
| `usuario_id` | chave | |
| `objetivo` | id de `PRG.OBJETIVOS`, até 30 letras. O banco não confere a lista: id desconhecido o app ignora | null = o app deduz do plano e da fase |
| `tom` | `parceiro`, `direto` ou `nenhum` | `parceiro` |
| `treino_foco` | booleano: uma série por tela no treino | false |
| `hoje_ordem` | lista de até 40 ids de bloco do Hoje, na ordem; `-` na frente = fora da tela | null = ordem do app |
| `aparencia` | objeto do `TEMA.guardavel()`, até 600 letras | null |

Sem a tabela no banco, `JT` (site/js/jeito.js) guarda o mesmo em `ps2:jeito:<conta>` e leva para a conta quando ela aparecer.

### tb_plano_guardado: função 20

| Campo | Formato | Regra |
| --- | --- | --- |
| `plano_guardado_id` | uuid, chave | |
| `nome` | texto, 2 a 80 | |
| `pasta` | texto, 1 a 40, ou null | Mesma palavra = mesma pasta |
| `conteudo` | objeto JSON, até 100 mil caracteres | O rascunho do editor: `{nome, treinos: [{nome, foco, dias, ex: [...]}]}` |
| `criado_em`, `atualizado_em` | horário | |

- Guardar = gravar o rascunho aqui. Usar = `PL.salvar(rascunho)`, que já abre versão nova sem mexer no histórico, e gravar `tb_plano.plano_guardado_id`.
- Não guarde plano como linha fechada de `tb_plano`: `limparVazios` apaga plano fechado que nunca teve treino, inclusive num aparelho com a versão antiga do app.
- Dentro de `conteudo`, a frente Rotinas decide os campos. O mesmo formato serve para o arquivo da função 23.

### tb_treino_serie (alvo por série na rotina): funções 6, 8, 22

| Campo | Formato |
| --- | --- |
| `treino_serie_id` | uuid, chave |
| `treino_exercicio_id` | uuid; some junto com o exercício da rotina |
| `ordem` | inteiro, 1 a 50, única no exercício |
| `tipo_serie_id` | como em `tb_serie`; padrão `trabalho` |
| `carga_kg` | número, 0 a 1000, ou null |
| `repeticoes_min`, `repeticoes_max` | inteiro, 1 a 1000, ou null; máximo ≥ mínimo |
| `rir_alvo` | inteiro, 0 a 10, ou null |
| `tempo_segundos`, `distancia_m` | como em `tb_serie`, ou null |

Sem linha aqui, vale o alvo único de `tb_treino_exercicio`. Com linhas, `series_alvo` = quantas delas não são aquecimento (de 1 a 10).

### tb_ciclo (ciclo de semanas com deload): função 27

| Campo | Formato | Regra |
| --- | --- | --- |
| `ciclo_id` | uuid, chave | |
| `data_inicio` | data | Sempre segunda-feira |
| `semanas` | inteiro, 2 a 12 | Conta a de deload, que é a última |
| `rir_inicial`, `rir_final` | inteiro, 0 a 5 | Sobra da primeira e da última semana de treino pesado |
| `semanas_adiadas` | inteiro, 0 a 4 | Padrão 0. Adiar = somar 1 |
| `deload_pulado` | booleano | Padrão false |
| `data_fim` | data ou null | null = em andamento; só um por conta |

Semana do ciclo = dias desde `data_inicio` ÷ 7 + 1. Deload na semana `semanas + semanas_adiadas`, salvo se pulado. O treino feito nela grava `tb_sessao.eh_deload = true`.

### tb_importacao: função 54

| Campo | Formato |
| --- | --- |
| `importacao_id` | uuid, chave |
| `origem` | `strong`, `hevy` ou `shape` (arquivo do próprio app) |
| `nome_arquivo` | texto, até 120, ou null |
| `importada_em` | horário |

- Desfazer = `N.apagaArvore('tb_importacao', linha)`: leva os treinos, exercícios feitos, séries e medições dela. Os exercícios criados por ela ficam, sem o vínculo; antes de desfazer, liste os que não têm outro uso e apague com `N.apagaArvore('tb_exercicio', e)` depois.
- Não duplicar: use `U.uuidDe('imp:' + origem + ':' + horário + ':' + título)` como `sessao_id` e pule o que `N.por('tb_sessao', id)` já achar.
- Ordem de gravação: importação, exercícios, treinos, exercícios do treino, séries.
- **Espaço no aparelho:** o navegador guarda cerca de 5 milhões de caracteres por site. Quando o histórico não cabe por extenso (`ps2:c`), o núcleo guarda em formato compacto (`ps2:z`): 27 mil séries ocupam uns 2 milhões. Não leia essas chaves direto; use `N.linhas`.

### tb_cardio e tb_pausa (migração 018): semana única e pausa

`tb_cardio` guarda também luta e esporte. A linha é a de sempre, com um campo a mais; quem só soma minutos não muda nada.

| Campo | Formato | Regra |
| --- | --- | --- |
| `tb_cardio.esforco` | inteiro, 1 a 10, ou ausente | Quanto cansou. Só vai ao banco quando a pessoa diz |
| `tb_cardio.tipo_cardio_id` | novos: `luta_em_pe`, `luta_de_chao`, `futebol`, `quadra`, `outra` | Leia o nome em `tb_tipo_cardio`. `T.temAtividades()` diz se o banco já os conhece |

`tb_pausa`: `pausa_id`, `motivo` (`doenca`, `lesao`, `viagem`, `ferias`, `outro`), `data_inicio`, `data_volta` (o dia em que volta: já não é pausa), `criado_em`.

- `T.pausa(data)` devolve a pausa daquele dia ou null; `T.diasDePausa(de, ate)` conta os dias. Tela ou aviso novo que cobra treino, dieta ou registro consulta uma das duas.
- Esforço da semana = minutos × esforço, somando treino e atividade (`T.semanaUnica`). Compara a pessoa com ela mesma; não vender como medida exata, e na musculação é fraca.
- Dor alta, peso fora do saudável e meta batida avisam mesmo em pausa. Dia de pausa sai da aderência, da meta da semana e do ciclo; semana com pausa não quebra a sequência.

### tb_lugar (migração 020): lugares de treino

| Campo | Formato | Padrão |
| --- | --- | --- |
| `lugar_id` | uuid, chave. O app usa `U.uuidDe('lugar:' + tipo)`, para dois aparelhos sem internet criarem a mesma "Casa" | |
| `nome` | texto, 1 a 40 | |
| `tipo` | `academia`, `casa`, `viagem` ou `outro` | `outro` |
| `equipamentos` | ids de `tb_tipo_equipamento` e apoios (`banco`, `barra_fixa`, `paralelas`, `suporte`, `esteira`) | vazia = tem de tudo |
| `barra_kg`, `smith_kg`, `maquina_anilha_kg`, `anilhas_kg`, `anilhas_lb` | iguais aos de `tb_preferencia_treino`; no lugar, valem estes | |
| `barra_max_kg` | número acima de 0 ou null | null = sem limite |
| `halteres_kg`, `kettlebells_kg` | até 40 pesos | vazia = qualquer peso |
| `ativo` | booleano. Lugar tirado fica, porque o treino feito nele diz com que pesos foi | true |

- `tb_preferencia_treino.lugar_id` = onde a pessoa treina agora; `tb_sessao.lugar_id` = onde o treino foi feito. Sem chave estrangeira de propósito: id que não existe vale como "sem lugar".
- Leia por `LU.atual()` e `LU.doTreino(sessao)`; barra e anilhas, por `AJ.treino.ler()`, que já devolve as do lugar.

### Cardápio da semana (migração 020)

- `tb_cardapio_item.dia_semana`: 0 domingo a 6 sábado, ou null = todos os dias. Quem soma o cardápio precisa somar um dia, não a tabela inteira.
- `tb_cardapio_item.cardapio_item_id`: os 18 primeiros caracteres dizem de que montagem o item é (UUID versão 7: a hora). Dois aparelhos podem gravar dois cardápios ao mesmo tempo, e só o mais novo vale. Quem lê a tabela passa por `DIETA.emUso(itens)`; quem grava um cardápio inteiro usa `DIETA.novaMontagem` e `DIETA.idNa`.
- "Comi isso" grava `tb_refeicao` com id que sai do dia, da refeição e do item (`U.uuidDe`): marcar nos dois aparelhos é uma linha só.
- `tb_preferencia_dieta.gastar_pouco`: booleano, padrão false.
- O app só manda essas colunas quando `N.tem('tb_lugar')`.

### Aparelho: funções 56, 58

Nomes e formatos de `../aparelho/contrato-banco.md`, sem mudança. O que ficou decidido além dele:

- **Fotos (51):** saíram da versão por decisão do Johnn em 28/12/2026. O pacote não tem tabela de foto nem usa o armazenamento de arquivos do Supabase.
- **Batimentos:** como no contrato.
- **`tb_aviso`:** `usuario_id, tipo_aviso_id, ativo, horario, fuso`. Fuso desconhecido é recusado. `fechar_semana` sai no domingo, se o check-in daquela semana ainda não foi feito.
- **Lembretes da 021:** `agua_manha` e `agua_tarde` (só para quem está atrás da meta espalhada das 7h às 21h) e `dormir`. O texto não diz quanto a pessoa bebeu ou dormiu. Os botões do aviso anotam sem abrir o app: o service worker guarda em IndexedDB (`shape-registros`) e `js/registros.js` recolhe quando o app abre.
- **Água (021), `tb_agua`:** `agua_id`, `usuario_id`, `data_agua`, `ml`, `eh_total`, `registrado_em`. Cada toque é uma linha, com o código criado no aparelho: dois aparelhos somam, reenviar não repete e desfazer apaga só a linha dele. `eh_total` é o total escrito à mão: vale no lugar do que veio antes, e os goles seguintes somam nele. Teto de 15 L por dia.
  - O banco mantém o total do dia em `tb_medicao` (`agua_l`), por gatilho. Lembretes, painéis e a versão anterior do app leem de lá. Total gravado direto em `tb_medicao` (versão anterior, planilha) vira uma linha `eh_total`; total apagado leva as linhas do dia.
  - No app, ler sempre por `T.medicao('agua_l', dia)` e `T.medicoes('agua_l')`, e gravar por `registra()` (total) ou `T.poeAgua(dia, ml)` (gole). Não gravar `agua_l` em `tb_medicao`.
  - `T.temAgua()` diz se a soma vale neste aparelho. Ela só liga depois de uma descida com a fila vazia (`N.estado.limpa`); sem conta, ou sem a 021 no banco, vale o total em `tb_medicao`, como antes.
  - Limite: a versão anterior do app continua gravando o total, e pode apagar o gole do outro aparelho se estiver desatualizada.
- **Cochilo:** soma ao `sono_h` do dia. Com internet, o app confere o banco antes de somar. Dois aparelhos sem internet ainda ficam com o último valor de sono, passos e peso, que são valores do dia e não somas.
- **Horários do sono (021):** indicadores `deitou_min` e `acordou_min` em `tb_medicao`, em minutos contados do meio-dia da véspera (23:00 = 660, 6:30 = 1110). Só valem quando `RD.temHoras()` é verdadeiro. `sono_h` continua sendo a duração.
- **`tb_aparelho_push`:** só pelas funções `fn_registrar_aparelho(p_endereco, p_p256dh, p_auth, p_nome)` e `fn_remover_aparelho(p_endereco)`. A conta só lê as próprias linhas. Até 10 aparelhos por conta; o mais antigo sai.
- **Envio:** o agendador roda a cada 15 minutos e só chama a função de borda `enviar-avisos` quando há aviso vencido. Ela recebe o segredo no cabeçalho `x-avisos-segredo` e chama, com a chave de serviço:
  - `fn_avisos_a_enviar()` → `{tipo_aviso_id, treino_nome, endereco, chave_p256dh, chave_auth}`, uma linha por aparelho, já marcadas como enviadas no dia;
  - `fn_aparelho_recusado(p_endereco)` quando o serviço responder que o endereço não existe mais (404 ou 410).
