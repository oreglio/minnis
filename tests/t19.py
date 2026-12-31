import sys,json
M=sys.argv[3]
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome')
    for mode in (M,):
        c=b.new_context(viewport={'width':1240,'height':1000},has_touch=True); g=c.new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(500); D=c.new_cdp_session(g)
        for name,sel,dx in (('+','.row.new>button',8),('+ bord','.row.new>button',28),('ligne','.row.new svg',150)):
            g.evaluate("()=>{const b=document.createElement('button');b.dataset.a='go|day|2027-01-04';document.body.append(b);b.click();b.remove()}")
            z=g.locator('#dev '+sel).nth(4).bounding_box(); x,y=z['x']+dx,z['y']+z['height']/2
            if mode.startswith('doigt'):
                T=lambda t,x=x,y=y:D.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':x,'y':y}]})
                T('touchStart'); 
                if 'bouge' in mode: [ (g.wait_for_timeout(100),T('touchMove',x+i%3,y+i)) for i in range(1,8)]
                g.wait_for_timeout(2200); T('touchEnd')
            else:
                k={'pointerType':'pen' if mode=='stylet' else 'mouse','x':x,'y':y,'button':'left','clickCount':1,'force':.5}
                D.send('Input.dispatchMouseEvent',{'type':'mousePressed',**k}); g.wait_for_timeout(2200); D.send('Input.dispatchMouseEvent',{'type':'mouseReleased',**k})
            g.wait_for_timeout(120); v=g.locator('#dev .mb').count()==1 and len(json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))['items'])==22 and not err; print('OK ' if v else 'ECHEC',mode,name); g.evaluate("()=>document.querySelector('.mb [data-a=rmend]')?.click()")
        g.evaluate("()=>{const b=document.createElement('button');b.dataset.a='go|bl|B02';document.body.append(b);b.click();b.remove()}")
        z=g.locator('#dev .row:not(.new) .ik').first.bounding_box(); k={'pointerType':'pen' if mode=='stylet' else 'mouse','button':'left','buttons':1,'clickCount':1,'force':.5}
        def press(x,y,ms,mv=0):
            D.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,**k})
            for i in range(mv): D.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':x+i*5,'y':y+(4 if i%2 else -4),**k})
            g.wait_for_timeout(ms); 
            if ms<2000: g.locator('#dev').screenshot(path='hold.png')
            D.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x+mv*5,'y':y,**k}); g.wait_for_timeout(100)
        press(z['x']+40,z['y']+12,2200); print('OK ' if g.locator('#dev .mb').count()==1 and g.locator('h3 >> text=Liste').count()==1 else 'ECHEC',mode,'sur le texte, sans ouvrir la fiche')
        press(z['x']+300,z['y']+12,2200); print('OK ' if g.locator('#dev .mb').count()==0 else 'ECHEC',mode,'encore 3 s : sortie')
        press(z['x']+40,z['y']+12,1000); print('OK ' if g.locator('#dev .mb').count()==0 and g.locator('.bigink').count()==1 else 'ECHEC',mode,'1 s : ouvre la fiche')
        g.evaluate("()=>{const b=document.createElement('button');b.dataset.a='go|bl|B02';document.body.append(b);b.click();b.remove()}"); z=g.locator('#dev .row.new svg').nth(2).bounding_box(); press(z['x']+60,z['y']+12,2200,14); g.wait_for_timeout(1500); print('OK ' if g.locator('#dev .mb').count()==0 and len(json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))['items'])==23 else 'ECHEC',mode,'ecrire lentement n est pas un appui long'); print('erreurs',err)
        c.close()
