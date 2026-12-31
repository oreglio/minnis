"""Month ink is a meeting title, including after a restart or an interrupted stroke."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chrome'))
    page = browser.new_page(viewport={'width': 1648, 'height': 2196}, has_touch=True)
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(sys.argv[1])
    page.evaluate("document.documentElement.classList.add('app')")
    pen = page.context.new_cdp_session(page)
    day = '2026-12-30'
    box = page.locator(f'[data-month="{day}"]')

    def entries():
        return page.evaluate("JSON.parse(localStorage['folio-maquette-1']).meets.filter(m => m.month)")

    def tap(action):
        page.locator(f'[data-a="{action}"]').first.click()

    def point(kind, x, y, pressure=.001):
        r = box.bounding_box()
        pen.send('Input.dispatchMouseEvent', dict(type=kind, pointerType='pen', button='left',
                 buttons=0 if kind == 'mouseReleased' else 1, force=0 if kind == 'mouseReleased' else pressure,
                 x=r['x'] + x * r['width'], y=r['y'] + y * r['height']))

    page.locator('[data-a^="go|cal|"]').first.click()
    panel = page.locator('[data-a="calrail"]')
    for cells in (35, 42):
        boxes = page.locator('.cal .c')
        assert boxes.count() == cells
        normal = boxes.first.bounding_box()
        assert normal['width'] > 174.1 and normal['height'] > 250.2
        panel.click()
        wide = boxes.first.bounding_box()
        assert wide['width'] > normal['width'] and not page.locator('.rail').is_visible()
        assert panel.get_attribute('aria-expanded') == 'false'
        assert boxes.last.bounding_box()['y'] + wide['height'] <= page.locator('.ft').bounding_box()['y']
        panel.click()
        assert page.locator('.rail').is_visible()
        print('OK', cells, 'cells', round(normal['width']), round(wide['width']), round(wide['height']))
        page.locator('.tabs button').nth(0 if cells == 35 else 1).click()

    point('mousePressed', .1, .2, 0)
    point('mouseMoved', .6, .4, 0)
    point('mouseReleased', .9, .6)
    assert not entries() and not box.locator('path').count()
    point('mousePressed', .1, .2)
    point('mouseMoved', .5, .2)
    point('mouseMoved', .8, .9, 0)
    point('mouseReleased', .7, .2)
    meeting, = entries()
    assert meeting['d'] == day and meeting['allDay'] and not meeting['h']
    assert abs(meeting['e'][0]['p'][-2] - 25) < 1
    print('OK no hovering or release ink, very light pressure preserved')

    page.reload()
    page.evaluate("document.documentElement.classList.add('app')")
    assert box.locator('path').count() == 1
    box.evaluate("""z => z.addEventListener('gotpointercapture',
        e => z.releasePointerCapture(e.pointerId), {once:true})""")
    point('mousePressed', .1, .5)
    point('mouseMoved', .5, .5)
    point('mouseMoved', .7, .5)
    assert len(entries()[0]['e']) == 2
    point('mouseReleased', .7, .5)
    point('mousePressed', .3, .7, 0)
    point('mouseMoved', .1, .8)
    point('mouseReleased', .7, .8)
    updated, = entries()
    assert updated['id'] == meeting['id'] and len(updated['e']) == 3
    assert len(updated['e'][2]['p']) == 2 and updated['e'][2]['p'][0] < 10
    print('OK lost capture preserves ink and releases the next stroke')

    r = box.bounding_box()
    for kind in ('mousePressed', 'mouseReleased'):
        pen.send('Input.dispatchMouseEvent', dict(type=kind, pointerType='pen', button='right',
                 buttons=2 if kind == 'mousePressed' else 0, force=.5 if kind == 'mousePressed' else 0,
                 x=r['x'] + .4 * r['width'], y=r['y'] + .2 * r['height']))
    assert entries()[0]['e'] == updated['e'][1:]
    tap('undo')
    assert entries()[0]['e'] == updated['e']
    print('OK erasing and undo update the same meeting')

    panel.click()
    assert entries()[0]['e'] == updated['e']
    assert box.evaluate("""z => {const r=z.getBoundingClientRect(), m=z.getScreenCTM();
        return m.a===m.d && [...z.querySelectorAll('path')].every(p=>{
          const b=p.getBoundingClientRect();
          return b.left>=r.left && b.right<=r.right && b.top>=r.top && b.bottom<=r.bottom})}""")
    page.locator(f'.cal [data-a="go|day|{day}"] > span').tap()
    assert page.locator('.rail').is_visible() and not panel.count()
    time = 'mtime|' + meeting['id']
    assert page.locator(f'[data-a="{time}"]').first.inner_text() == 'Journée'
    tap(time)
    tap('hset|h|14')
    tap('hset|m|30')
    assert entries()[0]['h'] == '14:30' and not entries()[0].get('allDay')
    page.locator('[data-a^="go|cal|"]').first.click()
    assert box.locator('path').count() == 3 and '14:30' in box.locator('..').inner_text()
    box.tap()
    tap(time)
    tap('hset|day')
    assert entries()[0]['allDay'] and not entries()[0]['h'] and entries()[0]['e'] == updated['e']
    assert not errors, errors
    print('OK day navigation, timed and all-day edits preserve the same drawing')
    browser.close()
