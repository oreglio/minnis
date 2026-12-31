"""Calendar picker, handoff and confirmed deletion on a simulated Android tablet."""
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chrome'))
    page = browser.new_page(viewport={'width': 824, 'height': 1098}, locale='en-US')
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.db = new Map(JSON.parse(window.name || '[]'));
      window.granted = false;
      window.asked = 0;
      window.calls = [];
      window.editors = [];
      window.titleReads = [];
      window.reply = (index, t) => {
        const [request, [row]] = titleReads[index];
        folio.calendarTitle(request, [{...row,t}]);
      };
      window.Folio = new Proxy({
        load: () => JSON.stringify([...db].map(([k,v]) => [k,JSON.parse(v)])),
        save: json => {
          const {put,del} = JSON.parse(json);
          for (const [k,v] of put) db.set(k,v);
          for (const k of del) db.delete(k);
          window.name = JSON.stringify([...db]);
          return '';
        },
        fast: () => true, reader: () => 'ready',
        agenda: () => granted, askAgenda: () => window.asked++,
        openCalendarEditor: (...args) => editors.push(args),
        readCalendarTitle: (request, batch) => titleReads.push([request,JSON.parse(batch)]),
        calendars: () => JSON.stringify(window.sources ?? null),
        events: (ids, days) => { calls.push([JSON.parse(ids),days]); return JSON.stringify(window.rows); }
      }, {get:(t,k) => k in t ? t[k] : () => ''});
    """)
    # Six weeks: the least writing space available alongside the previews.
    page.clock.set_fixed_time('2026-11-12T12:00:00Z')
    page.goto(sys.argv[1])

    def click(action):
        page.locator(f'[data-a="{action}"]').last.click()

    def status(expected):
        assert expected in page.locator('.pop [role=status]').inner_text(), page.locator('.pop').inner_text()
        assert page.locator('.pop').evaluate('p => p.scrollWidth <= p.clientWidth')

    def meetings():
        return page.evaluate("[...db].filter(([k])=>k.includes('/m/')).map(([,v])=>JSON.parse(v))")

    click('go|cfg|')
    click('ag')
    page.evaluate('folio.agenda()')
    status('access denied')
    assert page.evaluate('asked') == 1
    page.evaluate('window.granted = true')
    click('ag')
    status('provider unavailable')
    page.evaluate('window.sources = []')
    click('ag')
    status('not sharing any calendars')
    page.evaluate("""window.sources = [{id:'1',name:'Work',account:'demo@example.org'},
        {id:'2',name:'Personal',account:'Local'}]; window.rows = []""")
    click('ag')
    status('Choose a notebook')
    access = page.locator('.calendar-access')
    assert access.all_inner_texts() == ['Android: Access unknown'] * 2
    assert 'only for a confirmed deletion' in page.locator('.pop').inner_text()
    page.evaluate("""window.sources = [null,0,100,200,300,400,500,600,700,800,999].map(
        (access,i) => ({id:String(i+1),name:'Calendar '+i,account:'demo@example.org',access}))""")
    click('ag')
    assert access.all_inner_texts() == [
        'Android: Access unknown', 'Android: No access · cannot add events',
        *['Android: Read only · cannot add events'] * 2,
        *['Android: Limited access · cannot add events'] * 2,
        'Android: Contributor · can add events', 'Android: Editor · can add and edit events',
        *['Android: Owner or admin · can add events'] * 2, 'Android: Access unknown']
    assert 'demo@example.org' in page.locator('.pop').inner_text() and not page.evaluate('calls')
    click('agset|1|c1')
    status('No events')
    assert page.evaluate('calls') == [[['1'], 30]]
    page.evaluate("""window.rows = [{c:'1', k:'15', t:'Holiday', allDay:true,
        d:JSON.parse(db.get('meta')).today, h:''}]""")
    click('ag')
    status('Meetings updated')
    assert len(meetings()) == 1 and meetings()[0]['allDay'] == 1
    assert 'Last successful read' in page.locator('.pop').inner_text()
    before = meetings()
    click('ag')
    assert meetings() == before
    last = page.evaluate("JSON.parse(db.get('meta')).agAt")
    for fail, text in [('window.rows=null', 'provider unavailable'),
                       ('window.sources.shift()', 'linked calendar is missing'),
                       ('window.sources=[]', 'not sharing any calendars')]:
        page.evaluate(fail)
        click('ag')
        status(text)
        assert meetings() == before and page.evaluate("JSON.parse(db.get('meta')).agAt") == last
    page.reload()
    click('ag')
    page.evaluate('folio.agenda()')
    status('access denied')
    assert meetings() == before and page.locator('.pop time').inner_text()
    page.evaluate("""window.granted = true; window.sources = [
        {id:'1',name:'Outlook',account:'demo@example.org'},
        {id:'2',name:'Outlook team',account:'demo@example.org'},
        {id:'3',name:'PC Sync',account:'Local'}]; window.rows = []""")
    click('ag')
    for source in ('1', '2', '3'):
        click(f'agset|{source}|c2')
    day = page.evaluate("JSON.parse(db.get('meta')).today")
    page.evaluate("""d => window.rows = [
        {d,c:'1', k:'15', t:'Holiday', allDay:true, h:''},
        {d,c:'1', k:'16', t:'Late call', h:'16:00'},
        {d,c:'2', k:'27', t:'Team <sync>', h:'08:30'}]""", day)
    for _ in range(2):
        click('ag')
        assert page.evaluate('calls.at(-1)') == [['1', '2', '3'], 30]
        assert page.locator('.read-count').all_inner_texts() == ['2 events read', '1 event read', '0 events read']
        assert len(meetings()) == 3 and page.evaluate("JSON.parse(db.get('meta')).book") == 'c1'
    assert 'Work ' in page.locator('.pop .lab').first.inner_text()
    click('popx')
    page.locator('.ft [data-a^="go|cal|"]').click()
    assert not page.locator('.appointment').count()
    click('bks')
    click('bkgo|c2')
    assert page.locator('.cal .c').count() == 42
    cell = page.locator(f'.cal [data-a="go|day|{day}"]')
    assert 'Personal' in page.locator('.bk').inner_text()
    assert cell.locator('.appointment span').all_inner_texts() == ['All day', 'Holiday', '08:30', 'Team <sync>']
    assert cell.locator('.more').inner_text() == '+1'
    for _ in range(2):
        assert cell.evaluate("""e => {
            const z=e.querySelector('svg').getBoundingClientRect();
            return z.height > 35 && e.scrollWidth <= e.clientWidth + 1 &&
                e.scrollHeight <= e.clientHeight + 1 &&
                [...e.querySelectorAll('.appointment')].every(a => a.getBoundingClientRect().bottom <= z.top+1);
        }""")
        click('calrail')
    zone = cell.locator('svg')
    zone.evaluate("""z => {
        for (const buttons of [0, 2]) {
            for (const type of ['pointerdown','pointermove','pointerup'])
                z.dispatchEvent(new PointerEvent(type, {bubbles:true, pointerId:77,
                    pointerType:'pen', buttons, pressure:.4}));
        }
    }""")
    assert not zone.locator('path').count() and not any(m.get('month') for m in meetings())
    rect = zone.bounding_box()
    page.mouse.move(rect['x'] + 10, rect['y'] + 10)
    page.mouse.down()
    page.mouse.move(rect['x'] + 38, rect['y'] + 18)
    page.mouse.up()
    page.reload()
    assert zone.locator('path').count() == 1 and cell.locator('.appointment').count() == 2
    cell.locator('.more').click()
    assert 'Late call' in page.locator('.col').inner_text()
    local, = [m for m in meetings() if m.get('month')]
    imported = next(m for m in meetings() if m.get('ev'))
    click('go|meet|' + imported['id'])
    assert not page.locator('[data-a^="calendarEditor|"]').count()
    page.locator('.eye button').click()
    click('go|meet|' + local['id'])
    assert page.evaluate('editors') == []
    before = meetings()
    editor = 'calendarEditor|' + local['id']
    field = page.locator('#calendarTitle')
    send = page.locator('[data-a="calendarSend"]')
    click(editor)
    assert send.is_disabled() and not page.evaluate('editors')
    row, = page.evaluate('titleReads[0][1]')
    assert row['k'] == 't' + local['id'] and row['b'] == 'c2' and row['l'] == [[local['e'][0]['p']]]
    click('popx')
    click(editor)
    page.evaluate("reply(0, 'Cancelled')")
    assert field.input_value() == '' and send.is_disabled()
    field.fill('Typing')
    page.evaluate("reply(1, 'Late result')")
    assert field.input_value() == 'Typing'
    click('popx')
    click(editor)
    page.evaluate("folio.calendarTitle(titleReads[2][0], 'unavailable')")
    assert not page.locator('#titleReading').count() and send.is_disabled()
    click('popx')
    click(editor)
    page.evaluate("reply(3, 'Tea & coffee')")
    assert field.input_value() == 'Tea & coffee' and not page.evaluate('editors')
    field.fill('   ')
    assert send.is_disabled()
    field.fill('Tea & coffee at noon')
    send.click()
    assert page.evaluate('editors') == [['Tea & coffee at noon', 1794441600000, 1794528000000, True]]
    page.evaluate('folio.sleep(); folio.wake()')
    assert meetings() == before and len(page.evaluate('editors')) == 1
    page.evaluate('folio.calendarEditorUnavailable()')
    assert 'Calendar editor unavailable' in page.locator('.pop').inner_text()
    click('popx')
    assert meetings() == before
    print('OK local editor only, cancelled return, unavailable editor and intact original')
    click('removeMeeting|' + local['id'])
    assert 'Minnis only' in page.locator('.pop').inner_text()
    click('popx')
    assert meetings() == before
    page.evaluate("""() => {
        window.granted = true;
        window.sources = ['1','2','3'].map(id => ({id,name:'Work',account:'demo'}));
        window.rows = [{d:JSON.parse(db.get('meta')).today, c:'1',k:'15',t:'Holiday',allDay:true,h:'',link:'live'}];
        window.removals = [];
        window.mode = 'series';
        Folio.prepareRemoval = key => JSON.stringify({title:'Holiday',name:'Work',account:'demo',mode});
        Folio.viewOccurrence = key => removals.push(['view',key]);
        Folio.removeCalendarEvent = key => { removals.push(['request',key]); return 'permission'; };
        Folio.finishRemoval = key => { removals.push(['finish',key]); return 'deleted'; };
    }""")
    click('go|cfg|')
    click('ag')
    click('popx')
    page.locator('.ft [data-a^="go|cal|"]').click()
    cell.locator('.appointment').first.click()
    remove = 'removeMeeting|' + next(m for m in meetings() if m.get('ev') == '15')['id']
    click(remove)
    assert 'only this occurrence' in page.locator('.pop').inner_text()
    click('confirmRemoval')
    assert page.evaluate('removals') == [['view', 'live']]
    page.evaluate("window.mode='delete'")
    click(remove)
    assert 'Attendees' in page.locator('.pop').inner_text()
    click('popx')
    assert len(page.evaluate('removals')) == 1
    click(remove)
    click('confirmRemoval')
    page.evaluate("folio.calendarPermission('live',false)")
    assert 'Access denied' in page.locator('.pop').inner_text()
    assert any(m.get('ev') == '15' for m in meetings())
    click('popx')
    click(remove)
    click('confirmRemoval')
    page.evaluate("folio.calendarPermission('live',true)")
    assert 'Check sync in Outlook' in page.locator('.pop').inner_text()
    assert not any(m.get('ev') == '15' for m in meetings())
    assert page.evaluate('removals')[-1] == ['finish','live']
    click('popx')
    cell.locator('[data-a="go|meet|' + local['id'] + '"]').click()
    click('removeMeeting|' + local['id'])
    click('confirmRemoval')
    assert not meetings()
    print('OK month selection, local cancel/delete, occurrence handoff, permission denial and success')
    print('OK multi-source Personal import, zero PC Sync, month previews, pen space, reload and overflow')
    assert not errors, errors
    print('OK permission, provider, empty list, selection, refresh, failure and restart')
    browser.close()
