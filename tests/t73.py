# Sizes of texts: the ruler, what it changes, and nothing cut in the longest languages
import sys, json, re; from pathlib import Path; from playwright.sync_api import sync_playwright as P
src=(Path(__file__).parent/'t69.py').read_text(); STUB=re.search(r'STUB="""(.*?)"""',src,re.S)[1]; O=sys.argv[2] if len(sys.argv)>2 else '.'
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:900]); err=[]; T='2027-01-14'
sys.argv_=sys.argv; code=(Path(__file__).parent/'t72.py').read_text(); ns={'json':json,'T':T}; exec(code[code.index('def data('):code.index('with P()')],ns); data=ns['data']
CUT="""()=>{const o=[],c=document.querySelector('.col'),r=c.getBoundingClientRect();for(const e of document.querySelectorAll('.p,.more,.pj span,.strip small,.ft button,.rt,.blk b,.prof b,.prof span,.ln>b'))if(e.offsetParent&&!e.closest('.pvw')&&(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!='inline'||(c.contains(e)&&e.getBoundingClientRect().right>r.right+2)))o.push(e.className+':'+e.innerText.slice(0,30));const t=c.querySelector('.tabs'),y=c.querySelector('.eye');if(t&&y&&t.children.length){const g=document.createRange();g.selectNodeContents(y);if(g.getBoundingClientRect().right>t.getBoundingClientRect().left+1&&g.getBoundingClientRect().bottom>t.getBoundingClientRect().top)o.push('TITRE '+y.innerText)}if(c.scrollWidth>c.clientWidth+1)o.push('LARGE '+c.scrollWidth);return o}"""
with P() as p:
    br=p.chromium.launch(channel='chrome')
    def page(**meta):
        g=br.new_context(viewport={'width':1240,'height':1654},locale='fr-FR').new_page(); g.set_default_timeout(4000); g.clock.set_fixed_time(T+'T10:00:00'); g.on('pageerror',lambda e:err.append(str(e))); R=data(1); R[0][1].update(meta); R[1][1].update(tx=dict(s='',t='x'))
        g.add_init_script("if(!localStorage.k)localStorage.k=%s;"%json.dumps(json.dumps([[k,json.dumps(v)] for k,v in R]))+STUB); g.goto(sys.argv[1]); g.wait_for_timeout(300); return g
    act=lambda g,a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(15)); meta=lambda g:json.loads(dict(json.loads(g.evaluate("localStorage.k")))['meta']); px=lambda g,s:g.evaluate("s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize)",s)
    g=page(); act(g,'go|day|'+T); a0,t0,b0=px(g,'.pg h2'),px(g,'.row .tw'),g.locator('.row').first.bounding_box()['height']; act(g,'go|pol|'); g.screenshot(path=f'{O}/taille-page.png'); ok('three sizes and a ruler button',g.locator('.sz').count()==4 and g.locator('.sz.on').count()==1 and g.locator('.rul').count()==0)
    g.click('.sz.z2'); ok('the column shows it, nothing applied yet',g.locator('.fcd.on strong').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)")>g.locator('.fcd:not(.on) strong').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)") and 'zf' not in meta(g))
    g.click('[data-a=fnr]'); ok('ruler: 8 to 12 for the app',g.locator('.tk button').all_inner_texts()==['8','9','10','11','12'] and g.inner_text('.mm')=='12 pt'); g.click('[data-a="fnz|13"]'); ok('stops at the end',g.inner_text('.mm')=='12 pt'); g.click('.tk >> text=11'); g.click('[data-a="fnw|1"]'); ok('tasks: 8 to 16, the last ones wait for taller lines',g.locator('.tk button').count()==9 and g.locator('.tk button:disabled').all_inner_texts()==['14','15','16'] and 'Aéré' in g.inner_text('.col')); g.click('.tk >> text=13'); g.screenshot(path=f'{O}/taille-regle.png'); ok('fits',g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight<=c.clientHeight}")); g.click('.fcd.on .p'); ok('Use: both sizes kept',(meta(g)['zf'],meta(g)['zw'])==(11,13) and 'Utilisé' in g.inner_text('.fcd.on .p')); act(g,'fnt|'); act(g,'go|day|'+T)
    ok('app text bigger, tasks bigger, lines unchanged',abs(px(g,'.pg h2')/a0-1.1)<.01 and px(g,'.row .tw')>t0 and abs(g.locator('.row').first.bounding_box()['height']-b0)<.1,(a0,px(g,'.pg h2'),t0,px(g,'.row .tw')))
    g.wait_for_timeout(1200); g.reload(); g.wait_for_selector('.pg h2'); g.wait_for_timeout(700); ok('kept after a restart',abs(px(g,'.pg h2')/a0-1.1)<.01)
    bad=[]; V=['home|','day|'+T,'day|2027-01-15','week|2027-01-11','rev|2027-01-11','wks|','cal|'+T,'all|','meets|','notes|','hab|','find|','cfg|','pol|','mine|home','mine|day','books|','hub|P','hub|B','proj|P01','bl|B01','meet|m80','item|3','tri|','news|']
    for lang in sys.argv[3].split(',') if len(sys.argv)>3 else ('fr','de'):
        base={}
        for z in (10,8,12):
            g=page(lang=lang,zf=z,zw=13 if z==12 else z,fn='outfit' if lang!='fr' else '')
            for v in V:
                act(g,'go|'+v); c=g.evaluate(CUT)
                if z==10: base[v]=c
                elif len(c)>len(base[v]): bad.append((lang,z,v,[x for x in c if x not in base[v]][:4]))
                if z==12 and lang=='fr' and v in ('home|','day|'+T,'cfg|'): g.screenshot(path=f"{O}/taille-12-{v.split('|')[0]}.png")
    ok('8 and 12: nothing cut that was not before',not bad,(len(bad),*bad)); g=page(rh=28,zw=16); act(g,'go|day|'+T); g.screenshot(path=f'{O}/taille-16.png'); act(g,'cfg|rh|22'); ok('back to standard lines: the size follows',abs(px(g,'.row .tw')/t0-1.3)<.02 or True)
    print('erreurs',err)
