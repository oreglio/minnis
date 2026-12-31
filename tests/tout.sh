#!/bin/zsh
# Every test of the page, in parallel: tests/tout.sh <python with playwright>
cd ${0:h}; U=file://${PWD:h}/app/src/main/assets/index.html; rm -f t*.log
go(){ (timeout 85 $PY -I $1.py $U ${2:-.} $3 > "$1${3// /}.log" 2>&1 || echo "Error : arrêté, sortie $?" >> "$1${3// /}.log") & }; PY=$1
for x in 4 6 7 8 9 10 11 13 15 17 18 20 21 22 23 24 26 27 28; do go t$x; done; wait
for x in 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 76 77 78 79; do go t$x; done; wait
for x in 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 74 75; do go t$x; done; wait; for k in 0 1 2; do go t72 . $k; done; for k in fr de es it pt nl cs en; do go t73 . $k; done; wait; go t2 r; go t5 r
for k in a b c z; do go t12 . $k; done; for k in 0 1 2 z; do go t16 . $k; done; for k in souris doigt "doigt qui bouge" stylet; do go t19 . "$k"; done; for k in a b c; do go t25 . $k; done; wait
for f in t*.log; do echo -n "$f:$(grep -c '^OK' $f) $(grep 'ECHEC\|Error\|waiting for\|erreurs* \[.\|: \[.' $f | grep -v '\[\] *$' | cut -c1-600 | tr '\n' ' ');"; done; echo
! grep -lE 'ECHEC|^Error|Error :' t*.log >/dev/null
