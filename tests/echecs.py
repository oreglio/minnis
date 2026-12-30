# Un essai qui échoue rend un code d'erreur, même s'il va jusqu'au bout.
import atexit, os, sys
rates = []
def note(nom, vrai):
    if not vrai: rates.append(nom)
@atexit.register
def fin():
    if rates: print(len(rates), 'échec(s) :', ', '.join(rates), flush=True); sys.stdout.flush(); os._exit(1)
