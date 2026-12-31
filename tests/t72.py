"""Month fit, finger scrolling and ink on disposable demo pages."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chrome'))
    page = browser.new_page(has_touch=True, is_mobile=True)
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(sys.argv[1])
    cdp = page.context.new_cdp_session(page)
    pane = page.locator('.month-scroll')
    cells = pane.locator('.c')
    plus = page.get_by_role('button', name='Increase cell height')
    fit = page.get_by_role('button', name='Fit to page')
    panel = page.locator('[data-a="calrail"]')
    track = page.locator('.month-track')

    def load(date):
        page.evaluate("""d => {
            const s=JSON.parse(localStorage['folio-maquette-1']);
            s.view=['cal',d]; s.lang='en'; s.items=[]; s.meets=[];
            for(let i=1;i<=28;i++) for(let n=0;n<3;n++)
                s.meets.push({id:'m'+(++s.n),d:d.slice(0,8)+String(i).padStart(2,'0'),
                    h:'10:00',ev:String(s.n),e:[{t:'A long calendar appointment',x:0,y:15,s:17}]});
            localStorage['folio-maquette-1']=JSON.stringify(s);
        }""", date)
        page.reload()
        page.evaluate("document.documentElement.classList.add('app')")
        page.evaluate('document.fonts.ready')

    def check_fit(weeks):
        assert cells.count() == 7 * weeks
        assert not track.count()
        if panel.get_attribute('aria-expanded') == 'true':
            assert fit.get_attribute('aria-pressed') == 'true'
        assert pane.evaluate("""p => {
            const r=p.getBoundingClientRect(), footer=document.querySelector('.ft').getBoundingClientRect();
            return !p.scrollTop && p.scrollHeight<=p.clientHeight+1 && r.bottom<=footer.top &&
                footer.bottom<=innerHeight+1 && r.left>=0 && r.right<=innerWidth+1 &&
                [...p.querySelectorAll('.c')].every(c=>{
                    const b=c.getBoundingClientRect();
                    return b.top>=r.top-1 && b.bottom<=r.bottom+1 && b.left>=r.left-1 &&
                        b.right<=r.right+1 && c.scrollWidth<=c.clientWidth+1 &&
                        c.querySelector('svg').getBoundingClientRect().height>12;
                });
        }""")
        return cells.first.bounding_box()

    def swipe(x, y, dx, dy):
        for i in range(9):
            cdp.send('Input.dispatchTouchEvent', dict(type='touchStart' if not i else 'touchMove',
                     touchPoints=[dict(x=x+dx*i/8, y=y+dy*i/8)]))
        cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))

    def check_panel():
        assert panel.get_attribute('aria-label') == 'Hide panel'
        assert page.locator('.rail > .month-toggle:first-child svg').is_visible()
        assert page.locator('.rail > .month-zoom:last-child').is_visible()
        assert not page.locator('.col .month-zoom').count()
        assert page.locator('.rail').evaluate("""rail => {
            const r=rail.getBoundingClientRect(), z=rail.lastElementChild.getBoundingClientRect();
            return z.bottom<=r.bottom+1 && z.bottom<=document.querySelector('.ft').getBoundingClientRect().top &&
                rail.scrollHeight<=rail.clientHeight+1 && [...rail.querySelectorAll('.rl')].every(l=>l.clientHeight>24) &&
                [...rail.querySelectorAll('.month-toggle,.month-zoom button')].every(b=>{
                    const rect=b.getBoundingClientRect();
                    return rect.height>=28 && rect.width>=28 && b.scrollWidth<=b.clientWidth+1 &&
                        b.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
                });
        }""")

    def hide():
        panel.tap()
        assert panel.get_attribute('aria-label') == 'Show panel'
        assert not page.locator('.rail').is_visible() and not plus.count()
        assert panel.evaluate("""b => {const r=b.getBoundingClientRect();
            return r.right>innerWidth*.95 && r.top<innerHeight*.03 &&
                r.left>document.querySelector('.tabs').getBoundingClientRect().right}""")

    for width, height in [(824, 1098), (1648, 2196), (600, 752)]:
        page.set_viewport_size(dict(width=width, height=height))
        for date, weeks in [('2027-02-01', 4), ('2026-12-01', 5), ('2026-11-01', 6)]:
            load(date)
            check_panel()
            for wide in (False, True):
                if wide:
                    hide()
                box = check_fit(weeks)
                print('OK', width, height, weeks, 'wide' if wide else 'panel',
                      round(box['width']), round(box['height']))
                if wide:
                    panel.tap()
                plus.tap()
                assert page.locator('.month-zoom output').inner_text() == '110%'
                if wide:
                    hide()
                assert track.is_visible() and cells.first.bounding_box()['height'] > box['height'] * 1.09
                assert pane.evaluate('p=>p.scrollWidth<=p.clientWidth+1 && p.scrollHeight>p.clientHeight')
                zone = cells.nth(7*(weeks-2)+3).locator('svg').bounding_box()
                swipe(zone['x']+10, zone['y']+zone['height']/2, 0, -height*.35)
                page.wait_for_function("""() => { const p=document.querySelector('.month-scroll');
                    return p.scrollTop>0 && p.scrollHeight-p.clientHeight-p.scrollTop<2 }""")
                assert cells.last.evaluate("""c=>c.getBoundingClientRect().bottom<=
                    document.querySelector('.ft').getBoundingClientRect().top""")
                if wide:
                    panel.tap()
                    assert page.locator('.month-zoom output').inner_text() == '110%'
                    assert pane.evaluate('p=>p.scrollHeight-p.clientHeight-p.scrollTop<2')
                fit.tap()
                check_fit(weeks)

    plus.tap()
    swipe(440, 340, -270, 0)
    page.wait_for_function("() => document.querySelectorAll('.cal .c').length === 35")
    page.locator('.tabs button').first.tap()
    assert cells.count() == 42
    for _ in range(4):
        plus.tap()
    page.get_by_role('button', name='Decrease cell height').tap()
    assert page.locator('.month-zoom output').inner_text() == '140%'
    bar = track.bounding_box()
    swipe(bar['x']+bar['width']/2, bar['y']+10, 0, bar['height']*.75)
    page.wait_for_function("() => document.querySelector('.month-scroll').scrollTop > 200")
    zone = cells.nth(-7).locator('svg')
    r = zone.bounding_box()
    top = pane.evaluate('p=>p.scrollTop')
    for button, mask in [('left', 1), ('right', 2)]:
        for kind, y in [('mousePressed', .4), ('mouseMoved', .6), ('mouseReleased', .6)]:
            up = kind == 'mouseReleased'
            cdp.send('Input.dispatchMouseEvent', dict(type=kind, pointerType='pen', button=button,
                     buttons=0 if up else mask, force=0 if up else .1,
                     x=r['x']+r['width']/2, y=r['y']+r['height']*y))
        assert zone.locator('path').count() == (1 if mask == 1 else 0)
        assert abs(pane.evaluate('p=>p.scrollTop')-top) <= 1
    fit.click()
    check_fit(6)
    page.locator('.tabs button').nth(1).click()
    check_fit(5)
    page.locator('.tabs button').first.click()
    check_fit(6)
    pane.locator('.appointment').first.click()
    assert page.locator('[data-a^="removeMeeting|"]').count() == 1
    assert not panel.count() and not page.locator('.month-zoom').count()
    assert not errors, errors
    print('OK scrollbar drag, pen, eraser, fit, next month and appointment selection')
    browser.close()
