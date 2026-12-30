# Place par coffre : ce qui est remplacé ne compte pas deux fois
import os, sys, secrets; os.environ['FOLIO_SPACE'] = str(1000000)
from coffre import *; from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else d)
s = Serveur(sys.argv[1]); a = Tablette(s.url); a.open()
gros = lambda n, o: [[f'c1/z/{i}', secrets.token_hex(o // 2)] for i in range(n)]
try:
    ok('coffre rempli à 70 %', a.push(gros(7, 130000), full=True)[0] == 200)
    ok('tout renvoyer : accepté', a.push(gros(7, 130000), full=True)[0] == 200)
    ok('tout remplacer, élément par élément : accepté', a.push(gros(7, 130000))[0] == 200)
    r = a.push([[f'c1/y/{i}', secrets.token_hex(65000)] for i in range(7)]); ok('vraiment trop gros : refusé', r[0] != 200, r)
    ok('et rien de perdu', len(a.pull()[1]['items']) == 7)
finally: s.stop()
