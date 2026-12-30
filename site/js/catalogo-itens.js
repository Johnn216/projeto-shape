// Os exercícios do catálogo, agrupados por família de movimento. Só dados: quem monta, busca e liga com a conta é o catalogo.js.
// familia(id, o que é igual em todas, variações). Campos da família, que cada variação pode trocar no último item:
//   c composto | m músculos, o primeiro conta série inteira e os outros meia (* no primeiro = também conta meia, porque o alvo fica fora dos 10 grupos)
//   alvo músculo fora dos 10 grupos (trapezio, lombar, antebraco, manguito, adutores, tibial) | d desenho (desenhos.js) | um carga numa mão só
//   reg jeito de registrar | pr fim da preparação | exec execução | erro erro comum | ap outros nomes para a busca
// Variação: [nome, equipamento, nome em inglês (A|B quando há mais de um), começo da preparação, {o que ela muda}].
// O nome vira a chave do item, que é para sempre. Para corrigir um nome sem mudar a chave, use {id: 'chave-antiga'}.
(function (g) {
  'use strict';
  const FAMILIAS = [], familia = (id, base, variacoes) => { FAMILIAS.push([id, base, variacoes]); };

  // ===== PEITO =====
  familia('supino-reto', {c: 1, m: 'peito triceps ombros', d: 'supino',
    pr: 'Pés firmes no chão e escápulas juntas contra o banco.',
    exec: 'Desça devagar até a linha do meio do peito, com os cotovelos a uns 45 graus do tronco. Empurre para cima até esticar os braços, sem tirar as costas do banco.',
    erro: 'Quicar a carga no peito ou abrir os cotovelos na linha dos ombros. Desça em dois segundos e pare um instante embaixo.'}, [
    ['Supino reto com barra', 'barra', 'Barbell Bench Press|Bench Press', 'Olhos embaixo da barra e mãos um pouco além da largura dos ombros. Com carga alta, peça alguém para acompanhar.', {ap: 'supino horizontal'}],
    ['Supino reto com halteres', 'halter', 'Dumbbell Bench Press', 'Sente com os halteres nas coxas e deite levando-os junto, até ficarem na linha do peito.'],
    ['Supino reto na máquina', 'maquina', 'Machine Chest Press|Chest Press', 'Ajuste o banco para as pegas ficarem na linha do meio do peito.', {d: 'supino-sentado', pr: 'Costas inteiras no encosto e pés no chão.', erro: 'Travar os cotovelos com tranco no fim ou deixar os ombros subirem e irem para a frente.'}],
    ['Supino reto no smith', 'smith', 'Smith Machine Bench Press', 'Posicione o banco para a barra descer no meio do peito e gire a barra para soltar as travas.'],
    ['Supino reto articulado', 'maquina_anilha', 'Hammer Strength Chest Press|Plate Loaded Chest Press|Iso-Lateral Chest Press', 'Coloque a mesma carga dos dois lados e alinhe as pegas com o meio do peito.', {d: 'supino-sentado', pr: 'Costas inteiras no encosto e pés no chão.'}],
    ['Supino reto na polia', 'polia', 'Cable Bench Press', 'Banco no centro do crossover, com as polias embaixo e uma pega em cada mão.'],
    ['Supino com pegada neutra e halteres', 'halter', 'Neutral Grip Dumbbell Bench Press|Hammer Grip Dumbbell Bench Press', 'Palmas viradas uma para a outra e cotovelos mais perto do corpo. Costuma ser mais confortável para o ombro.'],
    ['Supino unilateral com halter', 'halter', 'One Arm Dumbbell Bench Press|Single Arm Dumbbell Bench Press', 'Um halter só. Aperte o abdômen e apoie bem os pés para o corpo não girar.', {um: 1}],
    ['Supino no chão com barra', 'barra', 'Floor Press Barbell', 'Deite no chão dentro do suporte. O braço encosta no chão e limita a descida, o que poupa o ombro. Com carga alta, peça alguém para acompanhar.', {pr: 'Escápulas juntas e pés apoiados.', exec: 'Desça devagar até o braço encostar de leve no chão, com os cotovelos a uns 45 graus do tronco. Empurre para cima até esticar os braços.', erro: 'Bater o braço no chão ou relaxar embaixo. Encoste com controle, pare um instante e empurre.', ap: 'floor press'}],
    ['Supino no chão com halteres', 'halter', 'Dumbbell Floor Press', 'Deite no chão com joelhos dobrados. O braço encosta no chão e limita a descida, o que poupa o ombro.', {pr: 'Escápulas juntas e pés apoiados.', exec: 'Desça devagar até o braço encostar de leve no chão, com os cotovelos a uns 45 graus do tronco. Empurre para cima até esticar os braços.', erro: 'Bater o braço no chão ou relaxar embaixo. Encoste com controle, pare um instante e empurre.'}],
    ['Supino com pausa', 'barra', 'Paused Bench Press|Bench Press Pause', 'Monte o supino normal com uns 10% menos carga: a barra vai parar dois segundos no peito em toda repetição. Peça alguém para acompanhar.'],
    ['Supino com elástico', 'elastico', 'Band Bench Press|Band Chest Press', 'Passe o elástico por baixo do banco ou das costas e segure uma ponta em cada mão.'],
    ['Supino em pé na polia', 'polia', 'Standing Cable Chest Press', 'Polias na altura do peito, um pé à frente do outro.', {d: 'supino-em-pe', pr: 'Tronco levemente inclinado para a frente e abdômen firme.', exec: 'Empurre as pegas para a frente até esticar os braços e volte devagar até as mãos chegarem ao lado do peito.', erro: 'Deixar o tronco balançar ou a carga puxar os ombros para trás.'}],
    ['Supino em pé com elástico', 'elastico', 'Standing Band Chest Press', 'Prenda o elástico atrás de você na altura do peito, um pé à frente do outro.', {d: 'supino-em-pe', pr: 'Tronco levemente inclinado para a frente e abdômen firme.', exec: 'Empurre as pontas para a frente até esticar os braços e volte devagar até as mãos chegarem ao lado do peito.', erro: 'Deixar o tronco balançar ou soltar a volta de uma vez.'}]]);
  familia('supino-inclinado', {c: 1, m: 'peito ombros triceps', d: 'supino-inclinado',
    pr: 'Banco a 30 graus, pés no chão e escápulas juntas.',
    exec: 'Desça controlando até a parte alta do peito, com os cotovelos a uns 45 graus do tronco. Empurre para cima até esticar os braços.',
    erro: 'Inclinar demais o banco, o que passa o trabalho para o ombro, ou tirar o quadril do banco para empurrar.'}, [
    ['Supino inclinado com barra', 'barra', 'Barbell Incline Bench Press|Incline Bench Press', 'Mãos um pouco além da largura dos ombros e barra na linha da clavícula. Com carga alta, peça alguém para acompanhar.'],
    ['Supino inclinado com halteres', 'halter', 'Incline Dumbbell Press|Incline Bench Press Dumbbell', 'Leve os halteres até o peito com ajuda das coxas. Se o ombro incomodar, gire para a pegada neutra.'],
    ['Supino inclinado na máquina', 'maquina', 'Incline Chest Press Machine|Machine Incline Press', 'Ajuste o banco para as pegas ficarem na linha da parte alta do peito.', {pr: 'Costas inteiras no encosto.'}],
    ['Supino inclinado no smith', 'smith', 'Smith Machine Incline Bench Press', 'Posicione o banco para a barra descer logo abaixo da clavícula.'],
    ['Supino inclinado articulado', 'maquina_anilha', 'Hammer Strength Incline Press|Iso-Lateral Incline Press', 'Mesma carga dos dois lados e pegas na linha da parte alta do peito.', {pr: 'Costas inteiras no encosto.'}],
    ['Supino inclinado na polia', 'polia', 'Cable Incline Bench Press', 'Banco inclinado entre as polias baixas, uma pega em cada mão.'],
    ['Supino inclinado com pegada neutra', 'halter', 'Incline Hammer Press|Incline Neutral Grip Dumbbell Press', 'Palmas viradas uma para a outra, halteres ao lado do peito.']]);
  familia('supino-declinado', {c: 1, m: 'peito triceps', d: 'supino-declinado',
    pr: 'Pernas presas nos apoios e escápulas juntas.',
    exec: 'Desça até a parte baixa do peito, com os cotovelos perto do corpo, e empurre até esticar os braços.',
    erro: 'Descer na direção do pescoço ou levantar da posição com pressa. Sente devagar no fim, porque a cabeça fica mais baixa.'}, [
    ['Supino declinado com barra', 'barra', 'Barbell Decline Bench Press|Decline Bench Press', 'Banco com 15 a 20 graus de declive e alguém por perto para tirar a barra.'],
    ['Supino declinado com halteres', 'halter', 'Decline Dumbbell Bench Press', 'Segure os halteres no peito e deite devagar.'],
    ['Supino declinado no smith', 'smith', 'Smith Machine Decline Press', 'Alinhe o banco para a barra tocar a parte baixa do peito.'],
    ['Supino declinado na máquina', 'maquina', 'Decline Chest Press Machine', 'Ajuste o banco para as pegas ficarem na linha da parte baixa do peito.', {d: 'supino-sentado', pr: 'Costas inteiras no encosto.', erro: 'Levantar os ombros enquanto empurra ou soltar a volta de uma vez.'}]]);
  familia('crucifixo', {m: 'peito', d: 'crucifixo',
    pr: 'Cotovelos levemente dobrados, sempre no mesmo ângulo.',
    exec: 'Abra os braços em arco até sentir o peito alongar e feche pelo mesmo caminho, como num abraço.',
    erro: 'Dobrar e esticar os cotovelos, o que transforma o exercício em supino, ou descer além do que o ombro aceita.'}, [
    ['Crucifixo reto com halteres', 'halter', 'Dumbbell Flyes|Chest Fly Dumbbell', 'Deite com os halteres acima do peito e as palmas viradas uma para a outra.'],
    ['Crucifixo inclinado com halteres', 'halter', 'Incline Dumbbell Flyes|Incline Chest Fly', 'Banco a 30 graus, halteres acima da parte alta do peito.'],
    ['Crucifixo declinado com halteres', 'halter', 'Decline Dumbbell Flyes', 'Pernas presas no banco declinado, halteres acima da parte baixa do peito.'],
    ['Crucifixo na máquina', 'maquina', 'Butterfly|Butterfly (Pec Deck)|Pec Deck|Machine Fly|Chest Fly Machine', 'Ajuste o banco para as mãos ficarem na altura do peito, com as costas no encosto.', {d: 'voador', ap: 'voador peck deck'}],
    ['Crucifixo reto na polia', 'polia', 'Flat Bench Cable Flyes', 'Banco no centro do crossover, polias embaixo, palmas viradas para cima.'],
    ['Crucifixo inclinado na polia', 'polia', 'Incline Cable Flye', 'Banco inclinado entre as polias baixas, palmas viradas para cima.']]);
  familia('crossover', {m: 'peito', d: 'crossover',
    pr: 'Um pé à frente, tronco firme e cotovelos levemente dobrados.',
    exec: 'Junte as mãos à frente do corpo em arco, aperte o peito um instante e volte devagar até sentir alongar.',
    erro: 'Usar o peso do corpo para empurrar ou deixar os cotovelos dobrarem no meio do movimento.'}, [
    ['Crossover na polia alta', 'polia', 'Cable Crossover|Cable Fly Crossovers|High Cable Fly', 'Polias no alto. As mãos terminam na altura do quadril.'],
    ['Crossover na polia média', 'polia', 'Standing Cable Fly|Cable Chest Fly', 'Polias na altura do peito. As mãos terminam à frente do peito.', {d: 'crossover-medio'}],
    ['Crossover na polia baixa', 'polia', 'Low Cable Crossover|Low to High Cable Fly', 'Polias embaixo. As mãos terminam na altura do queixo.', {d: 'crossover-baixo'}],
    ['Crossover unilateral na polia', 'polia', 'Single Arm Cable Crossover', 'Uma polia só, na altura do peito, com a outra mão na cintura.', {d: 'crossover-medio', um: 1}],
    ['Crucifixo com elástico', 'elastico', 'Band Chest Fly', 'Prenda o elástico atrás de você, na altura do peito.', {d: 'crossover-medio'}],
    ['Crucifixo na fita de suspensão', 'suspensao', 'TRX Chest Fly|Suspended Fly', 'Corpo inclinado para a frente, uma alça em cada mão. Quanto mais inclinado, mais pesado.', {d: 'crossover-medio'}]]);
  familia('flexao', {c: 1, m: 'peito triceps ombros abdomen', d: 'flexao',
    pr: 'Corpo reto da cabeça aos pés, com abdômen e glúteos firmes.',
    exec: 'Desça até o peito quase tocar o apoio, com os cotovelos a uns 45 graus do tronco, e empurre até esticar os braços.',
    erro: 'Deixar o quadril cair ou subir e fazer só meia descida. Se faltar força, use um apoio mais alto.'}, [
    ['Flexão de braço', 'peso_corporal', 'Push Up|Pushups', 'Mãos um pouco além da largura dos ombros.', {ap: 'apoio'}],
    ['Flexão com joelhos no chão', 'peso_corporal', 'Knee Push Up', 'Joelhos no chão e corpo reto da cabeça aos joelhos.', {d: 'flexao-joelhos', pr: 'Abdômen firme e mãos um pouco além da largura dos ombros.'}],
    ['Flexão inclinada', 'peso_corporal', 'Incline Push Up', 'Mãos num banco ou numa barra. Quanto mais alto o apoio, mais fácil.', {d: 'flexao-inclinada'}],
    ['Flexão na parede', 'peso_corporal', 'Wall Push Up', 'Mãos na parede na altura dos ombros e pés a dois passos dela. É o começo mais leve da flexão.', {d: 'flexao-parede', exec: 'Dobre os cotovelos até o rosto chegar perto da parede e empurre de volta até esticar os braços.', erro: 'Dobrar o quadril ou deixar os ombros subirem.'}],
    ['Flexão declinada', 'peso_corporal', 'Decline Push Up', 'Pés em cima de um banco e mãos no chão.', {d: 'flexao-declinada', m: 'peito ombros triceps abdomen'}],
    ['Flexão diamante', 'peso_corporal', 'Diamond Push Up|Close Grip Push Up', 'Mãos juntas embaixo do peito, com polegares e indicadores se tocando.', {m: 'triceps peito ombros', exec: 'Desça até o peito quase tocar as mãos, com os cotovelos perto do corpo, e empurre até esticar os braços.'}],
    ['Flexão aberta', 'peso_corporal', 'Wide Push Up', 'Mãos bem além da largura dos ombros.'],
    ['Flexão arqueiro', 'peso_corporal', 'Archer Push Up', 'Mãos bem afastadas. Um braço dobra e o outro fica esticado ao lado.', {exec: 'Desça na direção de uma das mãos, com o outro braço esticado, e empurre de volta ao centro. Alterne os lados.'}],
    ['Flexão explosiva', 'peso_corporal', 'Clap Push Up|Plyometric Push Up', 'Mesma posição da flexão, num piso que não escorregue.', {exec: 'Desça controlando e empurre com força até as mãos saírem do chão. Amorteça a volta dobrando os cotovelos.', erro: 'Cair com os braços travados ou continuar depois que a velocidade cai.'}],
    ['Flexão com lastro', 'anilha', 'Weighted Push Up|Push Up Weighted', 'Peça para alguém pôr a anilha no meio das costas, ou use colete.', {reg: 'corpo_lastro'}],
    ['Flexão com elástico', 'elastico', 'Band Push Up', 'Passe o elástico pelas costas e prenda uma ponta embaixo de cada mão.'],
    ['Flexão na fita de suspensão', 'suspensao', 'TRX Push Up|Suspended Push Up', 'Segure as alças com os braços esticados e o corpo inclinado.', {d: 'flexao-inclinada'}],
    ['Flexão Spiderman', 'peso_corporal', 'Spiderman Push Up', 'Mesma posição da flexão, com espaço livre dos lados.', {exec: 'Enquanto desce, leve um joelho na direção do cotovelo do mesmo lado. Volte o pé ao subir e troque de perna.'}]]);
  familia('paralelas', {c: 1, m: 'peito triceps ombros', d: 'paralelas', reg: 'corpo_reps',
    pr: 'Braços esticados e ombros longe das orelhas.',
    exec: 'Desça dobrando os cotovelos até o braço ficar paralelo ao chão e empurre até esticar.',
    erro: 'Descer mais do que o ombro aceita ou subir balançando as pernas.'}, [
    ['Paralelas para peito', 'peso_corporal', 'Chest Dip|Dips Chest Version', 'Incline o tronco para a frente e deixe os cotovelos abrirem um pouco.', {ap: 'mergulho dips'}],
    ['Paralelas para peito com lastro', 'peso_corporal', 'Chest Dip Weighted|Weighted Dips', 'Prenda a anilha no cinto e incline o tronco para a frente.', {reg: 'corpo_lastro'}],
    ['Paralelas assistidas na máquina', 'maquina', 'Assisted Dip|Chest Dip Assisted|Dip Machine Assisted', 'Joelhos no apoio. Aqui a carga é a ajuda: quanto maior, mais fácil.', {reg: 'corpo_ajuda'}],
    ['Paralelas para tríceps', 'peso_corporal', 'Triceps Dip|Dips Triceps Version', 'Tronco reto e cotovelos apontando para trás.', {m: 'triceps peito ombros', ap: 'mergulho dips'}],
    ['Paralelas para tríceps com lastro', 'peso_corporal', 'Triceps Dip Weighted', 'Prenda a anilha no cinto e mantenha o tronco reto.', {m: 'triceps peito ombros', reg: 'corpo_lastro'}]]);
  familia('pullover', {m: 'peito costas triceps', d: 'pullover',
    pr: 'Deitado, com os pés firmes e os cotovelos levemente dobrados.',
    exec: 'Leve a carga para trás da cabeça em arco, até sentir alongar, e volte até a linha do peito.',
    erro: 'Arquear a lombar para ganhar amplitude ou dobrar os cotovelos na volta.'}, [
    ['Pullover com halter', 'halter', 'Dumbbell Pullover|Straight-Arm Dumbbell Pullover', 'Segure um halter com as duas mãos, acima do peito.', {um: 1}],
    ['Pullover com barra', 'barra', 'Barbell Pullover|Straight-Arm Barbell Pullover', 'Barra acima do peito, mãos na largura dos ombros.'],
    ['Pullover na máquina', 'maquina', 'Machine Pullover|Pullover Machine', 'Ajuste o banco para o ombro ficar na linha do eixo da máquina.', {m: 'costas peito', d: 'braco-reto', pr: 'Cotovelos apoiados nas almofadas e costas no encosto.', exec: 'Empurre com os cotovelos em arco até o quadril e volte devagar até alongar as costas.', erro: 'Puxar com as mãos em vez de empurrar com os cotovelos.'}],
    ['Pullover na polia deitado', 'polia', 'Lying Cable Pullover', 'Banco de costas para a polia baixa, barra acima do peito.', {m: 'costas peito'}]]);
  familia('aperto-peito', {m: 'peito triceps', d: 'supino',
    pr: 'Escápulas juntas e pés firmes.',
    exec: 'Aperte as mãos uma contra a outra o tempo todo enquanto desce até o peito e empurra até esticar os braços.',
    erro: 'Relaxar o aperto no meio do caminho. É ele que faz o peito trabalhar com carga leve.'}, [
    ['Supino com aperto de halteres', 'halter', 'Squeeze Press|Dumbbell Squeeze Press', 'Deite com os halteres encostados um no outro, acima do peito.', {ap: 'squeeze press'}],
    ['Aperto de anilha em pé', 'anilha', 'Plate Press|Svend Press', 'Em pé, com a anilha apertada entre as palmas na altura do peito.', {d: 'supino-em-pe', pr: 'Ombros baixos e abdômen firme.', exec: 'Aperte a anilha entre as mãos e empurre para a frente até esticar os braços. Volte sem relaxar o aperto.', ap: 'svend press'}]]);

  // ===== COSTAS =====
  familia('puxada', {c: 1, m: 'costas biceps', d: 'puxada',
    pr: 'Coxas presas embaixo do apoio e peito aberto.',
    exec: 'Puxe até a parte alta do peito, levando os cotovelos para baixo, e volte devagar até esticar os braços.',
    erro: 'Jogar o tronco para trás para ajudar ou puxar atrás da nuca.'}, [
    ['Puxada frente', 'polia', 'Lat Pulldown|Wide-Grip Lat Pulldown|Lat Pulldown Cable', 'Mãos além da largura dos ombros, palmas para a frente.', {ap: 'pulldown pulley'}],
    ['Puxada com pegada neutra', 'polia', 'Close-Grip Front Lat Pulldown|Lat Pulldown Close Grip|Neutral Grip Lat Pulldown|V-Bar Pulldown', 'Use o triângulo ou a barra com pegas paralelas.', {d: 'puxada-neutra'}],
    ['Puxada supinada', 'polia', 'Underhand Cable Pulldowns|Reverse Grip Lat Pulldown', 'Palmas viradas para você, mãos na largura dos ombros.', {d: 'puxada-neutra', ap: 'pegada invertida'}],
    ['Puxada na máquina', 'maquina', 'Lat Pulldown Machine|Machine Pulldown', 'Ajuste o apoio das coxas e segure as pegas com os braços esticados.'],
    ['Puxada articulada', 'maquina_anilha', 'Iso-Lateral Lat Pulldown|Hammer Strength Lat Pulldown|Plate Loaded Pulldown', 'Mesma carga dos dois lados. Dá para puxar um braço de cada vez.'],
    ['Puxada unilateral na polia', 'polia', 'One Arm Lat Pulldown|Single Arm Lat Pulldown', 'Uma pega só. Deixe a escápula subir no alto para alongar.', {d: 'puxada-neutra'}],
    ['Puxada com elástico', 'elastico', 'Band Lat Pulldown|Band Assisted Lat Pulldown', 'Prenda o elástico no alto de uma porta ou barra e ajoelhe embaixo.', {d: 'puxada-neutra', pr: 'Peito aberto e abdômen firme.'}]]);
  familia('barra-fixa', {c: 1, m: 'costas biceps', d: 'barra-fixa', reg: 'corpo_reps',
    pr: 'Comece pendurado, com os braços esticados e o abdômen firme.',
    exec: 'Puxe os cotovelos para baixo até o queixo passar da barra e desça devagar até esticar os braços.',
    erro: 'Balançar as pernas ou parar no meio da descida.'}, [
    ['Barra fixa', 'peso_corporal', 'Pull Up|Pullups', 'Palmas para a frente, mãos um pouco além da largura dos ombros.', {ap: 'pull up barra pronada'}],
    ['Barra fixa supinada', 'peso_corporal', 'Chin Up|Chin-Up', 'Palmas viradas para você, mãos na largura dos ombros.', {d: 'barra-fixa-fechada', ap: 'chin up'}],
    ['Barra fixa com pegada neutra', 'peso_corporal', 'Neutral Grip Pull Up|V-Bar Pullup', 'Palmas viradas uma para a outra.', {d: 'barra-fixa-fechada'}],
    ['Barra fixa segurando no pano', 'peso_corporal', 'Towel Pull Up|Gi Pull Up', 'Passe duas toalhas ou um quimono firme por cima da barra e segure uma ponta em cada mão.', {d: 'barra-fixa-fechada', ap: 'pegada kimono toalha', erro: 'Usar pano fino ou gasto, que rasga ou escorrega. Teste o pano antes de tirar os pés do chão.'}],
    ['Barra fixa aberta', 'peso_corporal', 'Wide Grip Pull Up|Wide-Grip Pull-Up', 'Mãos bem além da largura dos ombros.'],
    ['Barra fixa com lastro', 'peso_corporal', 'Pull Up Weighted|Weighted Pull Ups', 'Prenda a anilha no cinto ou segure um halter entre os pés.', {reg: 'corpo_lastro'}],
    ['Barra fixa supinada com lastro', 'peso_corporal', 'Chin Up Weighted|Weighted Chin Up', 'Palmas viradas para você e anilha presa no cinto.', {d: 'barra-fixa-fechada', reg: 'corpo_lastro'}],
    ['Barra fixa assistida', 'maquina', 'Pull Up Assisted|Assisted Pull Up|Chin Up Assisted', 'Joelhos no apoio. Aqui a carga é a ajuda: quanto maior, mais fácil.', {d: 'barra-fixa-fechada', reg: 'corpo_ajuda', ap: 'gravitron'}],
    ['Barra fixa com elástico', 'elastico', 'Band Assisted Pull-Up|Pull Up Band', 'Prenda o elástico na barra e apoie um pé ou joelho nele.'],
    ['Barra fixa só a descida', 'peso_corporal', 'Negative Pull Up', 'Use um banco para começar com o queixo acima da barra.', {pr: 'Boa para quem ainda não sobe sozinho.', exec: 'Desça o mais devagar que conseguir, de 3 a 5 segundos, até esticar os braços. Suba de novo pelo banco.', erro: 'Despencar nos últimos centímetros, justamente onde falta força.'}],
    ['Pendurar e puxar as escápulas', 'peso_corporal', 'Scapular Pull Up|Scapular Pull-Up', 'Pendure-se com os braços esticados durante todo o exercício.', {c: 0, m: 'costas', pr: 'Pescoço solto.', exec: 'Sem dobrar os cotovelos, puxe as escápulas para baixo até o corpo subir alguns centímetros. Segure e solte.', erro: 'Dobrar os braços, o que vira uma barra fixa curta.'}]]);
  familia('remada-curvada', {c: 1, m: 'costas biceps posterior', d: 'remada-curvada',
    pr: 'Quadril para trás, joelhos levemente dobrados e coluna reta.',
    exec: 'Puxe a carga até o abdômen, levando os cotovelos para trás, e desça até esticar os braços.',
    erro: 'Subir o tronco a cada repetição ou arredondar a lombar. Se acontecer, reduza a carga.'}, [
    ['Remada curvada com barra', 'barra', 'Bent Over Barbell Row|Barbell Row|Bent Over Row Barbell', 'Palmas para baixo, mãos um pouco além dos joelhos.'],
    ['Remada curvada supinada', 'barra', 'Reverse Grip Bent-Over Rows|Underhand Barbell Row|Yates Row', 'Palmas para a frente e tronco um pouco mais alto.'],
    ['Remada curvada com halteres', 'halter', 'Bent Over Two-Dumbbell Row|Bent Over Row Dumbbell|Dumbbell Row', 'Um halter em cada mão, palmas viradas uma para a outra.'],
    ['Remada curvada no smith', 'smith', 'Smith Machine Bent Over Row', 'Barra na altura dos joelhos para soltar as travas.'],
    ['Remada curvada na polia', 'polia', 'Cable Bent Over Row', 'Polia baixa com barra reta, um passo para trás.'],
    ['Remada curvada com kettlebells', 'kettlebell', 'Two-Arm Kettlebell Row|Kettlebell Row', 'Um kettlebell em cada mão, ao lado dos pés.'],
    ['Remada curvada com elástico', 'elastico', 'Band Bent Over Row', 'Pise no meio do elástico e segure uma ponta em cada mão.'],
    ['Remada Pendlay', 'barra', 'Pendlay Row|Pendlay Row Barbell', 'Tronco paralelo ao chão. A barra volta ao chão em toda repetição.', {ap: 'remada do chao'}],
    ['Remada cavalinho com barra', 'barra', 'T-Bar Row|Bent Over Two-Arm Long Bar Row|Landmine Row', 'Prenda uma ponta da barra no canto e segure o triângulo embaixo da outra.', {ap: 'barra t'}]]);
  familia('remada-apoiada', {c: 1, m: 'costas biceps', d: 'remada-apoiada',
    pr: 'Peito firme no apoio durante toda a série, o que tira a lombar da jogada.',
    exec: 'Puxe com os cotovelos para trás, segure um instante e volte até esticar os braços.',
    erro: 'Descolar o peito do apoio para ganhar impulso.'}, [
    ['Remada cavalinho com apoio', 'maquina_anilha', 'Lying T-Bar Row|T Bar Row Chest Supported', 'Ajuste o apoio para a parte de cima ficar abaixo do pescoço.'],
    ['Remada com apoio no peito', 'maquina', 'Chest Supported Row Machine|Seated Row Machine Chest Supported', 'Ajuste o banco para as pegas ficarem na altura do peito.', {d: 'remada-maquina'}],
    ['Remada no banco inclinado com halteres', 'halter', 'Dumbbell Incline Row|Chest Supported Incline Row|Incline Bench Dumbbell Row', 'Deite de bruços num banco a 45 graus, com os braços pendurados.'],
    ['Remada no banco inclinado com barra', 'barra', 'Incline Bench Barbell Row|Seal Row', 'Deite de bruços num banco a 45 graus, com a barra embaixo.']]);
  familia('remada-baixa', {c: 1, m: 'costas biceps', d: 'remada-baixa',
    pr: 'Pés na plataforma, joelhos levemente dobrados e tronco firme.',
    exec: 'Puxe até o abdômen com os cotovelos para trás e volte devagar, alongando as costas.',
    erro: 'Ir e voltar com o tronco para dar embalo.'}, [
    ['Remada baixa com triângulo', 'polia', 'Seated Cable Rows|Seated Cable Row V Grip|Seated Row Cable|Seated Cable Row - V Grip (Cable)', 'Use o triângulo, com as palmas viradas uma para a outra.'],
    ['Remada baixa com barra', 'polia', 'Seated Cable Row Bar Grip|Seated Cable Row Wide Grip|Seated Cable Row - Bar Grip (Cable)', 'Barra reta, mãos um pouco além da largura dos ombros.'],
    ['Remada baixa supinada', 'polia', 'Seated Cable Row Underhand|Reverse Grip Seated Cable Row', 'Barra reta com as palmas viradas para cima.'],
    ['Remada baixa unilateral', 'polia', 'Seated One-arm Cable Pulley Rows|Single Arm Cable Row', 'Uma pega só. Deixe a escápula ir para a frente na volta.'],
    ['Remada sentado com elástico', 'elastico', 'Seated Band Row|Band Row', 'Sente no chão, com o elástico passado pela sola dos pés.', {cabo: 1}]]);
  familia('remada-maquina', {c: 1, m: 'costas biceps', d: 'remada-maquina',
    pr: 'Peito no apoio e pés firmes no chão.',
    exec: 'Puxe as pegas até a linha do tronco, junte as escápulas um instante e volte até esticar os braços.',
    erro: 'Encolher os ombros ou afastar o peito do apoio.'}, [
    ['Remada na máquina', 'maquina', 'Seated Row Machine|Machine Row', 'Ajuste o banco para as pegas ficarem na altura do abdômen.'],
    ['Remada articulada', 'maquina_anilha', 'Iso-Lateral Row|Leverage Iso Row|Hammer Strength Row', 'Mesma carga dos dois lados. Dá para fazer um braço de cada vez.'],
    ['Remada alta na máquina', 'maquina_anilha', 'Iso-Lateral High Row|Leverage High Row', 'Braços para cima e para a frente, coxas presas no apoio.', {id: 'remada-alta-articulada', exec: 'Puxe de cima para baixo até as mãos chegarem ao lado do peito e volte até esticar os braços.'}]]);
  familia('remada-unilateral', {c: 1, m: 'costas biceps', d: 'remada-unilateral', um: 1,
    pr: 'Coluna reta e quadril de frente para o chão.',
    exec: 'Puxe o cotovelo para trás, rente ao corpo, até a mão chegar perto do quadril. Desça até esticar o braço.',
    erro: 'Girar o tronco para subir mais carga.'}, [
    ['Remada unilateral com halter', 'halter', 'One-Arm Dumbbell Row|Dumbbell Row Single Arm', 'Uma mão e um joelho no banco, o outro pé no chão.', {ap: 'serrote'}],
    ['Remada unilateral na polia', 'polia', 'Kneeling Single-Arm Cable Row|Standing Single Arm Cable Row', 'Polia baixa, uma mão apoiada no banco ou no joelho.'],
    ['Remada unilateral com kettlebell', 'kettlebell', 'One-Arm Kettlebell Row', 'Uma mão apoiada no banco e o kettlebell embaixo do ombro.'],
    ['Remada unilateral com barra', 'barra', 'Meadows Row|One-Arm Long Bar Row|Bent Over One-Arm Long Bar Row', 'Uma ponta da barra presa no canto. Segure a outra ponta com uma mão.', {d: 'remada-curvada', ap: 'meadows'}],
    ['Remada renegada', 'halter', 'Renegade Row|Alternating Renegade Row', 'Posição de flexão, com uma mão em cada halter e pés afastados.', {d: 'prancha-toque', m: 'costas biceps abdomen', pr: 'Corpo reto e glúteos firmes.', erro: 'Deixar o quadril girar. Afaste mais os pés se precisar.'}]]);
  familia('remada-invertida', {c: 1, m: 'costas biceps', d: 'remada-invertida', reg: 'corpo_reps',
    pr: 'Corpo reto da cabeça aos calcanhares.',
    exec: 'Puxe o peito até o apoio, juntando as escápulas, e desça até esticar os braços.',
    erro: 'Deixar o quadril cair. Para facilitar, dobre os joelhos ou suba o apoio.'}, [
    ['Remada invertida na barra', 'peso_corporal', 'Inverted Row|Bodyweight Row', 'Barra presa na altura da cintura. Segure com os braços esticados, corpo embaixo dela.', {ap: 'australiana'}],
    ['Remada na fita de suspensão', 'suspensao', 'TRX Row|Suspended Row|Inverted Row with Straps', 'Segure as alças e incline o corpo para trás. Quanto mais deitado, mais pesado.']]);
  familia('braco-reto', {m: 'costas triceps', d: 'braco-reto',
    pr: 'Tronco inclinado, joelhos levemente dobrados e braços quase esticados.',
    exec: 'Leve a carga em arco até as coxas, sem dobrar os cotovelos, e volte devagar até a altura da cabeça.',
    erro: 'Dobrar os cotovelos, o que vira tríceps, ou balançar o tronco.'}, [
    ['Puxada com braços retos na polia', 'polia', 'Straight-Arm Pulldown|Straight Arm Lat Pulldown Cable', 'Polia alta com barra, um passo para trás.', {ap: 'pulldown braco reto pullover em pe'}],
    ['Puxada com braços retos na corda', 'polia', 'Rope Straight-Arm Pulldown', 'Polia alta com corda. Abra a corda ao lado das coxas no fim.'],
    ['Puxada com braços retos no elástico', 'elastico', 'Band Straight Arm Pulldown', 'Prenda o elástico no alto e dê um passo para trás.']]);
  familia('encolhimento', {m: 'costas*', alvo: 'trapezio', d: 'encolhimento',
    pr: 'Braços esticados e olhar para a frente.',
    exec: 'Suba os ombros na direção das orelhas, segure um segundo e desça devagar.',
    erro: 'Girar os ombros em círculo ou dobrar os cotovelos para ajudar.'}, [
    ['Encolhimento com barra', 'barra', 'Barbell Shrug|Shrug Barbell', 'Barra à frente das coxas, mãos na largura dos ombros.'],
    ['Encolhimento com halteres', 'halter', 'Dumbbell Shrug|Shrug Dumbbell', 'Halteres ao lado do corpo.'],
    ['Encolhimento no smith', 'smith', 'Smith Machine Shrug|Shrug Smith Machine', 'Barra na altura das coxas.'],
    ['Encolhimento na polia', 'polia', 'Cable Shrugs|Shrug Cable', 'Polias baixas, uma pega em cada mão.'],
    ['Encolhimento na máquina', 'maquina_anilha', 'Leverage Shrug|Shrug Machine', 'Segure as pegas com os braços esticados ao lado do corpo.'],
    ['Encolhimento por trás com barra', 'barra', 'Barbell Shrug Behind The Back', 'Barra atrás das coxas, palmas para trás.'],
    ['Encolhimento com barra hexagonal', 'barra', 'Trap Bar Shrug|Hex Bar Shrug', 'Em pé no meio da barra, braços ao lado do corpo.']]);
  familia('caminhada-carga', {c: 1, m: 'costas* abdomen gluteos', alvo: 'trapezio', d: 'caminhada', reg: 'distancia_carga',
    pr: 'Peito aberto, ombros baixos e abdômen firme.',
    exec: 'Ande com passos curtos e firmes, sem deixar a carga balançar, até completar a distância.',
    erro: 'Inclinar o tronco para um lado ou deixar os ombros caírem para a frente.'}, [
    ['Caminhada do fazendeiro com halteres', 'halter', 'Farmers Walk|Farmer\'s Walk|Dumbbell Farmers Carry', 'Um halter pesado em cada mão, ao lado do corpo.', {ap: 'farmer walk'}],
    ['Caminhada do fazendeiro com kettlebells', 'kettlebell', 'Kettlebell Farmers Carry', 'Um kettlebell em cada mão, ao lado do corpo.'],
    ['Caminhada do fazendeiro com barra hexagonal', 'barra', 'Trap Bar Carry|Hex Bar Carry', 'Em pé no meio da barra, com a carga bem centralizada.'],
    ['Caminhada com carga de um lado só', 'kettlebell', 'Suitcase Carry', 'Um kettlebell só. O trabalho é não deixar o tronco inclinar.', {um: 1, m: 'abdomen costas gluteos', alvo: null}],
    ['Caminhada com carga acima da cabeça', 'kettlebell', 'Overhead Carry|Waiter Carry', 'Carga acima do ombro, com o braço esticado e o punho reto.', {d: 'caminhada-alta', m: 'ombros abdomen', alvo: null, um: 1}]]);
  familia('lombar', {c: 1, m: 'posterior gluteos', alvo: 'lombar', d: 'lombar', reg: 'corpo_reps',
    pr: 'Quadril livre na borda do apoio e pés presos.',
    exec: 'Desça com a coluna reta, dobrando no quadril, e suba até o corpo ficar em linha.',
    erro: 'Passar da linha do corpo e arquear a lombar no alto.'}, [
    ['Extensão de lombar no banco romano', 'peso_corporal', 'Hyperextensions (Back Extensions)|Back Extension|Back Extension Hyperextension', 'Ajuste o apoio logo abaixo do osso do quadril e cruze os braços no peito.', {ap: 'hiperextensao'}],
    ['Extensão de lombar com carga', 'anilha', 'Back Extension Weighted|Weighted Hyperextension', 'Segure a anilha contra o peito.', {reg: 'corpo_lastro'}],
    ['Extensão de lombar na máquina', 'maquina', 'Back Extension Machine', 'Ajuste o apoio nas costas, na altura das escápulas.', {c: 0, d: 'lombar-maquina', reg: 'carga_reps', pr: 'Quadril encostado no fundo do banco.', exec: 'Empurre o apoio para trás com o tronco reto e volte devagar.', erro: 'Dar tranco para trás ou empurrar com as pernas.'}],
    ['Super-homem', 'peso_corporal', 'Superman', 'Deite de bruços, com os braços esticados à frente.', {c: 0, d: 'super-homem', pr: 'Olhar para o chão, pescoço neutro.', exec: 'Suba braços e pernas ao mesmo tempo, segure dois segundos e desça devagar.', erro: 'Jogar a cabeça para trás ou subir com um tranco.'}]]);

  // ===== OMBROS =====
  familia('desenvolvimento', {c: 1, m: 'ombros triceps', d: 'desenvolvimento',
    pr: 'Costas apoiadas e abdômen firme.',
    exec: 'Empurre para cima até esticar os braços e desça devagar até as mãos chegarem na altura do queixo.',
    erro: 'Arquear a lombar para empurrar ou descer além do ponto em que o ombro pinça.'}, [
    ['Desenvolvimento com halteres, pegada neutra', 'halter', 'Neutral Grip Dumbbell Shoulder Press|Dumbbell Shoulder Press Neutral Grip', 'Sentado, com as palmas viradas uma para a outra. Essa pegada poupa os ombros.'],
    ['Desenvolvimento com halteres', 'halter', 'Seated Dumbbell Press|Shoulder Press Dumbbell|Dumbbell Shoulder Press', 'Sentado, halteres na altura do queixo e palmas para a frente.'],
    ['Desenvolvimento na máquina', 'maquina', 'Machine Shoulder Press|Seated Shoulder Press Machine|Shoulder Press Machine', 'Ajuste o banco para as pegas ficarem na altura dos ombros.'],
    ['Desenvolvimento sentado com barra', 'barra', 'Seated Barbell Military Press|Seated Overhead Press Barbell', 'Mãos um pouco além dos ombros, barra na altura do queixo.'],
    ['Desenvolvimento no smith', 'smith', 'Smith Machine Overhead Shoulder Press|Smith Machine Shoulder Press|Overhead Press Smith Machine', 'Banco quase reto, com a barra descendo rente ao rosto.'],
    ['Desenvolvimento articulado', 'maquina_anilha', 'Leverage Shoulder Press|Iso-Lateral Shoulder Press|Hammer Strength Shoulder Press', 'Mesma carga dos dois lados e pegas na altura dos ombros.'],
    ['Desenvolvimento Arnold', 'halter', 'Arnold Dumbbell Press|Arnold Press Dumbbell', 'Comece com os halteres à frente do rosto e as palmas viradas para você.', {exec: 'Abra os cotovelos e gire as palmas para a frente enquanto empurra para cima. Faça o caminho inverso na descida.'}],
    ['Desenvolvimento na polia', 'polia', 'Cable Shoulder Press', 'Banco entre as polias baixas, uma pega em cada mão na altura dos ombros.'],
    ['Desenvolvimento em pé com barra', 'barra', 'Standing Military Press|Overhead Press Barbell|Barbell Shoulder Press', 'Barra na frente dos ombros, pés na largura do quadril.', {d: 'desenvolvimento-pe', pr: 'Glúteos e abdômen firmes.', exec: 'Empurre a barra rente ao rosto até esticar os braços e leve a cabeça para a frente quando ela passar. Desça até os ombros.', ap: 'militar'}],
    ['Desenvolvimento em pé com halteres', 'halter', 'Standing Dumbbell Press|Standing Shoulder Press Dumbbell', 'Halteres na altura do queixo, pés na largura do quadril.', {d: 'desenvolvimento-pe', pr: 'Glúteos e abdômen firmes.'}],
    ['Desenvolvimento com impulso', 'barra', 'Push Press|Push Press Barbell', 'Barra na frente dos ombros, pés na largura do quadril.', {d: 'desenvolvimento-pe', m: 'ombros triceps quadriceps', pr: 'Tronco reto.', exec: 'Dobre um pouco os joelhos e estenda as pernas com força, usando o impulso para levar a barra até o alto. Desça controlando.', erro: 'Inclinar o tronco para a frente no impulso ou transformar em agachamento.', ap: 'push press'}],
    ['Desenvolvimento com kettlebells', 'kettlebell', 'Two-Arm Kettlebell Military Press|Kettlebell Shoulder Press', 'Kettlebells apoiados na frente dos ombros, punhos retos.', {d: 'desenvolvimento-pe', pr: 'Glúteos e abdômen firmes.', exec: 'Empurre para cima até esticar os braços e desça devagar até os kettlebells voltarem para a frente dos ombros.'}],
    ['Desenvolvimento unilateral com kettlebell', 'kettlebell', 'One-Arm Kettlebell Military Press To The Side|Single Arm Kettlebell Press', 'Kettlebell apoiado no antebraço, à frente do ombro.', {d: 'desenvolvimento-um', um: 1, pr: 'Glúteos e abdômen firmes para o tronco não inclinar.', exec: 'Empurre para cima até esticar o braço e desça devagar até o kettlebell voltar para a frente do ombro.'}],
    ['Desenvolvimento unilateral com halter', 'halter', 'Dumbbell One-Arm Shoulder Press|Single Arm Dumbbell Shoulder Press', 'Um halter só, na altura do queixo, com a outra mão na cintura.', {d: 'desenvolvimento-um', um: 1, pr: 'Glúteos e abdômen firmes para o tronco não inclinar.'}],
    ['Desenvolvimento unilateral com barra no canto', 'barra', 'Landmine Press|Half Kneeling Landmine Press', 'Uma ponta da barra presa no canto e a outra na mão, à frente do ombro.', {d: 'supino-em-pe', um: 1, m: 'ombros peito triceps', pr: 'Um pé à frente e abdômen firme.', exec: 'Empurre para cima e para a frente até esticar o braço e volte devagar até o ombro.', ap: 'landmine'}],
    ['Desenvolvimento com elástico', 'elastico', 'Shoulder Press - With Bands|Band Shoulder Press', 'Pise no meio do elástico e leve as pontas até a altura dos ombros.', {d: 'desenvolvimento-pe', pr: 'Glúteos e abdômen firmes.'}],
    ['Desenvolvimento por trás da nuca', 'barra', 'Behind The Neck Press|Barbell Shoulder Press Behind Neck', 'Só para quem tem boa mobilidade de ombro. Use carga leve.', {exec: 'Empurre para cima até esticar os braços e desça devagar por trás da cabeça, só até a altura das orelhas.'}],
    ['Flexão em V', 'peso_corporal', 'Pike Push Up|Pike Pushup', 'Quadril bem alto, corpo em V invertido, mãos na largura dos ombros. Pés num banco deixam mais difícil.', {d: 'flexao-pino', pr: 'Pescoço solto.', exec: 'Dobre os cotovelos levando a cabeça para perto do chão, à frente das mãos, e empurre de volta.', erro: 'Baixar o quadril, o que vira uma flexão comum.'}],
    ['Flexão parada de mão', 'peso_corporal', 'Handstand Push Up|Handstand Push-Ups', 'Parada de mão com os pés apoiados na parede. Ponha um colchonete embaixo da cabeça.', {d: 'flexao-pino', pr: 'Abdômen firme.', exec: 'Desça devagar até a cabeça tocar de leve o colchonete e empurre até esticar os braços.', erro: 'Arquear a lombar ou descer sem controle.'}]]);
  familia('elevacao-lateral', {m: 'ombros', d: 'elevacao-lateral',
    pr: 'Tronco parado e cotovelos levemente dobrados.',
    exec: 'Suba os braços pelos lados até a linha dos ombros e desça devagar.',
    erro: 'Balançar o tronco ou subir os ombros junto. Se acontecer, a carga está alta.'}, [
    ['Elevação lateral', 'halter', 'Side Lateral Raise|Lateral Raise Dumbbell|Dumbbell Lateral Raise', 'Em pé, um halter em cada mão ao lado do corpo.', {ap: 'elevacao lateral com halteres'}],
    ['Elevação lateral sentado', 'halter', 'Seated Side Lateral Raise|Seated Lateral Raise Dumbbell', 'Sentado na ponta do banco, halteres ao lado do corpo. Sentado, sobra menos embalo.'],
    ['Elevação lateral na polia', 'polia', 'Cable Lateral Raise|Lateral Raise Cable|Cable Seated Lateral Raise', 'Polia baixa, do lado oposto ao braço que trabalha.', {d: 'elevacao-lateral-um', um: 1}],
    ['Elevação lateral na máquina', 'maquina', 'Lateral Raise Machine|Machine Lateral Raise', 'Alinhe o eixo da máquina com o ombro e apoie os cotovelos nas almofadas.'],
    ['Elevação lateral com elástico', 'elastico', 'Lateral Raise - With Bands|Band Lateral Raise', 'Pise no meio do elástico e segure uma ponta em cada mão.'],
    ['Elevação lateral unilateral', 'halter', 'One-Arm Side Laterals|Single Arm Lateral Raise Dumbbell', 'Um halter só, com a outra mão apoiada num ponto firme.', {d: 'elevacao-lateral-um', um: 1}],
    ['Elevação lateral inclinada', 'halter', 'One-Arm Incline Lateral Raise|Leaning Lateral Raise', 'Segure um apoio e incline o corpo para o lado do halter.', {d: 'elevacao-lateral-um', um: 1}],
    ['Elevação lateral com kettlebell', 'kettlebell', 'Kettlebell Lateral Raise', 'Kettlebells leves ao lado do corpo, punhos firmes.'],
    ['Elevação em Y com halteres', 'halter', 'Y Raise|Dumbbell Y Raise|Incline Y Raise', 'Halteres leves, polegares apontando para cima.', {d: 'elevacao-y', m: 'ombros costas', exec: 'Suba os braços na diagonal, formando um Y, até ficarem ao lado da cabeça. Desça devagar.'}],
    ['Elevação em Y na polia', 'polia', 'Cable Y Raise', 'Polias baixas cruzadas, uma pega em cada mão.', {d: 'elevacao-y', m: 'ombros costas', exec: 'Suba os braços na diagonal, formando um Y, até ficarem ao lado da cabeça. Desça devagar.'}]]);
  familia('elevacao-frontal', {m: 'ombros', d: 'elevacao-frontal',
    pr: 'Tronco parado, abdômen firme e cotovelos quase esticados.',
    exec: 'Suba a carga à frente do corpo até a linha dos ombros e desça devagar.',
    erro: 'Jogar o quadril para a frente para dar impulso.'}, [
    ['Elevação frontal com halteres', 'halter', 'Front Dumbbell Raise|Front Raise Dumbbell', 'Palmas para baixo, um halter em cada mão. Pode alternar.'],
    ['Elevação frontal com barra', 'barra', 'Standing Front Barbell Raise Over Head|Front Raise Barbell', 'Barra à frente das coxas, mãos na largura dos ombros.'],
    ['Elevação frontal com anilha', 'anilha', 'Front Plate Raise|Plate Front Raise', 'Segure a anilha pelos lados, à frente das coxas.'],
    ['Elevação frontal na polia', 'polia', 'Front Cable Raise|Front Raise Cable', 'De costas para a polia baixa, com o cabo entre as pernas.'],
    ['Elevação frontal com elástico', 'elastico', 'Band Front Raise|Front Raise Band', 'Pise no elástico e segure as pontas à frente das coxas.'],
    ['Elevação frontal no banco inclinado', 'halter', 'Front Incline Dumbbell Raise', 'Deite de costas num banco a 45 graus, halteres ao lado do corpo.']]);
  familia('remada-alta', {c: 1, m: 'ombros costas biceps', d: 'remada-alta',
    pr: 'Mãos na largura dos ombros. Pegada muito fechada incomoda o ombro.',
    exec: 'Suba a carga rente ao corpo, com os cotovelos na frente, até a altura do peito. Desça devagar.',
    erro: 'Passar os cotovelos da linha dos ombros. Se houver dor no ombro, troque por elevação lateral.'}, [
    ['Remada alta com barra', 'barra', 'Upright Barbell Row|Upright Row Barbell', 'Barra à frente das coxas, palmas para você.'],
    ['Remada alta com halteres', 'halter', 'Standing Dumbbell Upright Row|Upright Row Dumbbell', 'Halteres à frente das coxas, palmas para você.'],
    ['Remada alta na polia', 'polia', 'Upright Cable Row|Upright Row Cable', 'Polia baixa com barra, bem perto do corpo.'],
    ['Remada alta no smith', 'smith', 'Smith Machine Upright Row', 'Barra na altura das coxas, corpo perto dela.'],
    ['Remada alta com elástico', 'elastico', 'Upright Row - With Bands|Band Upright Row', 'Pise no elástico e segure as pontas à frente das coxas.']]);
  familia('posterior-ombro', {m: 'ombros costas', d: 'crucifixo-inverso',
    pr: 'Cotovelos levemente dobrados e pescoço solto.',
    exec: 'Abra os braços para os lados até a linha dos ombros, juntando as escápulas, e volte devagar.',
    erro: 'Usar carga alta e puxar com as costas em vez dos ombros.'}, [
    ['Crucifixo inverso com halteres', 'halter', 'Seated Bent-Over Rear Delt Raise|Rear Delt Reverse Fly Dumbbell|Bent Over Dumbbell Rear Delt Raise', 'Tronco inclinado quase paralelo ao chão, braços pendurados.'],
    ['Crucifixo inverso no banco inclinado', 'halter', 'Reverse Flyes|Chest Supported Reverse Fly Dumbbell', 'Deite de bruços num banco a 30 graus, braços pendurados.'],
    ['Crucifixo inverso na máquina', 'maquina', 'Reverse Machine Flyes|Rear Delt Reverse Fly Machine|Reverse Pec Deck', 'Sente de frente para o encosto, com as pegas na altura dos ombros.', {d: 'voador-inverso', ap: 'voador inverso'}],
    ['Crucifixo inverso na polia', 'polia', 'Cable Rear Delt Fly|Rear Delt Reverse Fly Cable', 'Polias na altura do rosto, cabos cruzados à sua frente.', {d: 'voador-inverso'}],
    ['Crucifixo inverso com elástico', 'elastico', 'Band Pull Apart|Band Reverse Fly', 'Elástico esticado à frente do peito, uma mão em cada ponta.', {d: 'voador-inverso', ap: 'pull apart abrir elastico'}],
    ['Crucifixo inverso na fita de suspensão', 'suspensao', 'TRX Reverse Fly|Suspended Reverse Fly', 'Corpo inclinado para trás, braços à frente.', {d: 'voador-inverso'}],
    ['Remada aberta para posterior de ombro', 'halter', 'Bent Over Rear Delt Row|Rear Delt Row Dumbbell', 'Tronco inclinado, braços pendurados e palmas para trás.', {c: 1, d: 'remada-curvada', m: 'ombros costas biceps', exec: 'Puxe com os cotovelos abertos, na linha dos ombros, e desça devagar.'}],
    ['Remada aberta na barra para posterior de ombro', 'barra', 'Barbell Rear Delt Row', 'Tronco inclinado, mãos bem abertas na barra.', {c: 1, d: 'remada-curvada', m: 'ombros costas biceps', exec: 'Puxe a barra na direção do peito com os cotovelos abertos e desça devagar.'}]]);
  familia('face-pull', {m: 'ombros costas', d: 'face-pull',
    pr: 'Um pé à frente e tronco firme.',
    exec: 'Puxe na direção do rosto, abrindo os cotovelos e levando as mãos para o lado das orelhas. Volte devagar.',
    erro: 'Usar carga alta e jogar o corpo para trás. É exercício de controle, não de carga.'}, [
    ['Face pull', 'polia', 'Face Pull|Face Pull Cable', 'Polia na altura do rosto, com corda.', {ap: 'puxada para o rosto'}],
    ['Face pull com elástico', 'elastico', 'Band Face Pull|Face Pull Band', 'Prenda o elástico na altura do rosto.'],
    ['Face pull na fita de suspensão', 'suspensao', 'TRX Face Pull', 'Corpo inclinado para trás, braços esticados à frente.']]);
  familia('rotacao-ombro', {m: 'ombros*', alvo: 'manguito', d: 'rotacao-externa', um: 1,
    pr: 'Cotovelo dobrado a 90 graus e colado ao corpo. Uma toalha embaixo do braço ajuda.',
    exec: 'Gire o antebraço para fora sem descolar o cotovelo e volte devagar.',
    erro: 'Usar carga alta e girar o tronco. O músculo é pequeno e pede controle.'}, [
    ['Rotação externa na polia', 'polia', 'External Rotation with Cable|Cable External Rotation', 'Polia na altura do cotovelo, do lado oposto ao braço que trabalha.', {ap: 'manguito rotador'}],
    ['Rotação externa com elástico', 'elastico', 'External Rotation with Band|Band External Rotation', 'Prenda o elástico na altura do cotovelo.', {ap: 'manguito rotador'}],
    ['Rotação externa deitado com halter', 'halter', 'Lying External Rotation|External Rotation Dumbbell', 'Deite de lado, com o halter na mão de cima.', {ap: 'manguito rotador'}],
    ['Rotação interna na polia', 'polia', 'Cable Internal Rotation|Internal Rotation Cable', 'Polia na altura do cotovelo, do mesmo lado do braço que trabalha.', {d: 'rotacao-interna', exec: 'Gire o antebraço para dentro até a barriga, sem descolar o cotovelo, e volte devagar.', ap: 'manguito rotador'}],
    ['Rotação interna com elástico', 'elastico', 'Internal Rotation with Band|Band Internal Rotation', 'Prenda o elástico na altura do cotovelo, do mesmo lado do braço.', {d: 'rotacao-interna', exec: 'Gire o antebraço para dentro até a barriga, sem descolar o cotovelo, e volte devagar.', ap: 'manguito rotador'}],
    ['Rotação externa com braço a 90 graus', 'halter', 'Cuban Press|90 90 External Rotation', 'Halteres leves, cotovelos na linha dos ombros.', {d: 'rotacao-alta', um: 0, pr: 'Ombros baixos.', exec: 'Sem mexer os cotovelos, gire os antebraços até as mãos apontarem para cima e volte devagar.', ap: 'manguito rotador'}]]);

  // ===== BÍCEPS E ANTEBRAÇO =====
  familia('rosca', {m: 'biceps', d: 'rosca',
    pr: 'Cotovelos fixos ao lado do corpo.',
    exec: 'Suba a carga dobrando só os cotovelos, aperte um instante no alto e desça devagar até esticar os braços.',
    erro: 'Jogar o tronco para trás ou levar os cotovelos para a frente.'}, [
    ['Rosca direta', 'barra', 'Barbell Curl|Bicep Curl Barbell', 'Barra reta, palmas para cima, mãos na largura dos ombros.', {ap: 'rosca direta com barra'}],
    ['Rosca direta com barra W', 'barra', 'EZ-Bar Curl|EZ Bar Biceps Curl', 'Mãos nas curvas da barra W, o que alivia os punhos.', {ap: 'ez'}],
    ['Rosca direta aberta', 'barra', 'Wide-Grip Standing Barbell Curl', 'Mãos além da largura dos ombros.'],
    ['Rosca direta fechada', 'barra', 'Close-Grip Standing Barbell Curl', 'Mãos mais fechadas que os ombros.'],
    ['Rosca direta com halteres', 'halter', 'Dumbbell Bicep Curl|Bicep Curl Dumbbell|Dumbbell Curl', 'Um halter em cada mão, palmas para a frente.'],
    ['Rosca alternada com halteres', 'halter', 'Dumbbell Alternate Bicep Curl|Alternating Dumbbell Curl', 'Halteres ao lado do corpo. Gire a palma para cima enquanto sobe, um braço de cada vez.', {d: 'rosca-alternada'}],
    ['Rosca na polia', 'polia', 'Standing Biceps Cable Curl|Bicep Curl Cable|Cable Curl', 'Polia baixa com barra, um passo para trás.'],
    ['Rosca unilateral na polia', 'polia', 'Standing One-Arm Cable Curl|Single Arm Cable Curl', 'Uma pega só, na polia baixa.'],
    ['Rosca no smith arrastada', 'smith', 'Smith Machine Drag Curl', 'Barra na altura das coxas.', {pr: 'Corpo bem perto da barra.', exec: 'Suba a barra rente ao corpo, levando os cotovelos para trás, até o peito. Desça devagar.'}],
    ['Rosca arrastada com barra', 'barra', 'Drag Curl', 'Barra à frente das coxas, palmas para cima.', {pr: 'Barra sempre encostada no corpo.', exec: 'Suba a barra rente ao corpo, levando os cotovelos para trás, até a parte baixa do peito. Desça devagar.', erro: 'Afastar a barra do corpo, o que vira a rosca comum.'}],
    ['Rosca com elástico', 'elastico', 'Band Bicep Curl|Bicep Curl Band', 'Pise no meio do elástico e segure uma ponta em cada mão.'],
    ['Rosca com kettlebell', 'kettlebell', 'Kettlebell Curl', 'Segure um kettlebell com as duas mãos pelas laterais da alça.'],
    ['Rosca com anilha', 'anilha', 'Plate Curl', 'Segure a anilha pelos lados, à frente das coxas.'],
    ['Rosca 21', 'barra', '21s Bicep Curl|21s', 'Use uns 30% menos carga que na rosca direta.', {exec: 'Faça 7 repetições da metade de baixo, 7 da metade de cima e 7 completas, sem parar. Conta como uma série de 21.'}],
    ['Rosca na fita de suspensão', 'suspensao', 'TRX Bicep Curl|Suspended Curl', 'Corpo inclinado para trás, braços esticados e palmas para cima.', {pr: 'Corpo reto, cotovelos sempre altos.', exec: 'Dobre os cotovelos levando as mãos até a testa e volte devagar.', erro: 'Deixar o quadril cair ou os cotovelos descerem.'}],
    ['Rosca na máquina', 'maquina', 'Machine Bicep Curl|Bicep Curl Machine', 'Ajuste o banco para o cotovelo ficar na linha do eixo da máquina.', {d: 'rosca-scott', pr: 'Braços inteiros no apoio.'}]]);
  familia('rosca-martelo', {m: 'biceps', d: 'rosca',
    pr: 'Palmas viradas uma para a outra e cotovelos ao lado do corpo.',
    exec: 'Suba dobrando só os cotovelos, sem girar o punho, e desça devagar até esticar os braços.',
    erro: 'Balançar o corpo ou girar a palma para cima no caminho.'}, [
    ['Rosca martelo', 'halter', 'Hammer Curls|Hammer Curl Dumbbell', 'Um halter em cada mão. Pode alternar os braços.', {ap: 'rosca martelo com halteres'}],
    ['Rosca martelo na polia', 'polia', 'Cable Hammer Curls - Rope Attachment|Hammer Curl Cable|Rope Hammer Curl', 'Polia baixa com corda.'],
    ['Rosca martelo cruzada', 'halter', 'Cross Body Hammer Curl', 'Um halter em cada mão.', {d: 'rosca-alternada', exec: 'Suba um braço por vez, levando o halter na direção do ombro oposto, e desça devagar.'}],
    ['Rosca martelo com elástico', 'elastico', 'Hammer Curl Band', 'Pise no meio do elástico e segure as pontas.'],
    ['Rosca martelo sentado', 'halter', 'Seated Hammer Curl|Incline Hammer Curls', 'Sentado num banco inclinado, braços pendurados.', {d: 'rosca-inclinada'}]]);
  familia('rosca-apoiada', {m: 'biceps', d: 'rosca-scott',
    pr: 'Axilas encostadas no topo do apoio e braços inteiros nele.',
    exec: 'Suba dobrando os cotovelos e desça devagar até quase esticar os braços.',
    erro: 'Esticar com tranco embaixo, onde o cotovelo sofre mais, ou descolar o braço do apoio.'}, [
    ['Rosca Scott', 'maquina', 'Machine Preacher Curls|Preacher Curl Machine', 'Ajuste o banco para o cotovelo ficar na linha do eixo da máquina.', {ap: 'preacher'}],
    ['Rosca Scott com barra', 'barra', 'Preacher Curl|Preacher Curl Barbell', 'Barra W ou reta, mãos na largura dos ombros.'],
    ['Rosca Scott com halter', 'halter', 'One Arm Dumbbell Preacher Curl|Preacher Curl Dumbbell', 'Um braço por vez, com a palma para cima.', {um: 1}],
    ['Rosca Scott na polia', 'polia', 'Cable Preacher Curl', 'Banco Scott de frente para a polia baixa.'],
    ['Rosca Scott martelo', 'halter', 'Preacher Hammer Dumbbell Curl', 'Um braço por vez, com a palma virada para dentro.', {um: 1}],
    ['Rosca aranha', 'halter', 'Spider Curl|Spider Curl Dumbbell', 'Deite de bruços num banco a 45 graus, braços pendurados.', {d: 'rosca-aranha', pr: 'Peito firme no apoio.', erro: 'Levar os cotovelos para trás para ajudar.'}],
    ['Rosca aranha com barra', 'barra', 'Spider Curl Barbell', 'Deite de bruços num banco a 45 graus, com barra reta ou W.', {d: 'rosca-aranha', pr: 'Peito firme no apoio.', erro: 'Levar os cotovelos para trás para ajudar.'}],
    ['Rosca inclinada com halteres', 'halter', 'Incline Dumbbell Curl|Incline Curl Dumbbell', 'Sentado num banco a 45 graus, braços pendurados atrás do corpo.', {d: 'rosca-inclinada', pr: 'Ombros encostados no banco.', erro: 'Trazer os cotovelos para a frente, o que tira o alongamento do bíceps.'}],
    ['Rosca concentrada', 'halter', 'Concentration Curls|Concentration Curl', 'Sentado, cotovelo apoiado na parte de dentro da coxa.', {d: 'rosca-concentrada', um: 1, pr: 'Tronco parado.', erro: 'Ajudar com o ombro ou com a perna.'}],
    ['Rosca alta na polia', 'polia', 'Overhead Cable Curl|High Cable Curls', 'Entre duas polias altas, braços abertos na linha dos ombros.', {d: 'rosca-alta', pr: 'Cotovelos altos e parados.', exec: 'Dobre os cotovelos levando as mãos até as orelhas e volte devagar.', erro: 'Deixar os cotovelos descerem ou balançarem durante a repetição.'}],
    ['Rosca de costas para a polia', 'polia', 'Bayesian Curl|Behind the Back Cable Curl', 'De costas para a polia baixa, braço um pouco atrás do corpo.', {d: 'rosca-inclinada', um: 1, pr: 'Um pé à frente.', erro: 'Deixar o cotovelo ir para a frente durante a subida.', ap: 'bayesian'}]]);
  familia('antebraco', {m: 'biceps*', alvo: 'antebraco', d: 'rosca-punho',
    pr: 'Antebraços apoiados nas coxas ou no banco, só as mãos para fora.',
    exec: 'Suba a mão dobrando só o punho e desça devagar até alongar.',
    erro: 'Tirar o antebraço do apoio ou usar carga que encurta o movimento.'}, [
    ['Rosca punho com barra', 'barra', 'Palms-Up Barbell Wrist Curl Over A Bench|Seated Palm-Up Barbell Wrist Curl|Wrist Curl Barbell', 'Palmas para cima, mãos na largura dos ombros.'],
    ['Rosca punho com halteres', 'halter', 'Seated Dumbbell Palms-Up Wrist Curl|Wrist Curl Dumbbell', 'Palmas para cima, um halter em cada mão.'],
    ['Rosca punho inversa com barra', 'barra', 'Seated Palms-Down Barbell Wrist Curl|Reverse Wrist Curl Barbell', 'Palmas para baixo, carga leve.', {d: 'rosca-punho-inversa'}],
    ['Rosca punho inversa com halteres', 'halter', 'Seated Dumbbell Palms-Down Wrist Curl|Reverse Wrist Curl Dumbbell', 'Palmas para baixo, carga leve.', {d: 'rosca-punho-inversa'}],
    ['Rosca punho na polia', 'polia', 'Cable Wrist Curl', 'Polia baixa com barra, palmas para cima.'],
    ['Rosca punho por trás', 'barra', 'Standing Palms-Up Barbell Behind The Back Wrist Curl|Behind the Back Wrist Curl', 'Em pé, barra atrás das coxas, palmas para trás.', {d: 'encolhimento', pr: 'Braços esticados.', exec: 'Deixe a barra descer até a ponta dos dedos e feche as mãos dobrando o punho para cima.', erro: 'Dobrar os cotovelos para ajudar.'}],
    ['Rosca inversa com barra', 'barra', 'Reverse Barbell Curl|Reverse Curl Barbell', 'Em pé, palmas para baixo, mãos na largura dos ombros.', {d: 'rosca', pr: 'Cotovelos ao lado do corpo e punhos retos.', exec: 'Suba dobrando só os cotovelos, com as palmas para baixo, e desça devagar.', erro: 'Deixar o punho dobrar para baixo.'}],
    ['Rosca inversa na polia', 'polia', 'Reverse Cable Curl|Reverse Curl Cable', 'Polia baixa com barra, palmas para baixo.', {d: 'rosca', pr: 'Cotovelos ao lado do corpo e punhos retos.', exec: 'Suba dobrando só os cotovelos, com as palmas para baixo, e desça devagar.', erro: 'Deixar o punho dobrar para baixo.'}],
    ['Rosca Zottman', 'halter', 'Zottman Curl', 'Em pé, um halter em cada mão, palmas para a frente.', {d: 'rosca', m: 'biceps', pr: 'Cotovelos ao lado do corpo.', exec: 'Suba com as palmas para cima, gire as mãos no alto e desça devagar com as palmas para baixo.', erro: 'Descer rápido. A descida é a parte que trabalha o antebraço.'}],
    ['Pendurar na barra', 'peso_corporal', 'Dead Hang|Dead Hang Bar', 'Mãos na largura dos ombros, polegar em volta da barra.', {d: 'suspenso-parado', reg: 'tempo', pr: 'Pés fora do chão.', exec: 'Fique pendurado com os braços esticados e os ombros ativos, respirando normal, até completar o tempo.', erro: 'Soltar o corpo de vez nos ombros. Mantenha as escápulas levemente puxadas para baixo.'}],
    ['Pendurar segurando no pano', 'peso_corporal', 'Towel Hang|Gi Hang', 'Passe duas toalhas ou um quimono firme por cima da barra e segure uma ponta em cada mão.', {d: 'suspenso-parado', reg: 'tempo', ap: 'pegada kimono toalha', pr: 'Pés fora do chão.', exec: 'Fique pendurado pelo pano, com os ombros ativos e respirando normal, até completar o tempo.', erro: 'Usar pano fino ou gasto, que rasga ou escorrega. Teste o pano antes de tirar os pés do chão.'}],
    ['Pinça com anilha', 'anilha', 'Plate Pinch', 'Segure a anilha pela borda, só com a ponta dos dedos.', {d: 'caminhada', reg: 'tempo_carga', pr: 'Em pé, com os braços ao lado do corpo.', exec: 'Aperte a anilha e segure até completar o tempo.', erro: 'Encaixar os dedos no furo da anilha.'}]]);

  // ===== TRÍCEPS =====
  familia('triceps-polia', {m: 'triceps', d: 'triceps-polia',
    pr: 'Tronco levemente inclinado e cotovelos colados ao corpo.',
    exec: 'Empurre para baixo até esticar os braços, aperte um instante e volte até o antebraço passar da linha do cotovelo.',
    erro: 'Abrir os cotovelos ou usar o peso do corpo para empurrar.'}, [
    ['Tríceps corda', 'polia', 'Triceps Pushdown - Rope Attachment|Triceps Rope Pushdown', 'Polia alta com corda. Abra a corda no fim.', {ap: 'triceps na polia com corda'}],
    ['Tríceps na polia com barra', 'polia', 'Triceps Pushdown|Triceps Pushdown Cable', 'Polia alta com barra reta, palmas para baixo.', {ap: 'pulley'}],
    ['Tríceps na polia com barra V', 'polia', 'Triceps Pushdown - V-Bar Attachment', 'Polia alta com barra V, que alivia os punhos.'],
    ['Tríceps na polia supinado', 'polia', 'Reverse Grip Triceps Pushdown', 'Polia alta com barra, palmas para cima e carga menor.', {ap: 'inverso'}],
    ['Tríceps unilateral na polia', 'polia', 'Cable One Arm Tricep Extension|Single Arm Triceps Pushdown Cable', 'Uma pega só, na polia alta.'],
    ['Tríceps com elástico', 'elastico', 'Triceps Pushdown Band|Band Triceps Pushdown', 'Prenda o elástico no alto de uma porta ou barra.'],
    ['Tríceps cruzado na polia', 'polia', 'Cross Cable Triceps Extension|Cable Cross Triceps Extension', 'Polias altas cruzadas, sem pega: segure direto no cabo.', {d: 'triceps-cruzado', pr: 'Cotovelos abertos e parados.', exec: 'Estique os braços para baixo e para os lados e volte até as mãos chegarem perto dos ombros opostos.'}],
    ['Tríceps na máquina', 'maquina', 'Machine Triceps Extension|Triceps Extension Machine', 'Ajuste o banco para o cotovelo ficar na linha do eixo da máquina.', {pr: 'Braços apoiados na almofada.', erro: 'Descolar os cotovelos do apoio.'}]]);
  familia('triceps-frances', {m: 'triceps', d: 'triceps-frances',
    pr: 'Cotovelos apontando para cima e perto da cabeça.',
    exec: 'Desça a carga atrás da cabeça dobrando só os cotovelos e suba até esticar os braços.',
    erro: 'Abrir os cotovelos ou arquear a lombar. Se o ombro reclamar na posição alta, prefira o tríceps na polia.'}, [
    ['Tríceps francês', 'halter', 'Seated Triceps Press|Triceps Extension Dumbbell|Standing Dumbbell Triceps Extension', 'Sentado, segure um halter com as duas mãos acima da cabeça.', {um: 1, ap: 'triceps testa sentado overhead'}],
    ['Tríceps francês unilateral', 'halter', 'Dumbbell One-Arm Triceps Extension|Single Arm Triceps Extension Dumbbell', 'Um halter leve numa mão, a outra apoiando o cotovelo.', {um: 1}],
    ['Tríceps francês com barra', 'barra', 'Standing Overhead Barbell Triceps Extension|Triceps Extension Barbell', 'Barra W acima da cabeça, mãos na largura dos ombros.'],
    ['Tríceps francês na polia', 'polia', 'Cable Rope Overhead Triceps Extension|Overhead Triceps Extension Cable', 'De costas para a polia, corda atrás da cabeça e um pé à frente.', {d: 'triceps-frances-pe'}],
    ['Tríceps francês com elástico', 'elastico', 'Overhead Triceps Extension Band', 'Pise numa ponta do elástico e segure a outra atrás da cabeça.', {d: 'triceps-frances-pe'}],
    ['Tríceps francês com kettlebell', 'kettlebell', 'Kettlebell Overhead Triceps Extension', 'Segure o kettlebell pela alça com as duas mãos, acima da cabeça.', {um: 1}]]);
  familia('triceps-testa', {m: 'triceps', d: 'triceps-testa',
    pr: 'Deitado, com os braços apontando para o teto e um pouco para trás.',
    exec: 'Dobre só os cotovelos até a carga chegar perto da testa e suba até esticar os braços.',
    erro: 'Mexer os ombros junto ou deixar os cotovelos abrirem.'}, [
    ['Tríceps testa', 'barra', 'Lying Triceps Press|Skullcrusher Barbell|EZ-Bar Skullcrusher', 'Barra W ou reta, mãos na largura dos ombros. Com carga alta, peça alguém para acompanhar.', {ap: 'skull crusher'}],
    ['Tríceps testa com halteres', 'halter', 'Lying Dumbbell Tricep Extension|Skullcrusher Dumbbell', 'Palmas viradas uma para a outra.'],
    ['Tríceps testa na polia', 'polia', 'Cable Lying Triceps Extension|Lying Cable Triceps Extension', 'Banco de costas para a polia baixa, com barra ou corda.'],
    ['Tríceps testa no banco inclinado', 'barra', 'Incline Barbell Triceps Extension', 'Banco a 30 graus, barra acima da cabeça. Com carga alta, peça alguém para acompanhar.'],
    ['Tríceps testa no banco declinado', 'barra', 'Decline EZ Bar Triceps Extension', 'Pernas presas no banco declinado, barra acima do rosto. Com carga alta, peça alguém para acompanhar.'],
    ['Tríceps testa no peso do corpo', 'peso_corporal', 'Body Tricep Press|Bodyweight Skullcrusher', 'Mãos numa barra na altura da cintura, corpo inclinado e reto.', {d: 'flexao-inclinada', m: 'triceps abdomen', pr: 'Quadril alinhado com o tronco.', exec: 'Dobre os cotovelos levando a testa na direção da barra e empurre até esticar os braços.'}]]);
  familia('triceps-coice', {m: 'triceps', d: 'triceps-coice',
    pr: 'Tronco inclinado, braço paralelo ao corpo e parado.',
    exec: 'Estique o cotovelo levando a mão para trás, aperte um instante e volte até 90 graus.',
    erro: 'Balançar o braço inteiro. Só o antebraço se mexe.'}, [
    ['Tríceps coice com halteres', 'halter', 'Tricep Dumbbell Kickback|Triceps Kickback Dumbbell', 'Halteres leves, palmas viradas para o corpo.', {ap: 'kickback'}],
    ['Tríceps coice na polia', 'polia', 'Triceps Kickback Cable|Cable Tricep Kickback', 'Polia na altura do quadril, segurando direto no cabo.', {um: 1}],
    ['Tríceps coice com elástico', 'elastico', 'Band Tricep Kickback', 'Prenda o elástico à sua frente, na altura do quadril.']]);
  familia('triceps-composto', {c: 1, m: 'triceps peito ombros', d: 'supino',
    pr: 'Escápulas juntas e pés firmes.',
    exec: 'Desça até a parte baixa do peito, com os cotovelos perto do corpo, e empurre até esticar os braços.',
    erro: 'Fechar demais as mãos, o que força o punho, ou abrir os cotovelos.'}, [
    ['Supino fechado com barra', 'barra', 'Close-Grip Barbell Bench Press|Bench Press Close Grip', 'Mãos na largura dos ombros. Com carga alta, peça alguém para acompanhar.'],
    ['Supino fechado com halteres', 'halter', 'Close-Grip Dumbbell Press', 'Halteres encostados um no outro, palmas viradas uma para a outra.'],
    ['Supino fechado no smith', 'smith', 'Smith Machine Close-Grip Bench Press', 'Mãos na largura dos ombros, barra na linha da parte baixa do peito.'],
    ['Supino Tate', 'halter', 'Tate Press', 'Deitado, halteres acima do peito e palmas para os pés.', {m: 'triceps', c: 0, exec: 'Dobre os cotovelos para fora, descendo os halteres até o meio do peito, e estique os braços.', erro: 'Mexer os ombros ou usar carga alta demais para o cotovelo.'}],
    ['Mergulho no banco', 'peso_corporal', 'Bench Dips|Bench Dip', 'Mãos na borda do banco, pés à frente. Quanto mais longe os pés, mais difícil.', {d: 'mergulho-banco', pr: 'Quadril perto do banco.', exec: 'Desça dobrando os cotovelos para trás até 90 graus e empurre até esticar os braços.', erro: 'Descer demais ou afastar o quadril do banco, o que sobrecarrega o ombro.', ap: 'triceps banco'}],
    ['Mergulho no banco com carga', 'anilha', 'Weighted Bench Dip', 'Mãos num banco, pés em outro e a anilha nas coxas.', {d: 'mergulho-banco', reg: 'corpo_lastro', pr: 'Quadril perto do banco.', exec: 'Desça dobrando os cotovelos para trás até 90 graus e empurre até esticar os braços.', erro: 'Descer demais ou afastar o quadril do banco, o que sobrecarrega o ombro.'}],
    ['Mergulho na máquina', 'maquina', 'Seated Dip Machine|Dip Machine|Triceps Dip Machine', 'Ajuste o banco para as pegas ficarem ao lado do peito.', {d: 'paralelas-maquina', pr: 'Costas no encosto e cinto preso, se houver.', exec: 'Empurre as pegas para baixo até esticar os braços e volte devagar até 90 graus.', erro: 'Subir os ombros junto na volta.'}]]);

  // ===== QUADRÍCEPS =====
  familia('agachamento', {c: 1, m: 'quadriceps gluteos posterior', d: 'agachamento',
    pr: 'Pés na largura dos ombros, pontas um pouco para fora.',
    exec: 'Desça dobrando joelhos e quadril juntos, com os joelhos na direção dos pés, até a coxa ficar paralela ao chão ou até onde a coluna continuar reta. Suba empurrando o chão com o pé inteiro.',
    erro: 'Deixar os joelhos caírem para dentro ou tirar os calcanhares do chão. Reduza a carga até conseguir descer com o pé inteiro apoiado.'}, [
    ['Agachamento com barra', 'barra', 'Barbell Full Squat|Barbell Squat|Squat Barbell', 'Barra apoiada no trapézio, não no pescoço, e as travas de segurança do suporte logo abaixo do ponto mais baixo.', {ap: 'agachamento livre squat'}],
    ['Agachamento com barra baixa', 'barra', 'Low Bar Squat', 'Barra um pouco abaixo do trapézio, apoiada na parte de trás dos ombros. O tronco inclina mais. Travas de segurança do suporte logo abaixo do ponto mais baixo.', {m: 'quadriceps gluteos posterior'}],
    ['Agachamento frontal com barra', 'barra', 'Front Barbell Squat|Front Squat Barbell', 'Barra na frente dos ombros, cotovelos altos. Travas de segurança do suporte logo abaixo do ponto mais baixo.', {d: 'agachamento-frente', m: 'quadriceps gluteos', ap: 'front squat', erro: 'Deixar os cotovelos caírem, o que joga o tronco para a frente.'}],
    ['Agachamento no smith', 'smith', 'Smith Machine Squat|Squat Smith Machine', 'Pés um pouco à frente da barra.'],
    ['Agachamento frontal no smith', 'smith', 'Smith Machine Front Squat', 'Barra na frente dos ombros, braços cruzados por cima dela.', {d: 'agachamento-frente', m: 'quadriceps gluteos'}],
    ['Agachamento goblet com halter', 'halter', 'Goblet Squat|Dumbbell Goblet Squat', 'Segure um halter em pé junto ao peito, com as duas mãos.', {d: 'agachamento-frente', um: 1, ap: 'taca'}],
    ['Agachamento goblet com kettlebell', 'kettlebell', 'Kettlebell Goblet Squat', 'Segure o kettlebell junto ao peito, pelas laterais da alça.', {d: 'agachamento-frente', um: 1, ap: 'taca'}],
    ['Agachamento com halteres', 'halter', 'Dumbbell Squat|Squat Dumbbell', 'Um halter em cada mão, ao lado do corpo.', {d: 'agachamento-lados'}],
    ['Agachamento livre sem peso', 'peso_corporal', 'Bodyweight Squat|Squat Bodyweight|Air Squat', 'Braços à frente para equilibrar.', {d: 'agachamento-livre'}],
    ['Sentar e levantar da cadeira', 'peso_corporal', 'Sit to Stand|Chair Stand', 'Cadeira firme encostada na parede e pés um pouco atrás dos joelhos.', {d: 'sentar-levantar', pr: 'Braços cruzados ou à frente. Se precisar, apoie as mãos nas coxas.', exec: 'Incline o tronco para a frente, levante até ficar em pé e volte devagar até encostar de leve na cadeira.', erro: 'Cair sentado de uma vez. Controle a descida até o fim.', ap: 'cadeira idoso'}],
    ['Agachamento no caixote', 'barra', 'Box Squat Barbell|Barbell Box Squat', 'Caixote ou banco atrás de você, na altura do joelho. Travas de segurança do suporte logo abaixo do ponto mais baixo.', {exec: 'Leve o quadril para trás até sentar de leve no caixote, sem relaxar o corpo, e suba empurrando o chão.', erro: 'Desabar no caixote ou balançar o tronco para levantar.', ap: 'box squat'}],
    ['Agachamento com pausa', 'barra', 'Pause Squat Barbell|Paused Squat', 'Use uns 15% menos carga que no agachamento comum. Travas de segurança do suporte logo abaixo do ponto mais baixo.', {exec: 'Desça até a posição mais baixa, segure dois segundos sem relaxar e suba empurrando o chão com o pé inteiro.'}],
    ['Agachamento com barra acima da cabeça', 'barra', 'Overhead Squat', 'Pegada bem aberta e braços esticados. Comece só com a barra ou um cabo de vassoura.', {d: 'agachamento-alto', m: 'quadriceps gluteos ombros', erro: 'Deixar a barra ir para a frente dos pés. Se isso acontecer, falta mobilidade: reduza a descida.'}],
    ['Agachamento Zercher', 'barra', 'Zercher Squats|Zercher Squat', 'Barra apoiada na dobra dos cotovelos. Uma toalha enrolada na barra ajuda.', {d: 'agachamento-frente'}],
    ['Agachamento na polia', 'polia', 'Cable Squat|Cable Goblet Squat', 'Polia baixa à sua frente, com a corda junto ao peito.', {d: 'agachamento-frente'}],
    ['Agachamento com barra hexagonal', 'barra', 'Trap Bar Squat|Hex Bar Squat', 'Em pé no meio da barra, com os braços esticados ao lado do corpo.', {d: 'agachamento-lados'}],
    ['Agachamento com barra no canto', 'barra', 'Landmine Squat', 'Uma ponta da barra presa no canto e a outra nas mãos, junto ao peito.', {d: 'agachamento-frente'}],
    ['Agachamento com cinto', 'maquina', 'Belt Squat|Belt Squat Machine', 'Cinto no quadril, preso ao cabo ou à alavanca da máquina. Poupa a lombar.', {d: 'agachamento-cinto', m: 'quadriceps gluteos'}],
    ['Agachamento pêndulo', 'maquina_anilha', 'Pendulum Squat|Pendulum Squat Machine', 'Ombros nas almofadas e costas inteiras no encosto.', {d: 'hack', m: 'quadriceps gluteos'}],
    ['Agachamento com elástico', 'elastico', 'Band Squat|Squat Band', 'Pise no meio do elástico e segure as pontas na altura dos ombros.', {d: 'agachamento-frente'}],
    ['Agachamento na fita de suspensão', 'suspensao', 'TRX Squat|Suspended Squat', 'Segure as alças com os braços esticados. Boa opção para aprender o movimento.', {d: 'agachamento-preso'}],
    ['Agachamento com calcanhar elevado', 'halter', 'Heel Elevated Goblet Squat|Cyclist Squat', 'Calcanhares em cima de uma anilha fina ou de uma cunha, halter junto ao peito.', {d: 'agachamento-frente', um: 1, m: 'quadriceps gluteos', erro: 'Usar um calço instável ou deixar o joelho cair para dentro.'}],
    ['Agachamento sissy', 'peso_corporal', 'Sissy Squat|Weighted Sissy Squat', 'Segure um apoio com uma mão e fique na ponta dos pés.', {c: 0, d: 'sissy', m: 'quadriceps', pr: 'Corpo reto dos joelhos aos ombros.', exec: 'Leve os joelhos para a frente e o tronco para trás ao mesmo tempo, até onde o joelho aceitar, e volte.', erro: 'Dobrar o quadril. Se o joelho doer, troque pela cadeira extensora.'}],
    ['Agachamento isométrico na parede', 'peso_corporal', 'Wall Sit', 'Costas na parede, joelhos a 90 graus.', {d: 'sentar-parede', reg: 'tempo', m: 'quadriceps gluteos', pr: 'Pés à frente, na largura do quadril.', exec: 'Fique parado na posição, com as costas inteiras na parede, até completar o tempo.', erro: 'Apoiar as mãos nas coxas ou subir aos poucos.', ap: 'cadeirinha wall sit'}],
    ['Agachamento com salto', 'peso_corporal', 'Freehand Jump Squat|Jump Squat', 'Piso que não escorregue e tênis firme.', {d: 'salto-vertical', exec: 'Desça até a metade e salte o mais alto que conseguir. Caia com os joelhos dobrados e emende a próxima.', erro: 'Cair com as pernas esticadas. Pare quando a altura do salto cair.'}],
    ['Agachamento unilateral no banco', 'peso_corporal', 'Single Leg Box Squat|One Leg Squat to Bench', 'De costas para um banco, com um pé só no chão.', {d: 'agachamento-unilateral', m: 'quadriceps gluteos', pr: 'Braços à frente para equilibrar.', exec: 'Desça devagar numa perna só até sentar no banco e suba com a mesma perna.', erro: 'Desabar no fim da descida. Use um banco mais alto se precisar.'}],
    ['Agachamento pistola', 'peso_corporal', 'Pistol Squat|Kettlebell Pistol Squat', 'Um pé no chão e a outra perna esticada à frente.', {d: 'agachamento-unilateral', m: 'quadriceps gluteos', pr: 'Braços à frente para equilibrar.', exec: 'Desça o mais baixo que conseguir numa perna só, com o calcanhar no chão, e suba sem apoiar a outra.', erro: 'Tirar o calcanhar do chão ou deixar o joelho cair para dentro.'}]]);
  familia('hack', {c: 1, m: 'quadriceps gluteos', d: 'hack',
    pr: 'Costas inteiras no encosto e pés na largura dos ombros.',
    exec: 'Solte as travas e desça até a coxa ficar paralela à plataforma. Suba empurrando com o pé inteiro, sem travar os joelhos.',
    erro: 'Tirar o quadril do encosto ou deixar os joelhos caírem para dentro.'}, [
    ['Agachamento hack na máquina', 'maquina_anilha', 'Hack Squat|Hack Squat Machine', 'Ombros nas almofadas e pés no meio da plataforma.', {ap: 'hack machine'}],
    ['Agachamento hack invertido', 'maquina_anilha', 'Reverse Hack Squat', 'De frente para o encosto, com os ombros nas almofadas.', {m: 'gluteos quadriceps posterior', d: 'agachamento', pr: 'Peito perto do encosto.'}],
    ['Agachamento hack com barra', 'barra', 'Barbell Hack Squat', 'Barra no chão atrás dos calcanhares, segurada com as palmas para trás.', {d: 'agachamento-lados', pr: 'Peito aberto e braços esticados.', exec: 'Suba empurrando o chão com as pernas, com a barra rente ao corpo, e desça até ela tocar o chão.', erro: 'Arredondar a lombar para alcançar a barra. Ponha a barra mais alta se precisar.'}]]);
  familia('leg-press', {c: 1, m: 'quadriceps gluteos posterior', d: 'leg-press',
    pr: 'Quadril e lombar colados no encosto.',
    exec: 'Desça a plataforma até os joelhos passarem de 90 graus, ou até onde o quadril continuar no encosto, e empurre com o pé inteiro.',
    erro: 'Travar os joelhos no alto ou descer tanto que o quadril enrola e sai do banco.'}, [
    ['Leg press, pés altos na plataforma', 'maquina_anilha', 'Leg Press High Stance|Leg Press Feet High', 'Pés no alto e na largura dos ombros: isso diminui a dobra do tornozelo.', {d: 'leg-press-alto'}],
    ['Leg press 45 graus', 'maquina_anilha', 'Leg Press|45 Degree Leg Press', 'Pés no meio da plataforma, na largura dos ombros.'],
    ['Leg press com pés baixos', 'maquina_anilha', 'Leg Press Low Stance|Leg Press Feet Low', 'Pés na parte de baixo da plataforma, para dar mais trabalho ao quadríceps.'],
    ['Leg press com pés afastados', 'maquina_anilha', 'Leg Press Wide Stance', 'Pés bem abertos, pontas para fora.', {d: 'leg-press-alto'}],
    ['Leg press horizontal', 'maquina', 'Leg Press Horizontal Machine|Seated Leg Press', 'Ajuste o banco para começar com os joelhos a 90 graus.', {d: 'leg-press-horizontal'}],
    ['Leg press unilateral', 'maquina_anilha', 'Single Leg Press|One Leg Press', 'Um pé no meio da plataforma e o outro no chão. Use menos da metade da carga.']]);
  familia('extensora', {m: 'quadriceps', d: 'extensora',
    pr: 'Joelho na linha do eixo da máquina e rolo logo acima do pé.',
    exec: 'Estique as pernas, segure um segundo em cima e desça devagar.',
    erro: 'Chutar a carga com impulso ou tirar o quadril do banco.'}, [
    ['Cadeira extensora', 'maquina', 'Leg Extensions|Leg Extension Machine', 'Costas inteiras no encosto e mãos nas pegas.'],
    ['Cadeira extensora unilateral', 'maquina', 'Single-Leg Leg Extension|One Leg Extension', 'Uma perna por vez, com metade da carga.'],
    ['Extensão de joelho com elástico', 'elastico', 'Band Leg Extension', 'Sentado, com o elástico preso atrás da cadeira e no tornozelo.', {pr: 'Coluna reta.'}],
    ['Extensão de joelho com caneleira', 'outro', 'Ankle Weight Leg Extension|Weighted Leg Raise Seated', 'Sentado num banco alto, caneleira no tornozelo.', {pr: 'Coluna reta.'}],
    ['Extensão de joelho ajoelhado', 'peso_corporal', 'Reverse Nordic Curl|Kneeling Leg Extension', 'Ajoelhado num colchonete, corpo reto dos joelhos aos ombros.', {d: 'nordica-inversa', pr: 'Glúteos firmes.', exec: 'Incline o corpo para trás em bloco, até onde controlar, e volte usando a coxa.', erro: 'Dobrar o quadril ou descer mais do que o joelho aceita.', ap: 'nordico invertido'}]]);
  familia('afundo', {c: 1, m: 'quadriceps gluteos posterior', d: 'afundo',
    pr: 'Tronco reto e pés na largura do quadril.',
    exec: 'Desça na vertical até o joelho de trás quase tocar o chão e suba empurrando com o pé da frente.',
    erro: 'Dar passo curto demais, o que joga o joelho muito à frente, ou deixar o joelho cair para dentro.'}, [
    ['Afundo com halteres', 'halter', 'Dumbbell Lunges|Lunge Dumbbell|Split Squat with Dumbbells', 'Um halter em cada mão, um pé à frente e o outro atrás.', {ap: 'lunge passada parada'}],
    ['Afundo com barra', 'barra', 'Barbell Lunge|Lunge Barbell', 'Barra no trapézio, um pé à frente e o outro atrás.', {d: 'afundo-barra'}],
    ['Afundo no smith', 'smith', 'Smith Machine Lunge|Smith Machine Split Squat', 'Barra no trapézio, um pé à frente e o outro atrás.', {d: 'afundo-barra'}],
    ['Afundo sem peso', 'peso_corporal', 'Bodyweight Lunge|Lunge|Split Squats', 'Mãos na cintura, um pé à frente e o outro atrás.'],
    ['Afundo com kettlebells', 'kettlebell', 'Kettlebell Lunge', 'Um kettlebell em cada mão, um pé à frente e o outro atrás.'],
    ['Afundo para trás com halteres', 'halter', 'Dumbbell Rear Lunge|Reverse Lunge Dumbbell', 'Em pé, um halter em cada mão.', {d: 'afundo-atras', exec: 'Dê um passo para trás, desça até o joelho quase tocar o chão e volte à posição em pé empurrando com o pé da frente.', ap: 'recuo'}],
    ['Afundo para trás com barra', 'barra', 'Reverse Lunge Barbell|Barbell Reverse Lunge', 'Em pé, com a barra no trapézio.', {d: 'afundo-atras-barra', exec: 'Dê um passo para trás, desça até o joelho quase tocar o chão e volte à posição em pé empurrando com o pé da frente.', ap: 'recuo'}],
    ['Afundo para trás sem peso', 'peso_corporal', 'Reverse Lunge|Crossover Reverse Lunge', 'Em pé, mãos na cintura.', {d: 'afundo-atras', exec: 'Dê um passo para trás, desça até o joelho quase tocar o chão e volte à posição em pé empurrando com o pé da frente.', ap: 'recuo'}],
    ['Passada andando com halteres', 'halter', 'Walking Lunge Dumbbell|Dumbbell Walking Lunge', 'Um halter em cada mão e espaço livre à frente.', {exec: 'Dê um passo longo, desça até o joelho de trás quase tocar o chão e emende o próximo passo com a outra perna.', ap: 'avanco'}],
    ['Passada andando com barra', 'barra', 'Barbell Walking Lunge', 'Barra no trapézio e espaço livre à frente.', {d: 'afundo-barra', exec: 'Dê um passo longo, desça até o joelho de trás quase tocar o chão e emende o próximo passo com a outra perna.', ap: 'avanco'}],
    ['Passada andando sem peso', 'peso_corporal', 'Bodyweight Walking Lunge|Walking Lunge', 'Mãos na cintura e espaço livre à frente.', {exec: 'Dê um passo longo, desça até o joelho de trás quase tocar o chão e emende o próximo passo com a outra perna.', ap: 'avanco'}],
    ['Afundo lateral com halter', 'halter', 'Side Lunge Dumbbell|Lateral Lunge|Barbell Side Split Squat', 'Em pé, um halter junto ao peito.', {d: 'agachamento-lateral', um: 1, m: 'quadriceps gluteos', exec: 'Dê um passo largo para o lado, desça levando o quadril para trás nessa perna, com a outra esticada, e volte.', erro: 'Tirar o calcanhar do chão ou inclinar demais o tronco.'}],
    ['Afundo cruzado', 'halter', 'Curtsy Lunge Dumbbell|Curtsy Lunge', 'Em pé, um halter em cada mão.', {d: 'afundo-atras', m: 'gluteos quadriceps', exec: 'Leve uma perna para trás e cruze-a por trás da outra, desça até o joelho quase tocar o chão e volte.', erro: 'Girar o quadril ou deixar o joelho da frente cair para dentro.', ap: 'curtsy reverencia'}],
    ['Afundo com salto', 'peso_corporal', 'Jumping Lunge|Split Jump', 'Posição de afundo, mãos livres.', {exec: 'Desça e salte trocando as pernas no ar. Caia com os joelhos dobrados e emende a próxima.', erro: 'Cair com a perna esticada. Pare quando perder o equilíbrio.'}]]);
  familia('bulgaro', {c: 1, m: 'quadriceps gluteos posterior', d: 'bulgaro',
    pr: 'Peito do pé de trás apoiado no banco e pé da frente uns dois passos à frente dele.',
    exec: 'Desça até a coxa da frente ficar paralela ao chão e suba empurrando com o pé inteiro.',
    erro: 'Empurrar com a perna de trás ou ficar perto demais do banco.'}, [
    ['Agachamento búlgaro com halteres', 'halter', 'Bulgarian Split Squat Dumbbell|Bulgarian Split Squat|Split Squat with Dumbbells Rear Foot Elevated', 'Um halter em cada mão, ao lado do corpo.', {ap: 'bulgaro'}],
    ['Agachamento búlgaro com barra', 'barra', 'Bulgarian Split Squat Barbell|One Leg Barbell Squat', 'Barra no trapézio. Aprenda antes sem peso.', {d: 'bulgaro-barra'}],
    ['Agachamento búlgaro no smith', 'smith', 'Bulgarian Split Squat Smith Machine', 'Barra no trapézio, banco atrás de você.', {d: 'bulgaro-barra'}],
    ['Agachamento búlgaro sem peso', 'peso_corporal', 'Bodyweight Bulgarian Split Squat', 'Mãos na cintura ou apoiadas numa parede.']]);
  familia('subida-banco', {c: 1, m: 'quadriceps gluteos posterior', d: 'subida-banco',
    pr: 'Pé inteiro em cima do banco, na altura do joelho ou abaixo.',
    exec: 'Suba empurrando só com a perna de cima até esticá-la e desça devagar com a mesma perna.',
    erro: 'Pegar impulso com o pé do chão ou cair na descida.'}, [
    ['Subida no banco com halteres', 'halter', 'Dumbbell Step Ups|Step Up Dumbbell', 'Um halter em cada mão, ao lado do corpo.', {ap: 'step up'}],
    ['Subida no banco com barra', 'barra', 'Barbell Step Ups|Step Up Barbell', 'Barra no trapézio, banco firme à frente.', {d: 'subida-banco-barra', ap: 'step up'}],
    ['Subida no banco sem peso', 'peso_corporal', 'Step Up|Step-up with Knee Raise', 'Mãos na cintura, banco firme à frente.', {ap: 'step up'}],
    ['Descida controlada do degrau', 'peso_corporal', 'Lateral Step Down|Heel Tap Step Down', 'Em pé num degrau baixo, com uma perna fora dele.', {m: 'quadriceps gluteos', exec: 'Dobre o joelho da perna de apoio até o calcanhar da outra tocar o chão de leve e suba de volta.', erro: 'Deixar o quadril cair para o lado ou o joelho ir para dentro.', ap: 'step down'}]]);
  familia('agachamento-aberto', {c: 1, m: 'gluteos quadriceps posterior', d: 'agachamento-sumo',
    pr: 'Pés bem afastados e pontas para fora.',
    exec: 'Desça na vertical, com os joelhos na direção dos pés, até a coxa ficar paralela ao chão. Suba apertando os glúteos.',
    erro: 'Inclinar o tronco para a frente ou deixar os joelhos fecharem.'}, [
    ['Agachamento sumô com halter', 'halter', 'Plie Dumbbell Squat|Sumo Squat Dumbbell', 'Segure um halter com as duas mãos, entre as pernas.', {ap: 'plie'}],
    ['Agachamento sumô com kettlebell', 'kettlebell', 'Sumo Squat Kettlebell|Kettlebell Sumo Squat', 'Segure o kettlebell com as duas mãos, entre as pernas.', {ap: 'plie'}],
    ['Agachamento sumô com barra', 'barra', 'Wide Stance Barbell Squat|Sumo Squat Barbell', 'Barra no trapézio e pés bem abertos.', {d: 'sumo-barra', ap: 'plie'}],
    ['Agachamento sumô no smith', 'smith', 'Smith Machine Sumo Squat', 'Barra no trapézio e pés bem abertos, um pouco à frente.', {d: 'sumo-barra', ap: 'plie'}],
    ['Agachamento cossaco', 'peso_corporal', 'Cossack Squat', 'Pés bem afastados, mãos juntas à frente do peito.', {d: 'agachamento-lateral', m: 'quadriceps gluteos', exec: 'Desça numa perna, com a outra esticada e a ponta do pé para cima. Volte ao meio e troque o lado.'}]]);
  familia('treno', {c: 1, m: 'quadriceps gluteos posterior', d: 'treno', reg: 'distancia_carga',
    pr: 'Tronco inclinado e braços firmes.',
    exec: 'Dê passos curtos e fortes, empurrando o chão com a ponta dos pés, até completar a distância.',
    erro: 'Arredondar a lombar ou parar no meio, porque sair do lugar é a parte mais pesada.'}, [
    ['Empurrar trenó', 'maquina_anilha', 'Sled Push|Prowler Sprint', 'Mãos nas hastes do trenó, na altura do peito.', {ap: 'prowler'}],
    ['Puxar trenó', 'maquina_anilha', 'Sled Drag - Harness|Sled Pull|Backward Drag', 'De frente para o trenó, segurando as fitas, e ande para trás.', {d: 'treno-puxar', pr: 'Tronco levemente para trás e braços esticados.', exec: 'Ande para trás com passos curtos, empurrando o chão com a ponta dos pés, até completar a distância.'}]]);

  // ===== POSTERIOR DE COXA =====
  familia('flexora', {m: 'posterior', d: 'flexora-deitada',
    pr: 'Joelho na linha do eixo da máquina e rolo logo acima do calcanhar.',
    exec: 'Puxe os calcanhares na direção do glúteo, segure um instante e volte devagar até quase esticar.',
    erro: 'Tirar o quadril do banco ou soltar a volta de uma vez.'}, [
    ['Mesa flexora', 'maquina', 'Lying Leg Curls|Lying Leg Curl Machine', 'Deitado de bruços, com o quadril colado no banco.', {ap: 'flexora deitado'}],
    ['Mesa flexora unilateral', 'maquina', 'Lying Single Leg Curl', 'Uma perna por vez, com metade da carga.'],
    ['Cadeira flexora', 'maquina', 'Seated Leg Curl|Seated Leg Curl Machine', 'Sentado, com a almofada firme em cima das coxas.', {d: 'flexora-sentada', ap: 'flexora sentado'}],
    ['Cadeira flexora unilateral', 'maquina', 'Seated Single Leg Curl', 'Uma perna por vez, com metade da carga.', {d: 'flexora-sentada'}],
    ['Flexora em pé', 'maquina', 'Standing Leg Curl|Standing Leg Curls Machine', 'Em pé, uma perna por vez, com o tronco apoiado.', {d: 'flexora-em-pe', erro: 'Levar a coxa para a frente ou balançar o tronco para ajudar a subida.'}],
    ['Flexora em pé na polia', 'polia', 'Cable Leg Curl|Standing Cable Leg Curl', 'Tornozeleira presa na polia baixa, de frente para ela.', {d: 'flexora-em-pe', pr: 'Segure num apoio e mantenha a coxa parada, ao lado da outra.', erro: 'Levar a coxa para a frente ou balançar o tronco para ajudar a subida.'}],
    ['Flexora deitado com halter', 'halter', 'Lying Leg Curl Dumbbell|Dumbbell Leg Curl', 'De bruços num banco, com um halter leve preso entre os pés.', {pr: 'Joelhos logo depois da borda do banco.'}],
    ['Flexora com elástico', 'elastico', 'Band Leg Curl|Seated Band Hamstring Curl', 'De bruços, com o elástico preso num ponto baixo e no tornozelo.', {pr: 'Quadril no chão.', erro: 'Tirar o quadril do chão ou soltar a volta de uma vez.'}],
    ['Flexora com caneleira', 'outro', 'Ankle Weight Leg Curl', 'Em pé, segurando um apoio, caneleira no tornozelo.', {d: 'flexora-em-pe', pr: 'Joelhos lado a lado e coxa parada.', erro: 'Levar a coxa para a frente ou balançar o tronco para ajudar a subida.'}],
    ['Flexora na bola', 'peso_corporal', 'Ball Leg Curl|Stability Ball Leg Curl', 'De costas no chão, calcanhares em cima da bola.', {d: 'flexora-bola', m: 'posterior gluteos', pr: 'Quadril alto, corpo em linha.', exec: 'Puxe a bola na direção do corpo dobrando os joelhos e estique de novo, sem baixar o quadril.', erro: 'Deixar o quadril cair na volta.'}],
    ['Flexora na fita de suspensão', 'suspensao', 'TRX Hamstring Curl|Suspended Hamstring Curl', 'De costas no chão, calcanhares nas alças.', {d: 'flexora-bola', m: 'posterior gluteos', pr: 'Quadril alto, corpo em linha.', exec: 'Puxe os pés na direção do corpo dobrando os joelhos e estique de novo, sem baixar o quadril.', erro: 'Deixar o quadril cair na volta.'}],
    ['Flexão nórdica', 'peso_corporal', 'Natural Glute Ham Raise|Nordic Hamstring Curl|Nordic Curl', 'Ajoelhado num colchonete, com os calcanhares presos.', {d: 'nordica', pr: 'Corpo reto dos joelhos aos ombros.', exec: 'Desça para a frente o mais devagar que conseguir, amorteça com as mãos no chão e empurre para voltar.', erro: 'Dobrar o quadril na descida. Comece com poucas repetições, porque dá muita dor no dia seguinte.', ap: 'nordic'}],
    ['Elevação de posterior no banco GHD', 'peso_corporal', 'Glute Ham Raise|Floor Glute-Ham Raise', 'Pés presos e joelhos logo atrás da almofada.', {c: 1, d: 'nordica', m: 'posterior gluteos', pr: 'Corpo reto dos joelhos aos ombros.', exec: 'Desça o tronco para a frente até ficar paralelo ao chão e suba dobrando os joelhos.', erro: 'Arquear a lombar para subir ou descer sem controle.', ap: 'glute ham ghd'}]]);
  familia('terra', {c: 1, m: 'posterior gluteos costas', d: 'terra',
    pr: 'Coluna reta, peito aberto e braços esticados antes de puxar.',
    exec: 'Empurre o chão com as pernas e suba quadril e ombros juntos, com a carga raspando nas pernas. Termine em pé, sem jogar o tronco para trás, e desça pelo mesmo caminho.',
    erro: 'Arredondar a lombar ou puxar com os braços. Se a coluna curvar logo na saída do chão, a carga está alta demais.'}, [
    ['Levantamento terra com barra', 'barra', 'Barbell Deadlift|Deadlift Barbell', 'Barra em cima do meio do pé, quase encostada na canela. Segure por fora dos joelhos.', {ap: 'deadlift terra convencional'}],
    ['Levantamento terra sumô', 'barra', 'Sumo Deadlift|Sumo Deadlift Barbell', 'Pés bem abertos, pontas para fora, mãos por dentro dos joelhos.', {d: 'terra-sumo', m: 'gluteos posterior quadriceps costas'}],
    ['Levantamento terra com barra hexagonal', 'barra', 'Trap Bar Deadlift|Deadlift Trap Bar', 'Em pé no meio da barra, segurando nas pegas laterais.', {m: 'quadriceps gluteos posterior costas', d: 'terra', ap: 'trap bar', exec: 'Empurre o chão com as pernas e suba quadril e ombros juntos, com as pegas ao lado do corpo. Termine em pé, sem jogar o tronco para trás, e desça pelo mesmo caminho.'}],
    ['Levantamento terra com halteres', 'halter', 'Deadlift Dumbbell|Dumbbell Deadlift', 'Um halter em cada mão, ao lado dos pés.'],
    ['Levantamento terra com kettlebell', 'kettlebell', 'Kettlebell Deadlift|Kettlebell Dead Clean', 'Kettlebell entre os pés, na linha dos tornozelos.', {um: 1}],
    ['Levantamento terra no smith', 'smith', 'Smith Machine Deadlift|Deadlift Smith Machine', 'Barra na posição mais baixa, em cima do meio do pé.'],
    ['Levantamento terra parcial', 'barra', 'Rack Pulls|Rack Pull', 'Barra apoiada no suporte, logo abaixo dos joelhos.', {m: 'costas gluteos posterior', d: 'terra-alto', ap: 'rack pull'}],
    ['Levantamento terra com déficit', 'barra', 'Deficit Deadlift', 'Em pé numa plataforma de 3 a 5 cm, o que aumenta o caminho da barra.', {erro: 'Usar plataforma alta demais, a ponto de a lombar arredondar na saída.'}],
    ['Levantamento terra com elástico', 'elastico', 'Deadlift Band|Band Deadlift', 'Pise no meio do elástico e segure as pontas com os braços esticados.'],
    ['Levantamento terra na polia', 'polia', 'Cable Deadlifts|Cable Deadlift', 'De frente para as polias baixas, uma pega em cada mão.']]);
  familia('stiff', {c: 1, m: 'posterior gluteos', d: 'stiff',
    pr: 'Joelhos levemente dobrados e parados, coluna reta.',
    exec: 'Leve o quadril para trás e desça a carga rente às pernas até sentir alongar atrás da coxa. Suba empurrando o quadril para a frente.',
    erro: 'Arredondar a lombar para descer mais ou dobrar os joelhos como num agachamento.'}, [
    ['Stiff', 'barra', 'Stiff-Legged Barbell Deadlift|Straight Leg Deadlift|Stiff Leg Deadlift Barbell', 'Barra à frente das coxas, o peso no meio do pé.', {ap: 'stiff com barra'}],
    ['Stiff com halteres', 'halter', 'Stiff-Legged Dumbbell Deadlift|Stiff Leg Deadlift Dumbbell', 'Halteres à frente das coxas, palmas para você.'],
    ['Stiff no smith', 'smith', 'Smith Machine Stiff-Legged Deadlift', 'Barra na altura das coxas, corpo perto dela.'],
    ['Levantamento terra romeno com barra', 'barra', 'Romanian Deadlift|Romanian Deadlift Barbell', 'Comece em pé, com a barra nas coxas. Os joelhos dobram um pouco mais que no stiff.', {ap: 'rdl romeno'}],
    ['Levantamento terra romeno com halteres', 'halter', 'Romanian Deadlift Dumbbell|Dumbbell Romanian Deadlift', 'Comece em pé, halteres nas coxas. Os joelhos dobram um pouco mais que no stiff.', {ap: 'rdl romeno'}],
    ['Stiff na polia', 'polia', 'Cable Romanian Deadlift|Cable Stiff Leg Deadlift', 'De frente para a polia baixa, um passo para trás.', {d: 'stiff'}],
    ['Stiff com kettlebell', 'kettlebell', 'Kettlebell Romanian Deadlift', 'Kettlebell à frente das coxas, segurado com as duas mãos.', {um: 1}],
    ['Stiff com elástico', 'elastico', 'Band Romanian Deadlift|Band Stiff Leg Deadlift', 'Pise no meio do elástico e segure as pontas à frente das coxas.'],
    ['Stiff unilateral com halter', 'halter', 'Single Leg Romanian Deadlift Dumbbell|Single Leg Deadlift Dumbbell', 'Em pé numa perna só, com o halter na mão do lado oposto.', {d: 'stiff-unilateral', um: 1, pr: 'Quadril virado para o chão o tempo todo.', exec: 'Incline o tronco levando a outra perna para trás, na mesma linha, e volte apertando o glúteo.', erro: 'Abrir o quadril para o lado. Segure num apoio se faltar equilíbrio.', ap: 'aviao'}],
    ['Stiff unilateral com kettlebell', 'kettlebell', 'Kettlebell One-Legged Deadlift|Single Leg Deadlift Kettlebell', 'Em pé numa perna só, com o kettlebell na mão do lado oposto.', {d: 'stiff-unilateral', um: 1, pr: 'Quadril virado para o chão o tempo todo.', exec: 'Incline o tronco levando a outra perna para trás, na mesma linha, e volte apertando o glúteo.', erro: 'Abrir o quadril para o lado. Segure num apoio se faltar equilíbrio.', ap: 'aviao'}],
    ['Stiff unilateral sem peso', 'peso_corporal', 'Single Leg Romanian Deadlift Bodyweight', 'Em pé numa perna só, braços soltos.', {d: 'stiff-unilateral', pr: 'Quadril virado para o chão o tempo todo.', exec: 'Incline o tronco levando a outra perna para trás, na mesma linha, e volte apertando o glúteo.', erro: 'Abrir o quadril para o lado. Segure num apoio se faltar equilíbrio.', ap: 'aviao'}],
    ['Bom dia com barra', 'barra', 'Good Morning|Good Morning Barbell', 'Barra no trapézio, como no agachamento. Comece leve.', {d: 'bom-dia', exec: 'Leve o quadril para trás e incline o tronco até quase ficar paralelo ao chão. Suba empurrando o quadril para a frente.', erro: 'Arredondar a lombar ou usar carga de agachamento.', ap: 'good morning'}],
    ['Bom dia com elástico', 'elastico', 'Band Good Morning', 'Elástico embaixo dos pés e atrás do pescoço.', {d: 'bom-dia', exec: 'Leve o quadril para trás e incline o tronco até quase ficar paralelo ao chão. Suba empurrando o quadril para a frente.', ap: 'good morning'}]]);
  familia('balanco', {c: 1, m: 'gluteos posterior', d: 'balanco',
    pr: 'Pés na largura dos ombros e coluna reta.',
    exec: 'Leve a carga entre as pernas com o quadril para trás e estenda o quadril com força. Os braços só acompanham até a altura do peito.',
    erro: 'Levantar com os braços ou agachar. A força vem do quadril.'}, [
    ['Balanço com kettlebell', 'kettlebell', 'Kettlebell Swing|One-Arm Kettlebell Swings', 'Kettlebell um passo à frente, segurado com as duas mãos.', {um: 1, ap: 'swing'}],
    ['Balanço com halter', 'halter', 'Dumbbell Swing', 'Segure um halter por uma das pontas, com as duas mãos.', {um: 1, ap: 'swing'}],
    ['Puxada entre as pernas na polia', 'polia', 'Pull Through|Cable Pull Through', 'De costas para a polia baixa, corda entre as pernas.', {d: 'puxada-entre-pernas', exec: 'Leve o quadril para trás até sentir alongar atrás da coxa e estenda o quadril apertando os glúteos.', erro: 'Puxar com os braços ou jogar o tronco para trás no fim.', ap: 'pull through'}]]);

  // ===== GLÚTEOS =====
  familia('elevacao-pelvica', {c: 1, m: 'gluteos posterior', d: 'elevacao-pelvica',
    pr: 'Costas apoiadas no banco na altura das escápulas e pés inteiros no chão.',
    exec: 'Suba o quadril até o corpo ficar em linha, com a canela na vertical, aperte os glúteos um segundo e desça devagar.',
    erro: 'Arquear a lombar no alto. Mantenha o queixo perto do peito e as costelas baixas.'}, [
    ['Elevação pélvica', 'barra', 'Barbell Hip Thrust|Hip Thrust Barbell', 'Barra na dobra do quadril, com uma almofada embaixo dela.', {ap: 'hip thrust'}],
    ['Elevação pélvica na máquina', 'maquina', 'Hip Thrust Machine|Machine Hip Thrust', 'Cinto ou almofada na dobra do quadril e pés na plataforma.', {ap: 'hip thrust'}],
    ['Elevação pélvica no smith', 'smith', 'Smith Machine Hip Thrust|Smith Machine Hip Raise|Hip Thrust Smith Machine', 'Barra na dobra do quadril, com uma almofada embaixo dela.', {ap: 'hip thrust'}],
    ['Elevação pélvica com halter', 'halter', 'Dumbbell Hip Thrust', 'Halter deitado na dobra do quadril, segurado com as duas mãos.', {ap: 'hip thrust', um: 1}],
    ['Elevação pélvica com elástico', 'elastico', 'Hip Lift with Band|Band Hip Thrust', 'Elástico por cima do quadril, preso embaixo dos pés.', {ap: 'hip thrust'}],
    ['Elevação pélvica unilateral', 'peso_corporal', 'Single Leg Hip Thrust|Single Leg Glute Bridge Elevated', 'Um pé no chão e a outra perna no ar.', {d: 'elevacao-pelvica-um', ap: 'hip thrust'}],
    ['Elevação pélvica sem peso', 'peso_corporal', 'Bodyweight Hip Thrust', 'Mãos no banco ou cruzadas no peito.', {ap: 'hip thrust'}],
    ['Ponte de glúteos', 'peso_corporal', 'Butt Lift (Bridge)|Glute Bridge', 'De costas no chão, joelhos dobrados e pés perto do quadril.', {d: 'ponte', pr: 'Braços ao lado do corpo.'}],
    ['Ponte de glúteos com barra', 'barra', 'Barbell Glute Bridge', 'De costas no chão, com a barra na dobra do quadril e uma almofada embaixo dela.', {d: 'ponte', pr: 'Pés perto do quadril.'}],
    ['Ponte de glúteos com halter', 'halter', 'Dumbbell Glute Bridge', 'De costas no chão, halter na dobra do quadril.', {d: 'ponte', um: 1, pr: 'Pés perto do quadril.'}],
    ['Ponte de glúteos unilateral', 'peso_corporal', 'Single Leg Glute Bridge', 'De costas no chão, um pé apoiado e a outra perna no ar.', {d: 'ponte-um', pr: 'Quadril nivelado.'}],
    ['Ponte de glúteos com elástico', 'elastico', 'Banded Glute Bridge', 'De costas no chão, elástico logo acima dos joelhos.', {d: 'ponte', pr: 'Empurre os joelhos para fora o tempo todo.'}],
    ['Ponte de glúteos com pés juntos', 'peso_corporal', 'Frog Pumps|Frog Pump', 'De costas no chão, solas dos pés juntas e joelhos abertos.', {d: 'ponte', m: 'gluteos', c: 0, pr: 'Queixo perto do peito.', ap: 'frog pump sapo'}]]);
  familia('coice', {m: 'gluteos posterior', d: 'coice-pe',
    pr: 'Tronco levemente inclinado e abdômen firme.',
    exec: 'Leve a perna para trás até sentir o glúteo apertar, segure um instante e volte devagar.',
    erro: 'Arquear a lombar para subir mais a perna.'}, [
    ['Coice na polia', 'polia', 'One-Legged Cable Kickback|Glute Kickback Cable|Cable Glute Kickback', 'Tornozeleira na polia baixa, de frente para ela, segurando a estrutura.', {ap: 'gluteo na polia'}],
    ['Coice na máquina', 'maquina', 'Glute Kickback Machine|Rear Kick Machine', 'Tronco no apoio e pé na plataforma ou no rolo.', {ap: 'gluteo maquina'}],
    ['Coice com elástico', 'elastico', 'Band Glute Kickback|Kickback Band', 'Elástico preso num ponto baixo e no tornozelo, mãos num apoio.'],
    ['Coice com caneleira', 'outro', 'Ankle Weight Glute Kickback', 'Em quatro apoios, caneleira no tornozelo.', {d: 'coice-quatro', pr: 'Mãos embaixo dos ombros.'}],
    ['Coice em quatro apoios', 'peso_corporal', 'Glute Kickback|Donkey Kick|Kneeling Glute Kickback', 'Mãos embaixo dos ombros e joelhos embaixo do quadril.', {d: 'coice-quatro', m: 'gluteos', pr: 'Olhar para o chão.', exec: 'Suba uma perna com o joelho dobrado, empurrando o pé para o teto, e volte sem encostar no chão.', ap: 'donkey kick'}],
    ['Extensão de quadril no banco', 'peso_corporal', 'Reverse Hyperextension|Flat Bench Leg Pull-In Reverse', 'De bruços num banco alto, com o quadril na borda e as pernas para fora.', {d: 'hiper-invertida', pr: 'Segure o banco com firmeza.', exec: 'Suba as pernas esticadas até ficarem na linha do tronco e desça devagar.', ap: 'hiperextensao invertida reverse hyper'}],
    ['Extensão de quadril na máquina', 'maquina', 'Hip Extension Machine|Reverse Hyperextension Machine', 'De bruços no apoio, com os tornozelos no rolo.', {d: 'hiper-invertida', pr: 'Segure as pegas com firmeza.', exec: 'Suba as pernas até ficarem na linha do tronco e desça devagar.', ap: 'reverse hyper'}]]);
  familia('abducao', {m: 'gluteos', d: 'abdutora',
    pr: 'Costas no encosto e quadril parado.',
    exec: 'Abra as pernas até onde conseguir, segure um segundo e volte devagar, sem deixar a carga bater.',
    erro: 'Usar impulso ou soltar a volta de uma vez.'}, [
    ['Cadeira abdutora', 'maquina', 'Thigh Abductor|Hip Abduction Machine', 'Almofadas por fora dos joelhos. Inclinar o tronco para a frente muda o foco dentro do glúteo.'],
    ['Abdução na polia', 'polia', 'Cable Hip Abduction|Hip Abduction Cable', 'Tornozeleira na polia baixa, de lado para ela, perna de fora trabalhando.', {d: 'abducao-pe', pr: 'Tronco reto, mão num apoio.', erro: 'Inclinar o tronco para o lado oposto.'}],
    ['Abdução com elástico sentado', 'elastico', 'Seated Band Hip Abduction|Thigh Abductor Band', 'Sentado na ponta do banco, elástico logo acima dos joelhos.'],
    ['Abdução em pé com elástico', 'elastico', 'Standing Band Hip Abduction', 'Elástico nos tornozelos, mão num apoio.', {d: 'abducao-pe', pr: 'Tronco reto.', erro: 'Inclinar o tronco para o lado oposto.'}],
    ['Abdução com caneleira', 'outro', 'Standing Hip Abduction Ankle Weight', 'Caneleira no tornozelo, mão num apoio.', {d: 'abducao-pe', pr: 'Tronco reto.', erro: 'Inclinar o tronco para o lado oposto.'}],
    ['Abdução deitado de lado', 'peso_corporal', 'Side Leg Raises|Lying Side Leg Raise|Side Lying Hip Abduction', 'Deitado de lado, corpo em linha e perna de cima esticada.', {d: 'abducao-deitado', pr: 'Ponta do pé virada para a frente.', exec: 'Suba a perna de cima até uns 45 graus e desça devagar, sem encostar na outra.', erro: 'Rodar o quadril para trás para subir mais a perna.'}],
    ['Concha com elástico', 'elastico', 'Clamshell|Banded Clamshell', 'Deitado de lado, joelhos dobrados e elástico acima deles.', {d: 'concha', pr: 'Pés juntos e quadril parado.', exec: 'Abra o joelho de cima sem separar os pés, segure um segundo e volte.', erro: 'Rolar o quadril para trás para abrir mais.', ap: 'ostra'}],
    ['Concha sem peso', 'peso_corporal', 'Bodyweight Clamshell', 'Deitado de lado, joelhos dobrados.', {d: 'concha', pr: 'Pés juntos e quadril parado.', exec: 'Abra o joelho de cima sem separar os pés, segure um segundo e volte.', erro: 'Rolar o quadril para trás para abrir mais.', ap: 'ostra'}],
    ['Hidrante', 'peso_corporal', 'Fire Hydrant', 'Em quatro apoios, mãos embaixo dos ombros.', {d: 'hidrante', pr: 'Coluna parada.', exec: 'Suba um joelho para o lado, sem esticar a perna, até a altura do quadril. Volte devagar.', erro: 'Inclinar o corpo para o outro lado.', ap: 'fire hydrant'}],
    ['Passo lateral com elástico', 'elastico', 'Monster Walk|Lateral Band Walk', 'Elástico acima dos joelhos ou nos tornozelos, joelhos levemente dobrados.', {c: 1, d: 'passo-lateral', m: 'gluteos quadriceps', pr: 'Tronco parado.', exec: 'Dê passos para o lado mantendo o elástico esticado o tempo todo. Vá e volte.', erro: 'Juntar os pés ou deixar os joelhos caírem para dentro.', ap: 'monster walk'}]]);
  familia('aducao', {m: 'gluteos*', alvo: 'adutores', d: 'adutora',
    pr: 'Costas no encosto e quadril parado.',
    exec: 'Feche as pernas até se encontrarem, aperte um segundo e abra devagar.',
    erro: 'Abrir além do confortável ou deixar a carga puxar de volta.'}, [
    ['Cadeira adutora', 'maquina', 'Thigh Adductor|Hip Adduction Machine', 'Almofadas por dentro dos joelhos, abertura confortável.', {ap: 'parte interna da coxa'}],
    ['Adução na polia', 'polia', 'Cable Hip Adduction|Hip Adduction Cable', 'Tornozeleira na polia baixa, de lado para ela, perna de dentro trabalhando.', {d: 'aducao-pe', pr: 'Tronco reto, mão num apoio.', exec: 'Cruze a perna à frente da outra e volte devagar.', ap: 'parte interna da coxa'}],
    ['Adução com elástico', 'elastico', 'Band Hip Adductions|Band Hip Adduction', 'Elástico preso num ponto baixo e no tornozelo de dentro.', {d: 'aducao-pe', pr: 'Tronco reto, mão num apoio.', exec: 'Cruze a perna à frente da outra e volte devagar.', ap: 'parte interna da coxa'}],
    ['Aperto de bola entre os joelhos', 'outro', 'Adductor Squeeze|Ball Squeeze', 'Sentado, com uma bola entre os joelhos.', {reg: 'tempo', exec: 'Aperte a bola com força constante até completar o tempo, respirando normal.', erro: 'Prender a respiração enquanto aperta.', ap: 'parte interna da coxa'}],
    ['Prancha Copenhague', 'peso_corporal', 'Copenhagen Plank|Copenhagen Adduction', 'De lado, antebraço no chão e a perna de cima apoiada num banco.', {d: 'prancha-lateral', reg: 'tempo', m: 'gluteos* abdomen', pr: 'Corpo em linha.', exec: 'Suba o quadril e segure, com a perna de baixo solta, até completar o tempo.', erro: 'Deixar o quadril cair. Apoie o joelho no banco em vez do pé para facilitar.', ap: 'parte interna da coxa'}]]);

  // ===== PANTURRILHAS =====
  familia('panturrilha', {m: 'panturrilhas', d: 'panturrilha-pe',
    pr: 'Ponta dos pés no degrau e calcanhares para fora.',
    exec: 'Desça o calcanhar até alongar, suba o máximo que conseguir e segure um segundo no alto.',
    erro: 'Quicar embaixo ou fazer só a metade do caminho.'}, [
    ['Panturrilha em pé na máquina', 'maquina', 'Standing Calf Raises|Standing Calf Raise Machine', 'Ombros embaixo das almofadas, joelhos quase esticados.', {ap: 'gemeos'}],
    ['Panturrilha em pé com barra', 'barra', 'Standing Barbell Calf Raise|Standing Calf Raise Barbell', 'Barra no trapézio, num suporte com travas.', {ap: 'gemeos'}],
    ['Panturrilha em pé no smith', 'smith', 'Smith Machine Calf Raise|Standing Calf Raise Smith', 'Barra no trapézio e um degrau embaixo dela.', {ap: 'gemeos'}],
    ['Panturrilha em pé com halteres', 'halter', 'Standing Dumbbell Calf Raise|Standing Calf Raise Dumbbell', 'Um halter em cada mão, ao lado do corpo.', {d: 'panturrilha-livre', ap: 'gemeos'}],
    ['Panturrilha em pé sem peso', 'peso_corporal', 'Standing Calf Raise Bodyweight|Calf Raise', 'Mão numa parede só para equilibrar.', {d: 'panturrilha-livre', ap: 'gemeos'}],
    ['Panturrilha unilateral sem peso', 'peso_corporal', 'Single Leg Standing Calf Raise|Single Leg Calf Raise', 'Um pé no degrau, o outro no ar, mão numa parede.', {d: 'panturrilha-um', ap: 'gemeos'}],
    ['Panturrilha unilateral com halter', 'halter', 'Single Leg Standing Calf Raise Dumbbell|Dumbbell Single Leg Calf Raise', 'Um pé no degrau e o halter na mão do mesmo lado.', {d: 'panturrilha-um', um: 1, ap: 'gemeos'}],
    ['Panturrilha sentado', 'maquina_anilha', 'Seated Calf Raise|Seated Calf Raise Machine', 'Almofada em cima dos joelhos, que ficam a 90 graus.', {d: 'panturrilha-sentado', ap: 'soleo', erro: 'Quicar embaixo. Desça em três segundos e só até onde não dói.'}],
    ['Panturrilha sentado com halteres', 'halter', 'Dumbbell Seated One-Leg Calf Raise|Seated Calf Raise Dumbbell', 'Sentado num banco, halteres em cima dos joelhos.', {d: 'panturrilha-sentado', um: 1, ap: 'soleo'}],
    ['Panturrilha sentado com barra', 'barra', 'Seated Calf Raise Barbell', 'Sentado num banco, barra em cima dos joelhos com uma almofada.', {d: 'panturrilha-sentado', ap: 'soleo'}],
    ['Panturrilha no leg press', 'maquina_anilha', 'Calf Press On The Leg Press Machine|Calf Press Machine', 'Ponta dos pés na borda de baixo da plataforma, joelhos quase esticados.', {d: 'panturrilha-leg-press', pr: 'Não destrave a segurança.', ap: 'gemeos'}],
    ['Panturrilha no leg press horizontal', 'maquina', 'Calf Press Seated Leg Press|Calf Extension Machine', 'Ponta dos pés na borda da plataforma, joelhos quase esticados.', {d: 'panturrilha-leg-press', pr: 'Quadril no encosto.', ap: 'gemeos'}],
    ['Panturrilha burrico', 'maquina', 'Donkey Calf Raises|Donkey Calf Raise', 'Tronco inclinado no apoio e almofada em cima do quadril.', {d: 'panturrilha-burro', ap: 'gemeos donkey'}],
    ['Panturrilha no hack', 'maquina_anilha', 'Hack Squat Calf Raise|Calf Raise Hack Machine', 'De frente ou de costas no hack, ponta dos pés na borda da plataforma.', {ap: 'gemeos'}],
    ['Panturrilha com elástico', 'elastico', 'Calf Press With Bands|Calf Raises - With Bands|Band Calf Press', 'Sentado, perna esticada, elástico na ponta do pé.', {d: 'ponta-pe', pr: 'Joelho esticado.', exec: 'Empurre a ponta do pé para a frente, segure um segundo e volte devagar.', erro: 'Deixar o elástico escapar do pé: prenda bem antes de começar.'}],
    ['Panturrilha na polia', 'polia', 'Cable Standing Calf Raise|Standing Cable Calf Raise', 'Polia baixa com cinto ou barra, ponta dos pés num degrau.', {d: 'panturrilha-livre', ap: 'gemeos'}],
    ['Pular corda', 'outro', 'Jump Rope|Rope Jumping|Skipping', 'Corda com as pontas na altura das axilas.', {c: 1, d: 'pular-corda', reg: 'tempo', m: 'panturrilhas quadriceps ombros', pr: 'Cotovelos perto do corpo.', exec: 'Dê saltos baixos na ponta dos pés, girando a corda com os punhos, até completar o tempo.', erro: 'Saltar alto demais ou cair com o calcanhar.'}],
    ['Elevação da ponta dos pés', 'peso_corporal', 'Tibialis Raise|Tibialis Anterior Raise', 'Costas na parede e pés um passo à frente.', {d: 'tibial', m: 'panturrilhas*', alvo: 'tibial', pr: 'Joelhos esticados.', exec: 'Suba a ponta dos pés o máximo que conseguir, com os calcanhares no chão, e desça devagar.', erro: 'Dobrar os joelhos ou tirar o quadril da parede.', ap: 'tibial anterior canela'}]]);

  // ===== ABDÔMEN E LOMBAR =====
  familia('abdominal', {m: 'abdomen', d: 'abdominal',
    pr: 'Lombar no apoio e queixo afastado do peito.',
    exec: 'Solte o ar e enrole o tronco, levando as costelas na direção do quadril. Segure um instante e volte devagar.',
    erro: 'Puxar a cabeça com as mãos ou subir com impulso.'}, [
    ['Abdominal na máquina', 'maquina', 'Ab Crunch Machine|Crunch Machine', 'Ajuste o banco para a almofada ficar no alto do peito.', {d: 'abdominal-maquina', pr: 'Puxe com o abdômen, não com os braços.'}],
    ['Abdominal curto', 'peso_corporal', 'Crunches|Crunch', 'De costas, joelhos dobrados e mãos ao lado da cabeça.', {ap: 'crunch supra'}],
    ['Abdominal curto com anilha', 'anilha', 'Weighted Crunches|Crunch Weighted', 'De costas, joelhos dobrados, anilha abraçada no peito.', {ap: 'crunch supra'}],
    ['Abdominal completo', 'peso_corporal', 'Sit-Up|Sit Up|3/4 Sit-Up', 'De costas, joelhos dobrados e pés no chão.', {d: 'abdominal-completo', exec: 'Suba o tronco inteiro até ficar sentado e desça devagar, uma vértebra por vez.', ap: 'sit up'}],
    ['Abdominal completo com anilha', 'anilha', 'Weighted Sit-Ups|Sit Up Weighted', 'De costas, joelhos dobrados, anilha abraçada no peito.', {d: 'abdominal-completo', exec: 'Suba o tronco inteiro até ficar sentado e desça devagar, uma vértebra por vez.', ap: 'sit up'}],
    ['Abdominal no banco declinado', 'peso_corporal', 'Decline Crunch|Decline Sit Up', 'Pés presos no rolo do banco e mãos no peito.', {d: 'abdominal-declinado'}],
    ['Abdominal no banco declinado com anilha', 'anilha', 'Decline Crunch Weighted|Decline Sit Up Weighted', 'Pés presos no rolo do banco, anilha abraçada no peito.', {d: 'abdominal-declinado'}],
    ['Abdominal na bola', 'peso_corporal', 'Exercise Ball Crunch|Stability Ball Crunch', 'Lombar apoiada na bola e pés firmes no chão.', {d: 'abdominal-bola', pr: 'Queixo afastado do peito.'}],
    ['Abdominal na polia ajoelhado', 'polia', 'Cable Crunch|Kneeling Cable Crunch', 'Ajoelhado de frente para a polia alta, corda ao lado da cabeça.', {d: 'abdominal-polia', pr: 'Quadril parado.', exec: 'Enrole o tronco levando os cotovelos na direção das coxas e volte devagar.', erro: 'Sentar nos calcanhares ou puxar com os braços.'}],
    ['Abdominal na polia em pé', 'polia', 'Standing Cable Crunch|Rope Crunch Standing', 'De costas para a polia alta, corda ao lado do pescoço.', {d: 'abdominal-polia-pe', pr: 'Joelhos levemente dobrados.', exec: 'Enrole o tronco para baixo e volte devagar.', erro: 'Dobrar só o quadril em vez de enrolar o tronco.'}],
    ['Abdominal com elástico', 'elastico', 'Band Crunch|Kneeling Band Crunch', 'Ajoelhado, elástico preso no alto e seguro ao lado da cabeça.', {d: 'abdominal-polia', pr: 'Quadril parado.', exec: 'Enrole o tronco levando os cotovelos na direção das coxas e volte devagar.', erro: 'Sentar nos calcanhares ou puxar com os braços.'}],
    ['Abdominal com pés elevados', 'peso_corporal', 'Crunch - Legs On Exercise Ball|Tuck Crunch|Feet Elevated Crunch', 'De costas, panturrilhas em cima de um banco e joelhos a 90 graus.', {d: 'abdominal-pes-altos'}],
    ['Abdominal borboleta', 'peso_corporal', 'Butterfly Sit Up|Frog Sit-Ups', 'De costas, solas dos pés juntas e joelhos abertos.', {d: 'abdominal-completo', exec: 'Suba o tronco inteiro até tocar os pés com as mãos e desça devagar.', ap: 'butterfly sit up'}],
    ['Toque nos calcanhares', 'peso_corporal', 'Heel Taps|Alternate Heel Touchers', 'De costas, joelhos dobrados e ombros fora do chão.', {d: 'abdominal', pr: 'Braços ao lado do corpo.', exec: 'Incline o tronco para um lado até tocar o calcanhar e troque, sem deitar.', erro: 'Forçar o pescoço para a frente.'}],
    ['Toque nos pés', 'peso_corporal', 'Toe Touchers|Toe Touch Crunch', 'De costas, pernas esticadas para cima.', {d: 'canivete-alto', pr: 'Lombar no chão.', exec: 'Leve as mãos na direção dos pés, tirando os ombros do chão, e volte devagar.'}],
    ['Abdominal cruzado', 'peso_corporal', 'Cross-Body Crunch|Oblique Crunches|Elbow to Knee', 'De costas, joelhos dobrados e mãos ao lado da cabeça.', {d: 'bicicleta', exec: 'Leve um ombro na direção do joelho oposto, segure um instante, volte e troque o lado.', ap: 'obliquo'}],
    ['Abdominal bicicleta', 'peso_corporal', 'Air Bike|Bicycle Crunch', 'De costas, mãos ao lado da cabeça e pernas no ar.', {d: 'bicicleta', exec: 'Leve um ombro na direção do joelho oposto enquanto a outra perna estica. Troque sem pressa.', ap: 'obliquo'}],
    ['Abdominal canivete', 'peso_corporal', 'Jackknife Sit-Up|V-Up|V Up', 'De costas, corpo esticado e braços atrás da cabeça.', {d: 'canivete', pr: 'Abdômen firme.', exec: 'Suba tronco e pernas ao mesmo tempo até as mãos chegarem perto dos pés e desça devagar.', erro: 'Arquear a lombar na descida. Dobre os joelhos se isso acontecer.', ap: 'v up'}],
    ['Abdominal sentado com joelhos no peito', 'peso_corporal', 'Seated Flat Bench Leg Pull-In|Knee Tuck Seated', 'Sentado na ponta do banco, mãos apoiadas atrás.', {d: 'recolhimento-sentado', pr: 'Tronco levemente para trás.', exec: 'Puxe os joelhos na direção do peito e estique as pernas de novo sem encostar no chão.', erro: 'Balançar o tronco para ganhar impulso.'}]]);
  familia('infra', {m: 'abdomen', d: 'infra',
    pr: 'Lombar colada no apoio.',
    exec: 'Suba as pernas devagar e desça só até onde a lombar continuar no lugar.',
    erro: 'Deixar a lombar sair do chão na descida ou usar o balanço das pernas.'}, [
    ['Elevação de pernas deitado', 'peso_corporal', 'Flat Bench Lying Leg Raise|Lying Leg Raise', 'De costas, pernas esticadas e mãos embaixo do quadril.', {ap: 'infra'}],
    ['Elevação de joelhos deitado', 'peso_corporal', 'Lying Knee Raise|Reverse Crunch', 'De costas, joelhos dobrados e braços ao lado do corpo.', {d: 'infra-joelhos', exec: 'Leve os joelhos na direção do peito até o quadril sair do chão e desça devagar.', ap: 'infra reverse crunch'}],
    ['Elevação de pernas no banco declinado', 'peso_corporal', 'Decline Reverse Crunch|Decline Leg Raise', 'Deitado no banco com a cabeça para o alto, segurando o rolo.', {ap: 'infra', erro: 'Deixar a lombar sair do banco na descida ou usar o balanço das pernas.'}],
    ['Tesoura', 'peso_corporal', 'Flutter Kicks|Scissor Kick', 'De costas, pernas esticadas a um palmo do chão.', {d: 'tesoura', exec: 'Alterne as pernas para cima e para baixo em movimentos curtos.', ap: 'infra flutter'}],
    ['Elevação de pernas na barra', 'peso_corporal', 'Hanging Leg Raise', 'Pendurado na barra, corpo parado.', {d: 'suspenso', pr: 'Ombros longe das orelhas.', exec: 'Suba as pernas esticadas até a altura do quadril, enrolando a bacia no fim, e desça devagar.', erro: 'Balançar o corpo. Pare um instante embaixo.', ap: 'infra'}],
    ['Elevação de joelhos na barra', 'peso_corporal', 'Hanging Knee Raise', 'Pendurado na barra, corpo parado.', {d: 'suspenso-joelhos', pr: 'Ombros longe das orelhas.', exec: 'Suba os joelhos acima do quadril, enrolando a bacia no fim, e desça devagar.', erro: 'Balançar o corpo. Pare um instante embaixo.', ap: 'infra'}],
    ['Pés na barra', 'peso_corporal', 'Toes To Bar|Hanging Pike', 'Pendurado na barra, corpo parado.', {d: 'suspenso-alto', pr: 'Ombros longe das orelhas.', exec: 'Suba as pernas até os pés tocarem a barra e desça controlando.', erro: 'Descer solto e perder o controle do balanço.', ap: 'toes to bar'}],
    ['Elevação de joelhos na barra com giro', 'peso_corporal', 'Hanging Oblique Knee Raise|Hanging Knee Raise Twist', 'Pendurado na barra, corpo parado.', {d: 'suspenso-joelhos', pr: 'Ombros longe das orelhas.', exec: 'Suba os joelhos na direção de um ombro, desça devagar e troque o lado.', erro: 'Balançar o corpo de um lado para o outro.', ap: 'obliquo'}],
    ['Elevação de joelhos na cadeira romana', 'peso_corporal', 'Knee/Hip Raise On Parallel Bars|Knee Raise Parallel Bars|Captains Chair', 'Antebraços nos apoios e costas no encosto.', {d: 'cadeira-romana', pr: 'Ombros longe das orelhas.', exec: 'Suba os joelhos acima do quadril, enrolando a bacia no fim, e desça devagar.', ap: 'infra', erro: 'Balançar as pernas ou tirar as costas do encosto para ajudar.'}],
    ['Elevação de pernas na cadeira romana', 'peso_corporal', 'Leg Raise Parallel Bars|Vertical Leg Raise', 'Antebraços nos apoios e costas no encosto.', {d: 'cadeira-romana-reta', pr: 'Ombros longe das orelhas.', exec: 'Suba as pernas esticadas até a altura do quadril e desça devagar.', ap: 'infra', erro: 'Balançar as pernas ou tirar as costas do encosto para ajudar.'}],
    ['Recolhimento de joelhos na fita de suspensão', 'suspensao', 'Suspended Reverse Crunch|TRX Knee Tuck', 'Posição de flexão, com os pés nas alças.', {d: 'recolhimento-prancha', pr: 'Mãos embaixo dos ombros.', exec: 'Puxe os joelhos na direção do peito e volte a esticar o corpo.', erro: 'Deixar o quadril cair na volta.'}],
    ['Recolhimento de joelhos na bola', 'peso_corporal', 'Exercise Ball Pull-In|Stability Ball Knee Tuck', 'Posição de flexão, com as canelas em cima da bola.', {d: 'recolhimento-prancha', pr: 'Mãos embaixo dos ombros.', exec: 'Puxe a bola com os joelhos na direção do peito e volte a esticar o corpo.', erro: 'Deixar o quadril cair na volta.'}],
    ['Elevação de pernas na polia', 'polia', 'Cable Reverse Crunch|Kneeling Cable Knee Raise', 'De costas no chão, cabo da polia baixa preso nos tornozelos.', {d: 'infra-joelhos', exec: 'Puxe os joelhos na direção do peito até o quadril sair do chão e volte devagar.', ap: 'infra', erro: 'Arquear a lombar na descida ou soltar a volta de uma vez.'}],
    ['Dragão', 'peso_corporal', 'Dragon Flag', 'De costas num banco, segurando atrás da cabeça.', {d: 'dragao', pr: 'Exercício avançado.', exec: 'Suba o corpo inteiro em bloco, apoiado só nos ombros, e desça o mais devagar que conseguir.', erro: 'Dobrar o quadril ou arquear a lombar na descida.', ap: 'dragon flag'}]]);
  familia('prancha', {m: 'abdomen', d: 'prancha', reg: 'tempo',
    pr: 'Corpo em linha da cabeça aos calcanhares.',
    exec: 'Aperte abdômen e glúteos e segure a posição, respirando normal, até completar o tempo.',
    erro: 'Deixar o quadril cair ou subir demais. Pare quando perder a linha.'}, [
    ['Prancha', 'peso_corporal', 'Plank', 'Antebraços no chão, cotovelos embaixo dos ombros.', {ap: 'prancha abdominal'}],
    ['Prancha com braços esticados', 'peso_corporal', 'High Plank|Push Up Plank', 'Mãos no chão, embaixo dos ombros.', {d: 'prancha-alta'}],
    ['Prancha com anilha', 'anilha', 'Weighted Plank', 'Antebraços no chão. Peça para alguém pôr a anilha no meio das costas.', {reg: 'tempo_carga'}],
    ['Prancha lateral', 'peso_corporal', 'Side Plank|Side Bridge', 'De lado, um antebraço no chão e pés juntos.', {d: 'prancha-lateral', ap: 'obliquo'}],
    ['Prancha com toque no ombro', 'peso_corporal', 'Shoulder Taps|Plank Shoulder Tap', 'Mãos no chão, embaixo dos ombros, pés afastados.', {d: 'prancha-toque', reg: 'corpo_reps', exec: 'Leve uma mão até o ombro oposto e volte, alternando, sem girar o quadril.', erro: 'Balançar o quadril de um lado para o outro. Afaste mais os pés.'}],
    ['Prancha na bola', 'peso_corporal', 'Stability Ball Plank', 'Antebraços em cima da bola, pés no chão.', {d: 'prancha-inclinada'}],
    ['Prancha na fita de suspensão', 'suspensao', 'TRX Plank|Suspended Plank', 'Antebraços no chão e pés nas alças.', {reg: 'tempo'}],
    ['Prancha com subida', 'peso_corporal', 'Plank Up Down|Plank to Push Up', 'Comece com os antebraços no chão.', {d: 'prancha-alta', reg: 'corpo_reps', exec: 'Suba para as mãos, um braço por vez, e desça de volta para os antebraços. Alterne o braço que começa.', erro: 'Girar o quadril ao trocar de apoio.'}],
    ['Prancha invertida', 'peso_corporal', 'Reverse Plank', 'De barriga para cima, mãos atrás do quadril e calcanhares no chão.', {d: 'prancha-invertida', m: 'gluteos abdomen', exec: 'Suba o quadril até o corpo ficar em linha e segure até completar o tempo.', erro: 'Deixar o quadril cair antes do fim do tempo.'}],
    ['Canoinha', 'peso_corporal', 'Hollow Hold|Hollow Rock', 'De costas, braços e pernas esticados.', {d: 'canoa', pr: 'Lombar colada no chão.', exec: 'Tire ombros e pernas do chão e segure até completar o tempo.', erro: 'Deixar a lombar sair do chão. Suba mais as pernas se precisar.', ap: 'hollow'}],
    ['Vácuo abdominal', 'peso_corporal', 'Stomach Vacuum', 'Em pé ou em quatro apoios.', {d: 'vacuo', pr: 'Solte todo o ar antes de começar.', exec: 'Puxe o umbigo para dentro e segure sem respirar fundo até completar o tempo.', erro: 'Insistir se sentir tontura: solte e respire normal.', ap: 'stomach vacuum'}],
    ['L na paralela', 'peso_corporal', 'L-Sit Hold|L Sit', 'Mãos nas barras paralelas e braços esticados.', {d: 'l-sit', pr: 'Ombros longe das orelhas.', exec: 'Suba as pernas esticadas até a altura do quadril e segure. Dobre os joelhos para facilitar.', erro: 'Afundar os ombros na direção das orelhas.', ap: 'l sit'}]]);
  familia('nucleo-dinamico', {m: 'abdomen', d: 'escalador',
    pr: 'Abdômen firme e respiração solta.',
    exec: 'Faça o movimento devagar, sem perder a posição do tronco.',
    erro: 'Acelerar e perder o controle do quadril.'}, [
    ['Escalador', 'peso_corporal', 'Mountain Climbers|Mountain Climber', 'Posição de flexão, mãos embaixo dos ombros.', {c: 1, reg: 'tempo', m: 'abdomen quadriceps ombros', exec: 'Leve um joelho na direção do peito e troque as pernas em ritmo constante, até completar o tempo.', erro: 'Subir o quadril ou quicar com os pés no chão.', ap: 'mountain climber'}],
    ['Roda abdominal', 'outro', 'Ab Roller|Ab Wheel', 'Ajoelhado, com as mãos na roda embaixo dos ombros.', {d: 'roda', m: 'abdomen costas', exec: 'Role para a frente até onde a lombar continuar reta e volte puxando com o abdômen.', erro: 'Deixar a lombar afundar. Vá só até onde controla.', ap: 'ab wheel rodinha'}],
    ['Rolagem com barra', 'barra', 'Barbell Ab Rollout|Barbell Rollout from Bench', 'Ajoelhado, mãos na barra com anilhas redondas.', {d: 'roda', m: 'abdomen costas', exec: 'Role a barra para a frente até onde a lombar continuar reta e volte puxando com o abdômen.', erro: 'Deixar a lombar afundar. Vá só até onde controla.', ap: 'rollout'}],
    ['Inseto morto', 'peso_corporal', 'Dead Bug', 'De costas, braços para cima e joelhos a 90 graus.', {d: 'inseto', pr: 'Lombar colada no chão.', exec: 'Estique um braço para trás e a perna oposta ao mesmo tempo, volte e troque o lado.', erro: 'Deixar a lombar sair do chão quando a perna estica.', ap: 'dead bug'}],
    ['Perdigueiro', 'peso_corporal', 'Bird Dog|Superman Kneeling', 'Em quatro apoios, mãos embaixo dos ombros.', {d: 'perdigueiro', m: 'abdomen gluteos costas', exec: 'Estique um braço para a frente e a perna oposta para trás, segure dois segundos e troque.', erro: 'Girar o quadril ou arquear a lombar.', ap: 'bird dog'}],
    ['Giro russo', 'peso_corporal', 'Russian Twist|Russian Twist Bodyweight', 'Sentado, tronco inclinado para trás e joelhos dobrados.', {d: 'giro', exec: 'Gire o tronco para um lado e para o outro, levando os ombros junto.', erro: 'Mexer só os braços ou arredondar as costas.', ap: 'russian twist obliquo'}],
    ['Giro russo com anilha', 'anilha', 'Russian Twist Weighted|Plate Twist', 'Sentado, tronco inclinado para trás, anilha junto ao peito.', {d: 'giro', exec: 'Gire o tronco para um lado e para o outro, levando os ombros junto.', erro: 'Mexer só os braços ou arredondar as costas.', ap: 'russian twist obliquo'}],
    ['Giro russo com halter', 'halter', 'Dumbbell Russian Twist', 'Sentado, tronco inclinado para trás, halter junto ao peito.', {d: 'giro', um: 1, exec: 'Gire o tronco para um lado e para o outro, levando os ombros junto.', erro: 'Mexer só os braços ou arredondar as costas.', ap: 'russian twist obliquo'}],
    ['Flexão lateral com halter', 'halter', 'Dumbbell Side Bend|Side Bend Dumbbell', 'Em pé, um halter numa mão só.', {d: 'flexao-lateral', um: 1, exec: 'Incline o tronco para o lado do halter e suba de volta sem passar do meio. Faça os dois lados.', erro: 'Usar um halter em cada mão, porque um anula o outro.', ap: 'obliquo'}],
    ['Flexão lateral na polia', 'polia', 'Cable Side Bend|Low Pulley Side Bend', 'De lado para a polia baixa, pega na mão mais próxima dela.', {d: 'flexao-lateral', um: 1, exec: 'Incline o tronco para o lado da polia e suba de volta sem passar do meio.', erro: 'Inclinar para a frente em vez de para o lado.', ap: 'obliquo'}],
    ['Pallof na polia', 'polia', 'Pallof Press|Cable Core Press', 'De lado para a polia na altura do peito, mãos juntas no esterno.', {d: 'pallof', exec: 'Estique os braços à frente sem deixar o cabo girar o tronco, segure dois segundos e volte.', erro: 'Deixar o quadril ou os ombros girarem.', ap: 'antirrotacao'}],
    ['Pallof com elástico', 'elastico', 'Band Pallof Press|Pallof Press With Rotation', 'De lado para o ponto de apoio, elástico na altura do peito.', {d: 'pallof', exec: 'Estique os braços à frente sem deixar o elástico girar o tronco, segure dois segundos e volte.', erro: 'Deixar o quadril ou os ombros girarem.', ap: 'antirrotacao'}],
    ['Lenhador na polia alta', 'polia', 'Standing Cable Wood Chop|High Cable Woodchopper', 'De lado para a polia alta, mãos juntas na pega.', {d: 'lenhador', exec: 'Puxe na diagonal até a altura do joelho oposto, girando tronco e quadril juntos, e volte devagar.', erro: 'Puxar só com os braços, sem girar o tronco.', ap: 'wood chop obliquo'}],
    ['Lenhador na polia baixa', 'polia', 'Standing Cable Lift|Cable Woodchopper Low to High', 'De lado para a polia baixa, mãos juntas na pega.', {d: 'lenhador-baixo', exec: 'Puxe na diagonal até acima do ombro oposto, girando tronco e quadril juntos, e volte devagar.', erro: 'Puxar só com os braços, sem girar o tronco.', ap: 'wood chop obliquo'}],
    ['Rotação de tronco na máquina', 'maquina', 'Torso Rotation|Torso Rotation Machine', 'Sentado, com os joelhos presos e o peito no apoio.', {d: 'rotacao-tronco', exec: 'Gire o tronco até onde for confortável, segure um instante e volte devagar.', erro: 'Usar carga alta e girar com impulso.', ap: 'obliquo'}],
    ['Giro com barra no canto', 'barra', 'Landmine 180\'s|Landmine 180', 'Uma ponta da barra presa no canto e a outra nas mãos, braços esticados.', {d: 'giro-pe', m: 'abdomen ombros', exec: 'Leve a barra de um quadril ao outro em arco, com o tronco firme.', erro: 'Girar a lombar em vez de controlar a barra.', ap: 'landmine obliquo'}],
    ['Caminhada do urso', 'peso_corporal', 'Bear Crawl|Bear Crawl Sled Drags', 'Em quatro apoios, com os joelhos a um palmo do chão.', {c: 1, d: 'urso', reg: 'tempo', m: 'abdomen ombros quadriceps', exec: 'Ande para a frente com mão e pé opostos ao mesmo tempo, sem subir o quadril, até completar o tempo.', erro: 'Balançar o quadril de um lado para o outro.', ap: 'bear crawl'}]]);

  // ===== CORPO TODO E CARREGAMENTO =====
  familia('potencia', {c: 1, m: 'quadriceps gluteos ombros posterior', d: 'agachar-empurrar',
    pr: 'Pés na largura dos ombros e coluna reta.',
    exec: 'Desça num agachamento e, ao subir, use o embalo das pernas para empurrar a carga acima da cabeça.',
    erro: 'Empurrar antes de terminar de subir ou arquear a lombar no alto.'}, [
    ['Agachamento com desenvolvimento, halteres', 'halter', 'Dumbbell Thruster|Thruster Dumbbell', 'Um halter em cada ombro.', {ap: 'thruster'}],
    ['Agachamento com desenvolvimento, barra', 'barra', 'Barbell Thruster|Thruster Barbell', 'Barra na frente dos ombros, cotovelos altos.', {ap: 'thruster'}],
    ['Agachamento com desenvolvimento, kettlebells', 'kettlebell', 'Kettlebell Thruster|Double Kettlebell Thruster', 'Um kettlebell em cada ombro.', {ap: 'thruster'}],
    ['Metida ao peito com barra', 'barra', 'Power Clean|Clean Barbell', 'Barra no chão em cima do meio do pé, braços esticados.', {d: 'levantar-ombro', m: 'gluteos posterior quadriceps costas', exec: 'Suba a barra rente ao corpo, estenda o quadril com força e receba-a na frente dos ombros com os joelhos dobrados.', erro: 'Puxar com os braços cedo demais. Aprenda com a barra vazia.', ap: 'power clean'}],
    ['Metida ao peito com kettlebell', 'kettlebell', 'One-Arm Kettlebell Clean|Kettlebell Clean', 'Kettlebell entre os pés.', {d: 'levantar-ombro', um: 1, m: 'gluteos posterior ombros', exec: 'Suba o kettlebell rente ao corpo com a força do quadril e receba-o no ombro, sem bater no antebraço.', erro: 'Fazer um arco longe do corpo, que joga o peso no antebraço.', ap: 'clean'}],
    ['Metida ao peito com desenvolvimento, barra', 'barra', 'Clean and Press|Clean and Jerk', 'Barra no chão em cima do meio do pé, braços esticados.', {d: 'levantar-ombro', m: 'gluteos ombros quadriceps posterior', exec: 'Leve a barra do chão aos ombros usando o quadril e, de pé, empurre-a acima da cabeça.', erro: 'Arquear a lombar no alto. Aprenda com a barra vazia.', ap: 'clean and press'}],
    ['Arranque com halter', 'halter', 'Dumbbell Snatch|Snatch Dumbbell', 'Um halter no chão, entre os pés.', {d: 'arranque', um: 1, m: 'gluteos ombros posterior quadriceps', exec: 'Suba o halter rente ao corpo com a força do quadril até o braço ficar esticado acima da cabeça.', erro: 'Puxar só com o braço ou arredondar a lombar.', ap: 'snatch'}],
    ['Arranque com kettlebell', 'kettlebell', 'One-Arm Kettlebell Snatch|Kettlebell Snatch', 'Kettlebell um passo à frente.', {d: 'arranque', um: 1, m: 'gluteos ombros posterior', exec: 'Balance o kettlebell entre as pernas e suba-o rente ao corpo até o braço esticar acima da cabeça.', erro: 'Deixar o kettlebell bater no antebraço no alto.', ap: 'snatch'}],
    ['Arranque com barra', 'barra', 'Power Snatch|Snatch Barbell', 'Barra no chão, pegada bem aberta.', {d: 'arranque', m: 'gluteos ombros posterior costas', exec: 'Suba a barra rente ao corpo, estenda o quadril com força e receba-a com os braços esticados acima da cabeça.', erro: 'Usar carga antes de dominar a técnica. Aprenda com um cabo de vassoura.', ap: 'snatch'}],
    ['Levantamento turco', 'kettlebell', 'Kettlebell Turkish Get-Up|Turkish Get Up', 'De costas, um kettlebell com o braço esticado para cima.', {d: 'levantar-turco', um: 1, m: 'ombros abdomen gluteos', pr: 'Olhos no peso.', exec: 'Levante até ficar em pé, passando por sentado e ajoelhado, com o braço sempre esticado. Volte pelo mesmo caminho.', erro: 'Pressa. Faça cada etapa devagar e comece sem peso.', ap: 'turkish get up'}],
    ['Burpee', 'peso_corporal', 'Burpee|Burpees', 'Espaço livre à frente e acima.', {d: 'burpee', m: 'quadriceps peito abdomen', pr: 'Pés na largura do quadril.', exec: 'Agache, apoie as mãos, jogue os pés para trás, volte e salte com os braços para cima.', erro: 'Deixar o quadril cair na hora de ir para trás.'}],
    ['Sprawl', 'peso_corporal', 'Sprawl', 'Base de luta, com espaço livre atrás.', {d: 'burpee', m: 'quadriceps abdomen peito', pr: 'Joelhos soltos.', exec: 'Jogue as pernas para trás e leve o quadril perto do chão, com as mãos apoiadas. Volte rápido para a base.', erro: 'Cair de barriga ou dobrar só a lombar. Mantenha o abdômen firme.', ap: 'luta defesa de queda'}],
    ['Salto em distância', 'peso_corporal', 'Broad Jump|Standing Long Jump', 'Pés na largura do quadril e piso que não escorrega.', {d: 'salto-longe', m: 'quadriceps gluteos posterior', pr: 'Espaço livre à frente.', exec: 'Dobre quadril e joelhos, jogue os braços e salte para a frente. Caia com os dois pés, dobrando os joelhos, e pare antes de repetir.', erro: 'Cair com as pernas esticadas ou emendar os saltos sem equilíbrio.', ap: 'pliometria'}],
    ['Salto de lado em uma perna', 'peso_corporal', 'Skater Jump|Lateral Bound', 'Em pé numa perna só, joelho levemente dobrado.', {d: 'salto-lado', m: 'gluteos quadriceps panturrilhas', pr: 'Espaço livre dos dois lados.', exec: 'Salte para o lado e caia na outra perna, dobrando o joelho. Segure um instante e volte. Conte cada lado.', erro: 'Deixar o joelho cair para dentro na chegada.', ap: 'pliometria patinador'}],
    ['Saltitos no lugar', 'peso_corporal', 'Pogo Jumps|Pogo Hops', 'Em pé, joelhos quase esticados.', {d: 'saltitos', m: 'panturrilhas quadriceps', pr: 'Tênis firme e piso plano.', exec: 'Dê saltos baixos e rápidos na ponta dos pés, tocando o chão o menor tempo possível.', erro: 'Dobrar muito os joelhos ou deixar o calcanhar bater no chão.', ap: 'pliometria tornozelo'}],
    ['Salto no caixote', 'outro', 'Front Box Jump|Box Jump', 'Caixote firme à frente, na altura do joelho para começar.', {reg: 'corpo_reps', d: 'salto', m: 'quadriceps gluteos panturrilhas', pr: 'Um passo de distância.', exec: 'Dobre os joelhos, salte e caia com os dois pés inteiros em cima. Desça um pé de cada vez.', erro: 'Descer saltando ou escolher um caixote alto demais.', ap: 'box jump'}],
    ['Polichinelo', 'peso_corporal', 'Star Jump|Jumping Jack', 'Em pé, braços ao lado do corpo.', {d: 'polichinelo', reg: 'tempo', m: 'panturrilhas ombros quadriceps', pr: 'Joelhos soltos.', exec: 'Salte abrindo pernas e braços ao mesmo tempo e volte, em ritmo constante, até completar o tempo.', erro: 'Cair com as pernas esticadas ou com o pé inteiro batendo no chão.', ap: 'jumping jack'}],
    ['Arremesso de bola no chão', 'outro', 'Overhead Slam|Ball Slams', 'Bola própria para arremesso, segurada acima da cabeça.', {d: 'arremesso-bola', m: 'abdomen costas ombros', pr: 'Joelhos soltos.', exec: 'Jogue a bola no chão com força, dobrando quadril e joelhos, pegue-a agachando e repita.', erro: 'Arredondar a lombar para pegar a bola.', ap: 'slam'}],
    ['Arremesso de bola na parede', 'outro', 'Wall Ball|Medicine Ball Wall Throw', 'De frente para a parede, bola na altura do peito.', {m: 'quadriceps gluteos ombros', pr: 'Um passo de distância.', exec: 'Agache e, ao subir, jogue a bola para o alto na parede. Receba e desça de novo.', erro: 'Receber a bola com os joelhos travados.', ap: 'wall ball'}],
    ['Arremesso de bola com giro', 'outro', 'Rotational Medicine Ball Throw|Medicine Ball Side Throw', 'De lado para a parede, a um passo largo dela, bola na altura da cintura.', {d: 'lenhador-baixo', m: 'abdomen gluteos ombros', pr: 'Joelhos soltos.', exec: 'Gire o quadril e depois o tronco e jogue a bola com força na parede. Pegue, volte e repita. Faça os dois lados.', erro: 'Girar só com os braços ou com a lombar, sem o quadril.', ap: 'explosao golpe'}],
    ['Ondas com corda naval', 'outro', 'Battling Ropes|Battle Ropes', 'Uma ponta da corda em cada mão, joelhos dobrados.', {d: 'ondas', reg: 'tempo', m: 'ombros abdomen costas', pr: 'Tronco firme.', exec: 'Suba e desça os braços alternados, fazendo ondas até o ponto de apoio, até completar o tempo.', erro: 'Ficar em pé com as pernas travadas.', ap: 'battle rope corda'}],
    ['Virar pneu', 'outro', 'Tire Flip', 'Pneu grande deitado, peito encostado nele e mãos por baixo.', {reg: 'carga_reps', d: 'terra', m: 'gluteos quadriceps posterior costas', pr: 'Braços esticados.', exec: 'Empurre para a frente e para cima com as pernas, apoie o joelho no pneu e termine empurrando com as mãos.', erro: 'Levantar com os bíceps ou com a lombar curva.', ap: 'tire flip'}]]);
  familia('cardio', {c: 1, m: 'quadriceps posterior panturrilhas', d: 'corrida', reg: 'distancia_tempo',
    pr: 'Comece leve por uns cinco minutos.',
    exec: 'Mantenha um ritmo em que ainda dê para falar frases curtas, ou alterne trechos fortes e leves.',
    erro: 'Começar forte demais e não conseguir terminar.'}, [
    ['Corrida na esteira', 'outro', 'Running, Treadmill|Treadmill', 'Prenda o cordão de segurança e comece andando.', {ap: 'cardio'}],
    ['Caminhada na esteira', 'outro', 'Walking, Treadmill|Walking', 'Prenda o cordão de segurança. A inclinação aumenta o esforço sem correr.', {ap: 'cardio', d: 'andar', erro: 'Segurar na barra o tempo todo.'}],
    ['Corrida ao ar livre', 'peso_corporal', 'Trail Running/Walking|Running', 'Tênis firme e trajeto conhecido.', {ap: 'cardio'}],
    ['Bicicleta ergométrica', 'outro', 'Bicycling, Stationary|Cycling|Spinning', 'Banco na altura do quadril, joelho quase esticado embaixo.', {ap: 'cardio bike', d: 'pedalar', erro: 'Banco baixo demais, o que força os joelhos.'}],
    ['Elíptico', 'outro', 'Elliptical Trainer', 'Pés inteiros nos pedais e mãos nas hastes.', {ap: 'cardio transport', d: 'andar', erro: 'Apoiar o peso do corpo nas mãos.'}],
    ['Remo na máquina', 'outro', 'Rowing, Stationary|Rowing Machine', 'Pés presos e coluna reta.', {ap: 'cardio ergometro', d: 'remada-baixa', m: 'costas quadriceps posterior', exec: 'Empurre com as pernas, incline o tronco e termine puxando com os braços. Volte na ordem contrária.', erro: 'Puxar com os braços antes de empurrar com as pernas.'}],
    ['Escada na máquina', 'outro', 'Stairmaster|Stair Machine', 'Pé inteiro no degrau e tronco reto.', {ap: 'cardio', d: 'subida-banco', m: 'gluteos quadriceps panturrilhas', reg: 'tempo', erro: 'Apoiar o peso do corpo nas mãos.'}],
    ['Caminhada ao ar livre', 'peso_corporal', 'Outdoor Walk|Easy Walk', 'Tênis confortável e trajeto plano para começar.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'cardio andar', d: 'andar', exec: 'Ande num ritmo que acelera a respiração, mas em que ainda dá para conversar, até completar o tempo.', erro: 'Começar com um tempo longo demais. Some 5 minutos por semana.'}],
    ['Cardio leve', 'peso_corporal', 'Easy Cardio|Steady State Cardio', 'Caminhada, bicicleta, elíptico, remo ou corrida: use o que tiver.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'bicicleta esteira eliptico zona 2', d: 'andar', exec: 'Mantenha um ritmo em que dá para conversar em frases inteiras, até completar o tempo.', erro: 'Ir forte demais. Se só dá para falar palavras soltas, diminua.'}],
    ['Tiros no cardio', 'peso_corporal', 'Cardio Intervals|HIIT', 'Bicicleta, remo, elíptico, corda ou corrida: use o que tiver.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'hiit intervalado bicicleta remo', d: 'corrida', exec: 'Faça cada tiro forte, no ritmo que dá para repetir igual até o último. No descanso, continue bem leve, sem parar.', erro: 'Dar tudo no primeiro tiro e cair nos outros.'}],
    ['Corrida com pausas andando', 'peso_corporal', 'Run Walk|Walk Run Intervals', 'Tênis de corrida e trajeto plano.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'comecar a correr trote caminhada', exec: 'Trote devagar durante a série e ande no descanso, sem parar. O trote é lento: tem que dar para falar.', erro: 'Correr rápido demais nos primeiros trechos.'}],
    ['Corrida leve', 'peso_corporal', 'Easy Run|Long Run', 'Tênis de corrida e trajeto conhecido.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'rodagem longao', exec: 'Corra num ritmo em que dá para conversar em frases inteiras, até completar o tempo.', erro: 'Correr todo treino no mesmo ritmo médio. O dia leve é leve.'}],
    ['Corrida em ritmo firme', 'peso_corporal', 'Tempo Run|Threshold Run', 'Já aquecido, com 10 minutos de corrida leve.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'tempo run limiar', exec: 'Corra num ritmo forte, mas controlado, em que só saem frases curtas, até completar o tempo.', erro: 'Transformar em prova. No fim ainda deve sobrar um pouco.'}],
    ['Tiros de corrida', 'peso_corporal', 'Running Intervals|Interval Run', 'Já aquecido, com 10 minutos de corrida leve.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'intervalado velocidade pista', exec: 'Corra forte durante a série, no ritmo que dá para repetir igual até a última. No descanso, ande ou trote.', erro: 'Dar tudo no primeiro tiro e cair nos outros.'}],
    ['Tiros na subida', 'peso_corporal', 'Hill Sprints|Hill Repeats', 'Subida moderada e curta, já aquecido.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', ap: 'ladeira morro', exec: 'Suba forte, com passos curtos e tronco levemente à frente. Volte andando no descanso.', erro: 'Descer correndo para ganhar tempo. A volta é para recuperar.'}],
    ['Boxe sombra', 'peso_corporal', 'Shadow Boxing', 'Base de luta, mãos na altura do rosto.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', m: 'ombros* abdomen panturrilhas', ap: 'luta muay thai sparring', d: 'soco', pr: 'Espaço livre em volta.', exec: 'Solte golpes no ar e ande na base o tempo todo, alternando trechos soltos e rápidos, até acabar o round.', erro: 'Esticar o cotovelo com tranco ou baixar a guarda entre os golpes.'}],
    ['Saco de pancada', 'outro', 'Heavy Bag|Punching Bag', 'Mãos com bandagem e luva.', {m: 'quadriceps* panturrilhas', alvo: 'folego', reg: 'tempo', m: 'ombros* abdomen triceps', ap: 'luta boxe muay thai', d: 'soco', pr: 'Distância de um braço esticado.', exec: 'Trabalhe em combinações curtas e saia da frente do saco entre elas, até acabar o round.', erro: 'Bater com o punho dobrado ou empurrar o saco em vez de golpear.'}],
    ['Rounds de luta', 'peso_corporal', 'Sparring|Rolling Sparring', 'Com parceiro, no tatame ou no ringue, já aquecido.', {m: 'quadriceps* panturrilhas ombros abdomen costas', alvo: 'folego', reg: 'tempo', ap: 'sparring rola randori jiu-jitsu judo wrestling mma boxe muay thai', d: 'soco', pr: 'Proteção que a sua luta pede.', exec: 'Lute ou treine posições no ritmo combinado com o parceiro, até acabar o round. No descanso, ande e solte os braços.', erro: 'Ir no máximo desde o primeiro round ou continuar com dor.'}]]);

  // ===== EQUILÍBRIO =====
  familia('equilibrio', {m: 'panturrilhas* gluteos', alvo: 'equilibrio', reg: 'tempo', d: 'equilibrio',
    pr: 'Fique ao lado de uma parede ou cadeira firme, para se apoiar se precisar.',
    exec: 'Mantenha a posição com o corpo alto e o olhar num ponto fixo, até completar o tempo. Faça os dois lados.',
    erro: 'Treinar longe de um apoio ou prender a respiração.'}, [
    ['Equilíbrio em um pé só', 'peso_corporal', 'Single Leg Stand|Single Leg Balance', 'Tire um pé do chão, com o joelho de apoio solto.', {ap: 'idoso queda'}],
    ['Andar com um pé na frente do outro', 'peso_corporal', 'Tandem Walk|Heel to Toe Walk', 'Imagine uma linha reta no chão.', {d: 'andar', ap: 'idoso queda linha', exec: 'Ande devagar encostando o calcanhar na ponta do outro pé a cada passo, até completar o tempo.', erro: 'Olhar para os pés o tempo todo ou andar longe da parede.'}]]);

  g.CATALOGO = FAMILIAS;
})(typeof window !== 'undefined' ? window : globalThis);
