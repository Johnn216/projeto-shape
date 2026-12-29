#!/usr/bin/env python3
"""Gera site/js/corpo-desenho.js: o corpo de frente e de costas, separado nas partes que o app mostra.

Fonte dos contornos: pacote npm muscle-map 1.2.2 (https://github.com/founden-bot/muscle-map), arte da Humanome feita sobre o corpo em 3D
do Z-Anatomy, que vem do BodyParts3D. Licença da arte: CC BY-SA 4.0. Permite uso comercial, com crédito; o desenho alterado segue na mesma licença.
O que muda aqui: os contornos são agrupados nas partes do app (PARTES), e cabeça, mãos e pés ficam só na silhueta.

Uso: npm pack muscle-map@1.2.2, extrair e rodar  python3 -I ferramentas/gera_corpo.py <pasta package>
"""
import glob, json, os, re, sys

PARTES = {
    'peito-cima': ['upper-chest'], 'peito-meio': ['mid-chest'],
    'dorsais': ['latissimus-dorsi', 'teres-major'], 'meio-costas': ['middle-trapezius', 'lower-trapezius'],
    'ombro-frente': ['front-deltoid'], 'ombro-lado': ['side-deltoid'], 'ombro-tras': ['rear-deltoid'],
    'biceps-longa': ['biceps-long-head'], 'biceps-curta': ['biceps-short-head'], 'braquial': ['brachialis'],
    'triceps-longa': ['triceps-long-head'], 'triceps-lateral': ['triceps-lateral-head'], 'triceps-medial': ['triceps-medial-head'],
    'reto-femoral': ['rectus-femoris'], 'vasto-lateral': ['vastus-lateralis'], 'vasto-medial': ['vastus-medialis'],
    'biceps-femoral': ['biceps-femoris'], 'semis': ['semitendinosus', 'semimembranosus'],
    'gluteo-maximo': ['gluteus-maximus'], 'gluteo-medio': ['gluteus-medius'],
    'gastrocnemio': ['calf-medial-head', 'calf-lateral-head'], 'soleo': ['soleus', 'deep-calf'],
    'abdomen-cima': ['upper-abs'], 'abdomen-baixo': ['lower-abs'], 'obliquos': ['obliques'],
    'trapezio': ['upper-trapezius'], 'lombar': ['erector-spinae'], 'manguito': ['infraspinatus', 'teres-minor'],
    'antebraco': ['brachioradialis', 'wrist-flexors', 'wrist-extensors', 'pronators'],
    'adutores': ['main-adductors', 'gracilis'], 'tibial': ['tibialis-anterior'],
}
SO_SILHUETA = {'head', 'hands', 'feet'}
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'js', 'corpo-desenho.js')


def vista(texto, nome):
    ini = texto.index('var ' + nome + ' = {'); fim = texto.find('\nvar ', ini + 5); t = texto[ini:fim if fim > 0 else len(texto)]
    regioes = dict(re.findall(r'id: "([a-z-]+)",\s*d: "([MmLlHhVvCcSsQqTtAaZz0-9 .,\-]*)"', t))
    dono = {r: p for p, rs in PARTES.items() for r in rs}
    partes = {p: ''.join(regioes[r] for r in rs if r in regioes) for p, rs in PARTES.items() if any(r in regioes for r in rs)}
    resto = ''.join(d for r, d in regioes.items() if r not in dono and r not in SO_SILHUETA)
    return {'silhueta': re.search(r'outline: "([MmLlHhVvCcSsQqTtAaZz0-9 .,\-]*)"', t)[1], 'resto': resto, 'partes': partes}


def main():
    arq = next(f for f in glob.glob(os.path.join(sys.argv[1], 'dist', 'chunk-*.js')) if 'var front = {' in open(f, encoding='utf-8').read())
    texto = open(arq, encoding='utf-8').read()
    linhas = ['// ARQUIVO GERADO por ferramentas/gera_corpo.py. Contornos do corpo: Humanome (humanome.co), a partir de Z-Anatomy e BodyParts3D.',
              '// Licença deste desenho: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br). O crédito aparece em Ajustes. O resto do app não segue esta licença.',
              '// Agrupado nas partes que o app mostra. Cada parte é só um lado do corpo (largura 400,3, altura 1000); o outro é o espelho.',
              '(function (g) {', "  'use strict';", '  g.CORPO = {largura: 400.3, altura: 1000,']
    for nome, chave in (('front', 'frente'), ('back', 'costas')):
        v = vista(texto, nome)
        linhas += ['    ' + chave + ': {', "      silhueta: '" + v['silhueta'] + "',", "      resto: '" + v['resto'] + "',", '      partes: {']
        ps = list(v['partes'].items())
        linhas += ["        '" + p + "': '" + d + "'" + (',' if i < len(ps) - 1 else '') for i, (p, d) in enumerate(ps)]
        linhas += ['      }', '    }' + (',' if chave == 'frente' else '')]
    linhas += ['  };', "})(typeof window !== 'undefined' ? window : globalThis);", '']
    with open(SAIDA, 'w', encoding='utf-8') as f:
        f.write('\n'.join(linhas))


main()
