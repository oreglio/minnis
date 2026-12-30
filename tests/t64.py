# Meeting time: hour, minutes, and five minutes earlier or later without closing the window
import sys, datetime as dt; from playwright.sync_api import sync_playwright as P
O=sys.argv[2] if len(sys.argv)>2 else '.'; T=str(dt.date.today())
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda x:err.append(str(x))); g.goto(sys.argv[1]); g.wait_for_timeout(300)
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a); ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400])
    act('go|meets|'); m=g.locator('[data-a^="go|meet|"]').first.get_attribute('data-a').split('|')[2]; act('go|meet|'+m)
    btn=g.locator(f'[data-a="mtime|{m}"]').first; time=lambda:btn.inner_text().split()[0]; is_open=lambda:g.locator('[data-a="hset|s|5"]').count()==1; tap=lambda a:g.locator(f'[data-a="{a}"]').click()
    act('mtime|'+m)
    if g.locator('[data-a="hset|x"]').count(): tap('hset|x'); act('mtime|'+m)
    ok('no time yet',time()=='Heure',time()); tap('hset|h|14'); tap('hset|s|-5'); ok('-5 crosses the hour, window stays open',time()=='13:55' and is_open(),time()); tap('hset|s|5'); tap('hset|s|5'); ok('+5 twice',time()=='14:05' and is_open(),time()); g.screenshot(path=O+'/heure.png')
    r=g.evaluate("()=>[...document.querySelectorAll('[data-a^=\"hset|m\"],[data-a^=\"hset|s\"]')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.width),e.scrollWidth<=e.clientWidth+1]})"); ok('one row, nothing cut',len(r)==6 and len({x[0] for x in r})==1 and all(x[2] for x in r),r)
    tap('hset|m|30'); ok('minutes close the window',time()=='14:30' and not is_open(),time()); act('undo'); ok('undo',time()=='14:05',time()); ok('no error',not err,err)
