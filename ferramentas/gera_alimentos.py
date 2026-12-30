#!/usr/bin/env python3
"""Gera site/js/alimentos.js a partir da TACO (ferramentas/taco/taco4.csv).

Uso:  python3 ferramentas/gera_alimentos.py

Valores por 100 g vêm da Tabela Brasileira de Composição de Alimentos (TACO, 4ª edição, NEPA/UNICAMP, 2011).
O que a TACO não traz (leite fluido, tilápia, whey, goma de tapioca, pizza, pão de forma branco) ou só traz cru
(macarrão, grão-de-bico) entra com valor aproximado e fica marcado com ap=1: o app mostra "valor aproximado".
Medidas caseiras: Philippi et al. (Rev. Nutr., 2003, anexos 1 a 8), Guia Alimentar para a População Brasileira
(Ministério da Saúde, 2006) e rótulos. São médias: uma colher cheia de uma pessoa não é a de outra.
"""
import csv, json, os, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TACO = {}
with open(os.path.join(RAIZ, 'ferramentas', 'taco', 'taco4.csv'), encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter=';'):
        TACO[int(r['id'])] = r

def n(v):
    try: return round(float(v), 1)
    except ValueError: return 0.0

def taco(i):
    r = TACO[i]
    if r['kcal'] == '': sys.exit('TACO %d (%s) não tem valor de energia' % (i, r['descricao']))
    return [n(r['kcal']), n(r['proteina_g']), n(r['carboidrato_g']), n(r['lipideo_g']), n(r['fibra_g'])]

def media(*ids):
    vs = [taco(i) for i in ids]
    return [round(sum(v[k] for v in vs) / len(vs), 1) for k in range(5)]

def cozido(i, fator):
    return [round(v / fator, 1) for v in taco(i)]

# ---------- medidas caseiras: (id, singular, plural, gramas) ----------
def M(mid, sing, plur, g): return [mid, sing, plur, g]
CS = lambda g: M('colher_sopa', 'colher de sopa', 'colheres de sopa', g)
CC = lambda g: M('colher_cha', 'colher de chá', 'colheres de chá', g)
CSV = lambda g: M('colher_servir', 'colher de servir', 'colheres de servir', g)
UN = lambda g, s='unidade', p='unidades': M('unidade', s, p, g)
UM = lambda g: M('unidade', 'unidade média', 'unidades médias', g)
FA = lambda g, s='fatia', p='fatias': M('fatia', s, p, g)
FM = lambda g: M('fatia', 'fatia média', 'fatias médias', g)
FILE = lambda g: M('file', 'filé médio', 'filés médios', g)
BIFE = lambda g: M('bife', 'bife médio', 'bifes médios', g)
PORC = lambda g=100: M('porcao', 'porção (palma da mão)', 'porções (palma da mão)', g)
CONCHA = lambda g: M('concha', 'concha', 'conchas', g)
COPO = lambda g: M('copo', 'copo (200 ml)', 'copos (200 ml)', g)
POTE = lambda g: M('pote', 'pote (170 g)', 'potes (170 g)', g)
LATA = lambda g, s='lata', p='latas': M('lata', s, p, g)
PEG = lambda g: M('pegador', 'pegador', 'pegadores', g)

# grupos da busca
CER, FEI, CAR, LEI, GOR, FRU, LEG, DOC, BEB, PRA = 'cereais', 'feijoes', 'carnes', 'leite', 'gorduras', 'frutas', 'legumes', 'doces', 'bebidas', 'pratos'

A = []   # lista final
def add(id_, nome, fonte, grupo, medidas, q, passo=1, tags=(), alt='', lim=None, livre=False, ap=False, nota=None):
    """fonte: id da TACO (int) ou lista [kcal, prot, carbo, gord, fibra] por 100 g.
    q: quantidade usual na primeira medida; passo: de quanto em quanto o botão +/− anda;
    lim: [mín, máx] que o cardápio automático pode usar; livre: vegetal de caloria desprezível."""
    v = taco(fonte) if isinstance(fonte, int) else [round(float(x), 1) for x in fonte]
    a = {'id': id_, 'n': nome, 'k': v[0], 'p': v[1], 'c': v[2], 'g': v[3], 'f': v[4], 'gr': grupo, 'm': medidas, 'q': q, 's': passo}
    if isinstance(fonte, int): a['t'] = fonte
    if ap or not isinstance(fonte, int): a['ap'] = 1
    if tags: a['x'] = list(tags)
    if alt: a['alt'] = alt
    if lim: a['lim'] = lim
    if livre: a['livre'] = 1
    if nota: a['nota'] = nota
    A.append(a)

# ---------- arroz, pães, massas e raízes ----------
add('arroz_branco', 'Arroz branco cozido', 3, CER, [CS(31), M('escumadeira', 'escumadeira', 'escumadeiras', 85)], 5, lim=[2, 14])
add('arroz_integral', 'Arroz integral cozido', 1, CER, [CS(35), M('escumadeira', 'escumadeira', 'escumadeiras', 95)], 5, lim=[2, 14])
add('macarrao', 'Macarrão cozido', cozido(40, 2.4), CER, [PEG(110), CS(26)], 1, 0.5, tags=['gluten'], alt='massa espaguete penne parafuso', lim=[0.5, 4],
    nota='TACO só traz o macarrão cru; valor do cru dividido por 2,4 (ganho de peso no cozimento).')
add('batata_cozida', 'Batata cozida', 91, CER, [UM(135), CS(30)], 1, 0.5, alt='batata inglesa', lim=[0.5, 4])
add('batata_doce', 'Batata-doce cozida', 88, CER, [FM(70)], 2, lim=[1, 6], alt='batata doce')
add('mandioca', 'Mandioca cozida', 129, CER, [M('pedaco', 'pedaço médio', 'pedaços médios', 100), CS(32)], 1, 0.5, alt='aipim macaxeira', lim=[0.5, 3.5])
add('cuscuz', 'Cuscuz de milho', 533, CER, [FM(130), CS(25)], 1, 0.5, alt='cuscuz nordestino flocão', lim=[0.5, 3])
add('polenta', 'Polenta', 62, CER, [CS(40)], 3, alt='angu')
add('pao_frances', 'Pão francês', 53, CER, [UN(50)], 1, 0.5, tags=['gluten'], alt='pão de sal cacetinho pãozinho', lim=[0.5, 3])
add('pao_integral', 'Pão de forma integral', 52, CER, [FA(25)], 2, tags=['gluten'], lim=[1, 5])
add('pao_forma', 'Pão de forma tradicional', [252, 8.6, 48, 2.6, 2.4], CER, [FA(25)], 2, tags=['gluten'], alt='pão branco', nota='Média de rótulos.')
add('tapioca', 'Tapioca (goma hidratada)', [240, 0, 60, 0, 0], CER, [CS(15), UM(60)], 4, alt='beiju', lim=[2, 8], nota='Média de rótulos de goma pronta.')
add('aveia', 'Aveia em flocos', 7, CER, [CS(15)], 2, tags=['gluten'], lim=[1, 6])
add('cream_cracker', 'Biscoito cream cracker', 13, CER, [UN(6)], 5, tags=['gluten'], alt='bolacha água e sal')
add('torrada', 'Torrada', 63, CER, [UN(10)], 3, tags=['gluten'])
add('pao_queijo', 'Pão de queijo', 140, CER, [UM(40), M('unidade_p', 'unidade pequena', 'unidades pequenas', 20)], 2, tags=['leite'])
add('cereal_matinal', 'Cereal matinal de milho', 25, CER, [M('xicara', 'xícara', 'xícaras', 40)], 1, 0.5, alt='sucrilhos corn flakes')
add('farinha_mandioca', 'Farinha de mandioca', 122, CER, [CS(16)], 2)
add('milho_verde', 'Milho-verde em conserva', 45, CER, [CS(24)], 3, alt='milho verde')
add('nhoque', 'Nhoque de batata', 136, CER, [CS(30)], 6, tags=['gluten'])
add('pipoca', 'Pipoca', 61, CER, [M('xicara', 'xícara', 'xícaras', 10)], 3)

# ---------- feijões ----------
add('feijao_carioca', 'Feijão carioca cozido', 561, FEI, [CONCHA(86), CS(26)], 1, 0.5, alt='feijão marrom', lim=[0.5, 3])
add('feijao_preto', 'Feijão-preto cozido', 567, FEI, [CONCHA(86), CS(26)], 1, 0.5, alt='feijão preto', lim=[0.5, 3])
add('lentilha', 'Lentilha cozida', 577, FEI, [CS(24), CONCHA(80)], 4, lim=[2, 10])
add('grao_bico', 'Grão-de-bico cozido', cozido(575, 2.2), FEI, [CS(22)], 4, alt='grão de bico', lim=[2, 10],
    nota='TACO só traz o grão cru; valor do cru dividido por 2,2 (ganho de peso no cozimento).')
add('ervilha', 'Ervilha em conserva', 560, FEI, [CS(27)], 3)
add('tofu', 'Tofu', 584, FEI, [FM(50)], 2, alt='queijo de soja', lim=[1, 6])
add('soja_texturizada', 'Proteína de soja refogada', [109, 17.2, 11.3, 0.4, 5.8], FEI, [CS(25)], 5, alt='pts soja texturizada carne de soja', lim=[2, 14],
    nota='A TACO não traz a proteína de soja; valor de tabela internacional (USDA) para a farinha de soja desengordurada, dividido por 3 (ganho de peso na água). Sem o óleo do refogado.')
add('proteina_vegetal', 'Proteína vegetal em pó', [380, 75, 9, 5, 4], FEI, [M('dose', 'dose (30 g)', 'doses (30 g)', 30)], 1, 0.5, tags=['whey'], alt='proteína de ervilha soja isolada arroz suplemento vegano', lim=[0.5, 2], nota='Média aproximada de rótulos.')

# ---------- carnes, peixes e ovos ----------
add('frango_peito', 'Peito de frango grelhado', 410, CAR, [FILE(100), M('file_p', 'filé pequeno', 'filés pequenos', 70)], 1, 0.5, tags=['frango'], alt='filé de frango', lim=[0.5, 3])
add('frango_desfiado', 'Frango desfiado', 408, CAR, [CS(20)], 4, tags=['frango'], alt='frango cozido', lim=[2, 12])
add('frango_sobrecoxa', 'Sobrecoxa de frango assada', 413, CAR, [UM(65)], 2, tags=['frango'], lim=[1, 5])
add('frango_coxa', 'Coxa de frango assada', 396, CAR, [UM(40)], 2, tags=['frango'])
add('frango_milanesa', 'Filé de frango à milanesa', 401, CAR, [FILE(100)], 1, 0.5, tags=['frango', 'gluten'], alt='frango empanado')
add('patinho', 'Bife de patinho grelhado', 377, CAR, [BIFE(100), M('bife_p', 'bife pequeno', 'bifes pequenos', 65)], 1, 0.5, tags=['vermelha'], alt='bife carne bovina grelhada', lim=[0.5, 3])
add('carne_moida', 'Carne moída refogada', 326, CAR, [CS(20)], 5, tags=['vermelha'], alt='acém moído', lim=[2, 12])
add('carne_panela', 'Carne de panela', 351, CAR, [PORC()], 1, 0.5, tags=['vermelha'], alt='coxão mole cozido carne cozida', lim=[0.5, 3])
add('contra_file', 'Contrafilé grelhado', 344, CAR, [BIFE(100)], 1, 0.5, tags=['vermelha'], alt='contra-filé contra filé bife')
add('picanha', 'Picanha grelhada', 381, CAR, [PORC()], 1, 0.5, tags=['vermelha'], alt='churrasco')
add('costela', 'Costela bovina assada', 347, CAR, [PORC()], 1, 0.5, tags=['vermelha'], alt='churrasco')
add('figado', 'Fígado bovino grelhado', 356, CAR, [BIFE(100)], 1, 0.5, tags=['vermelha'])
add('hamburguer', 'Hambúrguer bovino grelhado', 417, CAR, [UN(50)], 1, tags=['vermelha'], alt='hamburger')
add('lombo', 'Lombo de porco assado', 432, CAR, [PORC()], 1, 0.5, tags=['porco'], lim=[0.5, 3])
add('bisteca', 'Bisteca de porco grelhada', 429, CAR, [UM(100)], 1, 0.5, tags=['porco'])
add('linguica_porco', 'Linguiça de porco grelhada', 423, CAR, [M('gomo', 'gomo', 'gomos', 60)], 1, 0.5, tags=['porco'], alt='lingüiça calabresa')
add('linguica_frango', 'Linguiça de frango grelhada', 420, CAR, [M('gomo', 'gomo', 'gomos', 60)], 1, 0.5, tags=['frango'], alt='lingüiça')
add('presunto', 'Presunto', 439, CAR, [FA(20)], 2, tags=['porco'])
add('mortadela', 'Mortadela', 424, CAR, [FA(15)], 2, tags=['porco'])
add('tilapia', 'Filé de tilápia grelhado', [128, 26.2, 0, 2.7, 0], CAR, [FILE(100)], 1, 0.5, tags=['peixe'], alt='peixe', lim=[0.5, 3], nota='A TACO não traz tilápia; valor de tabela internacional (USDA) para o filé cozido.')
add('merluza', 'Filé de merluza assado', 301, CAR, [FILE(100)], 1, 0.5, tags=['peixe'], alt='peixe', lim=[0.5, 3])
add('pescada_frita', 'Filé de pescada frito', 308, CAR, [FILE(100)], 1, 0.5, tags=['peixe'], alt='peixe frito')
add('salmao', 'Salmão grelhado', 317, CAR, [FILE(100)], 1, 0.5, tags=['peixe'], alt='peixe', lim=[0.5, 2.5])
add('sardinha_lata', 'Sardinha em conserva', 319, CAR, [LATA(84, 'lata (drenada)', 'latas (drenadas)'), UN(28)], 1, 0.5, tags=['peixe'], alt='sardinha em lata', lim=[0.5, 2])
add('atum_lata', 'Atum em conserva', 277, CAR, [LATA(120, 'lata (drenada)', 'latas (drenadas)'), CS(16)], 0.5, 0.5, tags=['peixe'], alt='atum em lata', lim=[0.5, 1.5])
add('ovo_cozido', 'Ovo cozido', 488, CAR, [UN(50)], 2, tags=['ovo'], lim=[1, 4])
add('ovo_frito', 'Ovo frito ou mexido', 490, CAR, [UN(50)], 2, tags=['ovo'], alt='ovos mexidos', lim=[1, 4])
add('clara', 'Clara de ovo cozida', 486, CAR, [UN(33)], 3, tags=['ovo'], lim=[2, 8])
add('omelete', 'Omelete de queijo', 484, CAR, [UN(110, 'unidade (2 ovos)', 'unidades (2 ovos)')], 1, 0.5, tags=['ovo', 'leite'])

# ---------- leite e queijos ----------
add('leite_integral', 'Leite integral', [59, 3.1, 4.7, 3.1, 0], LEI, [COPO(206)], 1, 0.5, tags=['leite'], lim=[0.5, 2.5], nota='A TACO não traz o leite fluido; média de rótulos.')
add('leite_desnatado', 'Leite desnatado', [34, 3.1, 4.9, 0.2, 0], LEI, [COPO(206)], 1, 0.5, tags=['leite'], lim=[0.5, 2.5], nota='A TACO não traz o leite fluido; média de rótulos.')
add('leite_soja', 'Leite de soja sem açúcar', 582, LEI, [COPO(206)], 1, 0.5, alt='bebida de soja extrato', lim=[0.5, 2.5])
add('iogurte_natural', 'Iogurte natural', 448, LEI, [POTE(170)], 1, 0.5, tags=['leite'], lim=[0.5, 2])
add('iogurte_desnatado', 'Iogurte natural desnatado', 449, LEI, [POTE(170)], 1, 0.5, tags=['leite'], lim=[0.5, 2])
add('iogurte_morango', 'Iogurte de morango', 451, LEI, [POTE(170)], 1, 0.5, tags=['leite'], alt='iogurte de fruta')
add('queijo_minas', 'Queijo minas frescal', 461, LEI, [FM(30)], 2, tags=['leite'], alt='queijo branco', lim=[1, 5])
add('mussarela', 'Queijo muçarela', 463, LEI, [FA(15)], 2, tags=['leite'], alt='mussarela mozarela', lim=[1, 5])
add('queijo_prato', 'Queijo prato', 467, LEI, [FA(20)], 2, tags=['leite'])
add('ricota', 'Ricota', 469, LEI, [FM(35)], 2, tags=['leite'], lim=[1, 5])
add('requeijao', 'Requeijão cremoso', 468, LEI, [CS(30)], 1, 0.5, tags=['leite'])
add('parmesao', 'Queijo parmesão ralado', 464, LEI, [CS(10)], 1, tags=['leite'])
add('whey', 'Whey protein', [395, 78, 8.5, 5.5, 0], LEI, [M('dose', 'dose (30 g)', 'doses (30 g)', 30)], 1, 0.5, tags=['leite', 'whey'], alt='proteína em pó suplemento', lim=[0.5, 2], nota='Média de rótulos de whey concentrado.')
add('leite_po', 'Leite em pó integral', 459, LEI, [CS(15)], 2, tags=['leite'])
add('creme_leite', 'Creme de leite', 447, LEI, [CS(15)], 1, tags=['leite'])

# ---------- óleos, castanhas e gorduras ----------
add('azeite', 'Azeite de oliva', 260, GOR, [CS(8), CC(2.5)], 1, 0.5, lim=[0.5, 3])
add('oleo', 'Óleo de soja', 272, GOR, [CS(8)], 1, 0.5, lim=[0.5, 3])
add('manteiga', 'Manteiga', 261, GOR, [CC(5)], 1, 0.5, tags=['leite'])
add('margarina', 'Margarina', 263, GOR, [CC(5)], 1, 0.5)
add('pasta_amendoim', 'Pasta de amendoim', 558, GOR, [CS(15)], 1, 0.5, tags=['castanhas'], lim=[0.5, 3], ap=True, nota='Usa o valor do amendoim torrado da TACO, que é o único ingrediente da pasta integral.')
add('amendoim', 'Amendoim torrado', 558, GOR, [M('punhado', 'punhado', 'punhados', 30), CS(17)], 1, 0.5, tags=['castanhas'], lim=[0.5, 2])
add('castanha_para', 'Castanha-do-pará', 589, GOR, [UN(4)], 2, tags=['castanhas'], alt='castanha do brasil', lim=[1, 3])
add('castanha_caju', 'Castanha-de-caju', 588, GOR, [M('punhado', 'punhado (10 unidades)', 'punhados (10 unidades)', 25)], 1, 0.5, tags=['castanhas'], lim=[0.5, 2])
add('amendoa', 'Amêndoa', 587, GOR, [M('punhado', 'punhado (20 unidades)', 'punhados (20 unidades)', 25)], 1, 0.5, tags=['castanhas'])
add('nozes', 'Nozes', 597, GOR, [UN(5)], 4, tags=['castanhas'])
add('maionese', 'Maionese', 524, GOR, [CS(12)], 1, 0.5, tags=['ovo'])
add('azeitona', 'Azeitona verde', 521, GOR, [UN(4)], 5)
add('linhaca', 'Linhaça', 594, GOR, [CS(10)], 1, 0.5)

# ---------- frutas ----------
add('banana_prata', 'Banana-prata', 182, FRU, [UM(70)], 1, alt='banana', lim=[1, 3])
add('banana_nanica', 'Banana-nanica', 179, FRU, [UM(86)], 1, alt='banana caturra', lim=[1, 3])
add('maca', 'Maçã', 222, FRU, [UM(130)], 1, 0.5, lim=[1, 2])
add('laranja', 'Laranja', 214, FRU, [UM(137)], 1, lim=[1, 2])
add('mamao', 'Mamão papaia', 226, FRU, [M('metade', 'metade', 'metades', 140)], 1, 0.5, lim=[0.5, 2])
add('mamao_formosa', 'Mamão formosa', 225, FRU, [FM(110)], 1, 0.5)
add('manga', 'Manga', 229, FRU, [FM(80)], 2, lim=[1, 4])
add('melancia', 'Melancia', 235, FRU, [FM(150)], 1, 0.5, lim=[1, 3])
add('melao', 'Melão', 236, FRU, [FM(90)], 2, lim=[1, 4])
add('abacaxi', 'Abacaxi', 164, FRU, [FM(100)], 1, 0.5, lim=[1, 3])
add('uva', 'Uva', 256, FRU, [M('cacho', 'cacho pequeno', 'cachos pequenos', 100)], 1, 0.5, lim=[1, 2])
add('morango', 'Morango', 239, FRU, [UN(12)], 8, lim=[5, 15])
add('pera', 'Pera', 243, FRU, [UM(130)], 1, 0.5, lim=[1, 2])
add('tangerina', 'Tangerina', 251, FRU, [UM(135)], 1, alt='mexerica bergamota poncã', lim=[1, 2])
add('goiaba', 'Goiaba', 200, FRU, [UM(170)], 1, 0.5, lim=[0.5, 2])
add('kiwi', 'Kiwi', 207, FRU, [UM(76)], 1, lim=[1, 3])
add('abacate', 'Abacate', 163, FRU, [CS(40)], 3)
add('acai', 'Açaí com xarope de guaraná', 167, FRU, [M('tigela', 'tigela pequena (200 g)', 'tigelas pequenas (200 g)', 200)], 1, 0.5)

# ---------- verduras e legumes ----------
add('salada', 'Salada de alface e tomate', media(78, 157), LEG, [M('prato', 'prato pequeno', 'pratos pequenos', 100)], 1, 0.5, livre=True, alt='salada verde folhas', lim=[1, 2],
    nota='Média de alface crespa e tomate da TACO.')
add('alface', 'Alface', 78, LEG, [M('folha', 'folha', 'folhas', 8)], 5, livre=True)
add('tomate', 'Tomate', 157, LEG, [FA(20), UM(100)], 3, livre=True)
add('pepino', 'Pepino', 142, LEG, [CS(25)], 3, livre=True)
add('cenoura_crua', 'Cenoura crua ralada', 110, LEG, [CS(12)], 3, livre=True)
add('repolho', 'Repolho cru', 149, LEG, [CS(10)], 4, livre=True)
add('brocolis', 'Brócolis cozido', 100, LEG, [CS(13)], 4, livre=True, lim=[3, 8])
add('cenoura_cozida', 'Cenoura cozida', 109, LEG, [CS(25)], 3, livre=True, lim=[2, 6])
add('abobrinha', 'Abobrinha cozida', 70, LEG, [CS(27)], 3, livre=True, lim=[2, 6])
add('chuchu', 'Chuchu cozido', 112, LEG, [CS(20)], 3, livre=True, lim=[2, 6])
add('beterraba', 'Beterraba cozida', 97, LEG, [CS(20)], 3, livre=True, lim=[2, 6])
add('abobora', 'Abóbora cozida', 64, LEG, [CS(36)], 2, livre=True, alt='jerimum cabotiá moranga', lim=[2, 5])
add('couve_flor', 'Couve-flor cozida', 118, LEG, [CS(25)], 3, livre=True, alt='couve flor', lim=[2, 6])
add('berinjela', 'Berinjela cozida', 95, LEG, [CS(25)], 3, livre=True)
add('couve', 'Couve refogada', 116, LEG, [CS(20)], 2, lim=[2, 4])
add('espinafre', 'Espinafre refogado', 120, LEG, [CS(25)], 2)

# ---------- doces e lanches ----------
add('acucar', 'Açúcar', 494, DOC, [CC(5)], 1, 0.5)
add('mel', 'Mel', 507, DOC, [CS(15)], 1, 0.5)
add('achocolatado', 'Achocolatado em pó', 491, DOC, [CS(16)], 2, alt='nescau toddy')
add('chocolate', 'Chocolate ao leite', 495, DOC, [M('barra', 'barra pequena (25 g)', 'barras pequenas (25 g)', 25)], 1, 0.5, tags=['leite'])
add('doce_leite', 'Doce de leite', 501, DOC, [CS(20)], 1, 0.5, tags=['leite'])
add('leite_condensado', 'Leite condensado', 453, DOC, [CS(15)], 1, 0.5, tags=['leite'])
add('biscoito_recheado', 'Biscoito recheado', 9, DOC, [UN(13)], 3, tags=['gluten'], alt='bolacha recheada')
add('biscoito_maisena', 'Biscoito maisena', 8, DOC, [UN(5)], 5, tags=['gluten'], alt='bolacha maria')
add('bolo_simples', 'Bolo simples de milho', 18, DOC, [FM(60)], 1, 0.5, alt='bolo de fubá')
add('bolo_chocolate', 'Bolo de chocolate', 16, DOC, [FM(60)], 1, 0.5, tags=['gluten'])
add('pacoca', 'Paçoca', 579, DOC, [UN(20)], 1, tags=['castanhas'])
add('pizza', 'Pizza de muçarela', [260, 12, 29, 10.5, 1.8], DOC, [FA(125)], 2, tags=['gluten', 'leite'], alt='pizza mussarela', nota='A TACO não traz pizza; valor médio de pizzaria.')
add('coxinha', 'Coxinha de frango', 386, DOC, [UM(80), M('unidade_p', 'unidade de festa', 'unidades de festa', 25)], 1, tags=['frango', 'gluten'], alt='salgado')
add('pastel', 'Pastel de carne frito', 56, DOC, [UM(80)], 1, tags=['vermelha', 'gluten'], alt='salgado')
add('empada', 'Empada de frango', 389, DOC, [UN(55)], 1, tags=['frango', 'gluten'], alt='salgado empadinha')
add('quibe', 'Quibe frito', 442, DOC, [UM(60)], 1, tags=['vermelha', 'gluten'], alt='kibe salgado')
add('batata_frita', 'Batata frita', 93, DOC, [M('porcao', 'porção pequena', 'porções pequenas', 100)], 1, 0.5)

# ---------- bebidas ----------
add('cafe', 'Café sem açúcar', 471, BEB, [M('xicara', 'xícara', 'xícaras', 50)], 1, livre=True, alt='cafezinho', lim=[1, 2])
add('suco_laranja', 'Suco de laranja natural', 215, BEB, [COPO(200)], 1, 0.5)
add('agua_coco', 'Água de coco', 478, BEB, [COPO(200)], 1, 0.5)
add('leite_achocolatado', 'Leite com achocolatado', 455, BEB, [COPO(206)], 1, 0.5, tags=['leite'], alt='toddynho')
add('refrigerante', 'Refrigerante', 480, BEB, [LATA(350, 'lata (350 ml)', 'latas (350 ml)'), COPO(200)], 1, 0.5, alt='coca cola guaraná')
add('cerveja', 'Cerveja', 474, BEB, [LATA(350, 'lata (350 ml)', 'latas (350 ml)'), COPO(200)], 1, 0.5, tags=['gluten'])

# ---------- pratos prontos ----------
add('estrogonofe_frango', 'Estrogonofe de frango', 538, PRA, [CSV(60)], 3, tags=['frango', 'leite'], alt='strogonoff')
add('estrogonofe_carne', 'Estrogonofe de carne', 537, PRA, [CSV(60)], 3, tags=['vermelha', 'leite'], alt='strogonoff')
add('feijoada', 'Feijoada', 540, PRA, [CONCHA(120)], 2, 0.5, tags=['porco'])
add('feijao_tropeiro', 'Feijão-tropeiro', 539, PRA, [CSV(60)], 2, tags=['porco'], alt='feijão tropeiro')
add('baiao', 'Baião de dois', 527, PRA, [CSV(60)], 3)
add('carreteiro', 'Arroz carreteiro', 526, PRA, [CSV(60)], 3, tags=['vermelha'])
add('macarrao_bolonhesa', 'Macarrão à bolonhesa', 542, PRA, [PEG(110)], 2, 0.5, tags=['gluten', 'vermelha'], alt='macarronada')
add('yakisoba', 'Yakisoba', 556, PRA, [M('prato', 'prato (300 g)', 'pratos (300 g)', 300)], 1, 0.5, tags=['gluten'])
add('salpicao', 'Salpicão de frango', 547, PRA, [CS(30)], 3, tags=['frango', 'ovo'])

# ---------- conferência ----------
ids = [a['id'] for a in A]
assert len(ids) == len(set(ids)), 'id repetido'
for a in A:
    assert len(a['id']) <= 40 and a['m'] and all(m[3] > 0 for m in a['m']), a['id']
    assert len(a['n']) <= 44, 'nome longo: ' + a['n']
    est = 4 * a['p'] + 4 * a['c'] + 9 * a['g']
    if a['id'] not in ('cerveja',) and a['k'] > 40 and abs(est - a['k']) / a['k'] > 0.2:
        print('conferir energia x macros:', a['id'], a['k'], round(est), file=sys.stderr)

saida = os.path.join(RAIZ, 'site', 'js', 'alimentos.js')
linhas = ',\n'.join('  ' + json.dumps(a, ensure_ascii=False, separators=(',', ':')) for a in A)
with open(saida, 'w', encoding='utf-8') as f:
    f.write('''// Tabela de alimentos do app. ARQUIVO GERADO por ferramentas/gera_alimentos.py: mude lá, não aqui.
// Valores por 100 g da Tabela Brasileira de Composição de Alimentos (TACO, 4ª ed., NEPA/UNICAMP, 2011); "t" é o número do alimento na TACO.
// "ap":1 marca o que a TACO não traz (valor aproximado, com a origem em "nota"). Medidas caseiras em "m": [id, singular, plural, gramas].
// k kcal, p proteína, c carboidrato, g gordura, f fibra; q quantidade usual, s passo do botão, lim faixa usada pelo cardápio, x restrições.
(function (g) {
  'use strict';
  g.ALIMENTOS = [
''' + linhas + '''
  ];
})(typeof window !== 'undefined' ? window : globalThis);
''')
print(len(A), 'alimentos em', os.path.relpath(saida, RAIZ), '·', sum(1 for a in A if 't' in a and 'ap' not in a), 'direto da TACO')
