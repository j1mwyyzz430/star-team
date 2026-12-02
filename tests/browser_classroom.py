"""Synthetic-only per-class currency, manual teams, private seating import and persistence."""
import copy
import functools
import json
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from browser_sync import Backend, QuietHandler, ROOT, login, snapshot


def saved(page):
    page.wait_for_function('loaded && !dirty && !saving && !loading')


def change_rate(page, rate):
    page.locator('#settings').click()
    page.locator('#class-star-rate').fill(str(rate))
    page.locator('#class-rate-form button').click()
    saved(page)


def main():
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietHandler,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    errors=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
            for ipad in [False,True]:
                options=dict(p.devices['iPad (gen 7)']) if ipad else {'viewport':{'width':1280,'height':960}}
                options.pop('default_browser_type',None)
                ctx=browser.new_context(**options,reduced_motion='reduce',accept_downloads=True)
                backend=Backend('',modern=True)
                template=backend.state['rosters']['p6'][0]
                backend.state['rosters']['p6']=[{**template,'id':f's{i}','name':f'測試學生{i}','score':9 if i<4 else 999999,'xp':100,'theme':'default','present':i!=3} for i in range(1,5)]
                backend.state['rosters']['p5'][0]['score']=90
                backend.state['extras']['classNames']={'p6':'4B'}
                ctx.route('https://script.google.com/**',backend.route)
                page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
                page.goto(f'http://127.0.0.1:{server.server_port}/');login(page)
                assert page.evaluate('starsPerRainbow()')==10
                assert '10 顆小星星' in page.locator('#star-legend').inner_text()
                assert page.evaluate('students[0].score')==9
                assert backend.calls.count('saveState')==0
                # Manual teams: assign all four; absence and cap stay in the group but do not score.
                page.locator('[data-tab=group]').click();page.locator('#manage-fixed-groups').click()
                page.locator('#new-fixed-group').click();page.locator('[data-group-name="0"]').fill('第一行')
                group_id=page.evaluate('fixedDraft[0].id')
                for i in range(1,5):page.locator(f'[data-assign-student="s{i}"]').select_option(group_id)
                page.locator('#save-fixed-groups').click();saved(page)
                assert page.evaluate('fixedGroups()[0].studentIds')==['s1','s2','s3','s4']
                page.locator('[data-fixed-add]').click();saved(page)
                assert page.evaluate('students.map(s=>s.score)')==[10,10,9,999999]
                assert page.evaluate('students.map(s=>s.xp)')==[160,160,100,100]
                page.locator('[data-fixed-add]').click();page.locator('[data-fixed-add]').click();saved(page)
                assert page.evaluate('students.map(s=>s.score)')==[12,12,9,999999]
                page.locator('[data-tab=score]').click();page.locator('#undo').click();saved(page)
                assert page.evaluate('students.map(s=>s.score)')==[11,11,9,999999]
                # Rule edit recalculates balance but never XP or raw scores.
                original=copy.deepcopy(page.evaluate('rosters'))
                change_rate(page,7)
                assert page.evaluate('rosters')==original
                assert page.evaluate('starsPerRainbow()')==7
                assert '顆換彩色星星' in page.locator('#card-s1 .progress-copy').inner_text()
                # Redeem from another class while viewing 4B: 30 paid, not 7.
                page.locator('[data-tab=shop]').click();page.locator('[data-gift-student="p5:s1"]').click()
                page.locator('[data-redeem]').first.click();saved(page)
                assert page.evaluate('rosters.p5[0].score')==60
                assert page.evaluate('extras.receipts.at(-1).smallCost')==30
                assert page.evaluate('rosters.p6[0].score')==11
                # 4B purchase snapshots 7; changing to 10 before refund still returns exactly 7.
                page.locator('[data-gift-student="p6:s1"]').click();page.locator('[data-redeem]').first.click();saved(page)
                assert page.evaluate('rosters.p6[0].score')==4
                receipt=page.evaluate('extras.receipts.at(-1)');assert receipt['smallCost']==7 and receipt['exchangeRate']==7
                change_rate(page,10)
                page.locator(f'[data-refund="{receipt["id"]}"]').click();saved(page)
                assert page.evaluate('rosters.p6[0].score')==11
                assert page.evaluate('rosters.p6[0].xp')==original['p6'][0]['xp']
                # The draw path uses the same per-class charge and preserves XP.
                page.locator('#gift-draw').click();saved(page)
                assert page.evaluate('rosters.p6[0].score')==1
                assert page.evaluate('extras.receipts.at(-1).smallCost')==10
                draw_receipt=page.evaluate('extras.receipts.at(-1).id')
                page.locator('#summon-skip').click();page.locator('#summon-close').click()
                page.locator(f'[data-refund="{draw_receipt}"]').click();saved(page)
                assert page.evaluate('rosters.p6[0].score')==11
                assert page.evaluate('rosters.p6[0].xp')==original['p6'][0]['xp']
                # Reload and a separate device obtain the same saved group/rate.
                page.reload();page.wait_for_function('loaded && !loading')
                assert page.evaluate('fixedGroups()[0].id')==group_id
                other_ctx=browser.new_context(reduced_motion='reduce');other_ctx.route('https://script.google.com/**',backend.route)
                other=other_ctx.new_page();other.goto(f'http://127.0.0.1:{server.server_port}/');login(other)
                assert snapshot(other)==snapshot(page);other_ctx.close()
                # Rename preserves permanent member IDs and keeps the explicit rule.
                page.locator('[data-edit="0"]').click();page.locator('#edit-name').fill('改名學生');page.locator('#edit-save').click();saved(page)
                assert page.evaluate('fixedGroups()[0].studentIds[0]')=='s1'
                # Private import: no approximate guessing, duplicates blocked, all selection reviewable.
                preset={'format':'star-team-seating-v1','className':'4B','starsPerRainbow':10,'groups':[{'name':'座位甲','members':['未配對姓名','測試學生2']},{'name':'座位乙','members':['測試學生3']}]}
                page.locator('[data-tab=group]').click()
                before=snapshot(page)
                page.locator('#seating-file').set_input_files({'name':'fixture-seats.json','mimeType':'application/json','buffer':json.dumps(preset).encode()})
                assert page.locator('#apply-seating').is_disabled()
                page.locator('[data-seat-group="0"][data-seat-member="0"]').select_option('s2')
                assert page.locator('#apply-seating').is_disabled()
                page.locator('[data-seat-group="0"][data-seat-member="0"]').select_option('s1')
                assert page.locator('#apply-seating').is_enabled()
                assert snapshot(page)==before
                page.locator('#apply-seating').click();saved(page)
                assert page.evaluate('fixedGroups().map(g=>g.studentIds)')==[['s1','s2'],['s3']]
                assert page.evaluate('rosters')==before['rosters']
                # Student deletion removes only their group membership. Undo restores both together.
                page.locator('[data-tab=score]').click();page.locator('#delete-students').click()
                page.locator('#delete-student-list input[value="s2"]').check();page.locator('#delete-selected').click();saved(page)
                assert page.evaluate('fixedGroups()[0].studentIds')==['s1']
                page.locator('#undo').click();saved(page);assert page.evaluate('fixedGroups()[0].studentIds')==['s1','s2']
                # Normal backup includes class rules and fixed members.
                page.locator('#settings').click()
                with page.expect_download() as download:page.locator('#export').click()
                exported=json.loads(open(download.value.path()).read())
                assert exported['extras']['classroom']==page.evaluate('extras.classroom')
                page.locator('#settings-dialog [data-close]').click()
                # Narrow-screen dialogs and scoring controls remain within the viewport.
                page.locator('[data-tab=group]').click();page.locator('#manage-fixed-groups').click()
                rect=page.locator('#fixed-groups-dialog').bounding_box();width=page.evaluate('innerWidth')
                assert rect['x']>=0 and rect['x']+rect['width']<=width+1
                page.screenshot(path='/tmp/classroom-'+('ipad' if ipad else 'desktop')+'.png')
                page.locator('#fixed-groups-dialog [data-classroom-close]').click()
                assert not errors,errors
                ctx.close();print('PASS', 'iPad' if ipad else 'desktop', 'rates, cross-class purchase, exact refund, manual groups, batch+undo, sync, private import, delete+undo and backup')
            browser.close()
    finally:server.shutdown()

if __name__=='__main__':main()
