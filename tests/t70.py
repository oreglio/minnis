"""Only a disposable browser database. Never call the installed Android application."""
import os
import sys
from playwright.sync_api import sync_playwright

BRIDGE = """
window.db = new Map(JSON.parse(localStorage.testDB || '[]'));
window.Folio = new Proxy({
  load: () => JSON.stringify([...db].map(([k,v]) => [k,JSON.parse(v)])),
  save: json => {
    const {put,del} = JSON.parse(json);
    for (const [k,v] of put) db.set(k,v);
    for (const k of del) db.delete(k);
    localStorage.testDB = JSON.stringify([...db]);
    return '';
  },
  fast: () => true, inking: () => true, reader: () => 'ready',
  clearLocalData: () => {
    window.requests++;
    if (!window.acceptReset) return false;
    db.clear();
    localStorage.removeItem('testDB');
    return true;
  }
}, {get:(t,k) => k in t ? t[k] : () => ''});
window.requests = 0;
"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chrome'))
    page = browser.new_page(viewport={'width': 824, 'height': 1098}, locale='en-US')
    page.set_default_timeout(4000)
    page.add_init_script(BRIDGE)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(sys.argv[1])
    pen = page.context.new_cdp_session(page)

    def click(action):
        page.locator(f'[data-a="{action}"]').first.click()

    def point(kind, zone, offset, pressure=.001):
        r = zone.bounding_box()
        pen.send('Input.dispatchMouseEvent', dict(type=kind, pointerType='pen', button='left',
                 buttons=0 if kind == 'mouseReleased' else 1, force=pressure,
                 x=r['x'] + offset, y=r['y'] + r['height']/2))

    def records():
        return page.evaluate("Object.fromEntries(JSON.parse(Folio.load()))")

    page.locator('.ft [data-a^="go|day|"]').click()
    line = page.locator('svg[data-new^="t|"]').first
    point('mousePressed', line, 28)
    assert line.locator('path').get_attribute('d')
    point('mouseReleased', line, 80, 0)
    assert len(records()['draft'][0]['e'][0]['p']) == 2
    page.reload()
    rows = [v for k, v in records().items() if '/i/' in k]
    assert len(rows) == 1 and len(rows[0]['e'][0]['p']) == 2
    print('OK pen dot visible on contact, saved and recovered without lift ink')

    click('go|cfg|')
    click('cfg|side|L')
    zone = page.locator('svg[data-z="cfg"]')
    point('mousePressed', zone, 25, 0)
    point('mouseMoved', zone, 55, 0)
    point('mouseReleased', zone, 90, 0)
    assert not zone.locator('path.ink').count()
    point('mousePressed', zone, 25)
    point('mouseMoved', zone, 55)
    assert 'L' in zone.locator('path.ink').get_attribute('d')
    point('mouseReleased', zone, 100, 0)
    assert len(records()['c1/z/cfg/0'][0]['p']) == 4
    print('OK live fallback with fast ink active and zero-pressure hover rejected')

    before = records()
    for dismiss in ('cancel', 'outside', 'back'):
        click('clearData')
        warning = page.locator('.pop').inner_text()
        assert 'cannot be undone' in warning and 'Exported backups' in warning
        if dismiss == 'cancel':
            page.locator('.pop [data-a="popx"]').click()
        elif dismiss == 'outside':
            page.locator('.veil').click(position={'x': 5, 'y': 5})
        else:
            assert page.evaluate('folio.back()')
        assert not page.locator('.pop').count() and records() == before
    assert page.evaluate('requests') == 0
    click('clearData')
    click('clearDataOk')
    assert 'declined' in page.locator('.col').inner_text() and records() == before
    print('OK all dismissal routes and Android refusal preserve data')

    page.evaluate('window.acceptReset = true')
    click('clearData')
    click('clearDataOk')
    page.evaluate('folio.sleep(); folio.sync()')
    page.wait_for_timeout(1500)
    assert page.evaluate('requests') == 2 and not records()
    page.reload()
    assert records()['meta']['side'] == 'R' and records()['meta']['view'][0] == 'home'
    click('go|cfg|')
    click('undo')
    page.reload()
    assert not any(k == 'draft' or '/i/' in k or '/z/' in k or '/m/' in k for k in records())
    assert not errors, errors
    print('OK confirmed reset, late callbacks, restart and undo leave the planner empty')
    browser.close()
