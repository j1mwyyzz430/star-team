"""Test card draws and media with synthetic classroom data and a mocked cloud."""
import functools
import threading
from http.server import ThreadingHTTPServer

from playwright.sync_api import sync_playwright

from browser_sync import Backend, QuietHandler, ROOT, click_manage, login


MOTION_CARDS = ('melody-3', 'chiikawa-1', 'jojo-1', 'gojo-5', 'sawako-3', 'naruto-1')


class LostReply:
    """The server saved successfully, but the response failed to reach the browser."""

    def __init__(self, route):
        self.route = route
        self.request = route.request

    def fulfill(self, **kwargs):
        self.route.abort('failed')


class PoolBackend(Backend):
    def __init__(self):
        super().__init__('', modern=True)
        self.drop_next_save = False
        self.draw_attempts = []

    def route(self, route):
        request = route.request.post_data_json
        if request['method'] == 'saveState':
            self.draw_attempts.append(request['arg']['opId'])
            if self.drop_next_save:
                self.drop_next_save = False
                route = LostReply(route)
        super().route(route)


def wait_for_video(page, selector):
    page.wait_for_function(
        "(selector) => { const v = document.querySelector(selector); return v && !v.paused && v.currentTime > .12; }",
        arg=selector,
    )
    assert page.locator(selector).evaluate('v => v.muted && v.loop && v.playsInline && v.duration >= 3 && v.duration <= 11')


def check_previews(page, expected_name):
    for i, motion_card in enumerate(MOTION_CARDS):
        page.locator(f'[data-pool-index="{i}"]').click()
        pool = page.locator('#pool-hero')
        pool.scroll_into_view_if_needed()
        wait_for_video(page, '#pool-cover-motion')
        assert page.locator('#pool-cover-motion').get_attribute('src').endswith(motion_card + '-idle.mp4')
        assert page.locator('.pool-item').count() == 15
        assert page.locator('.pool-item.rank-2 small').inner_text().startswith('SSSR · ')
        assert page.locator('.pool-item.rank-1').count() >= 6
        assert page.locator('.pool-item.rank-0').count() >= 5

        for button in page.locator('.pool-item-details [data-pool-preview]').all():
            card_id = button.get_attribute('data-pool-preview')
            button.click()
            card = page.locator('#pool-preview-card')
            assert card.locator('.student-name').inner_text() == expected_name
            assert card.locator('.add-student').is_disabled() and card.locator('.deduct').is_disabled()
            assert card.locator('.skin-art image').get_attribute('href').endswith(card_id + '.webp')
            if card_id == motion_card:
                wait_for_video(page, '#pool-preview-card video')
                assert page.locator('#pool-cover-motion').evaluate('v => v.paused')
            else:
                assert card.locator('video').count() == 0
            page.locator('#pool-preview [data-close]').click()
            page.locator('#pool-preview').wait_for(state='hidden')


def check_editor(page, backend):
    page.reload()
    page.wait_for_function('loaded && !loading')
    editor = page.locator('#edit-dialog')
    edit = page.locator('#card-s2 .edit')
    edit.click()
    assert editor.get_by_text('已收藏的主題卡', exact=True).is_visible()
    assert editor.locator('[data-equip-draft="jojo-1"]').count() == 0
    collected = editor.locator('[data-equip-draft="chiikawa-1"]')
    assert collected.is_enabled() and '吉伊卡哇' in collected.inner_text()
    assert collected.locator('.skin-art image').get_attribute('href').endswith('chiikawa-1.webp')
    collected.click()
    assert collected.get_attribute('aria-pressed') == 'true'
    assert '吉伊卡哇' in editor.locator('#level-explain').inner_text()
    assert backend.state['rosters']['p6'][1]['theme'] == 'm1-rail'
    editor.locator('#edit-save').click()
    page.wait_for_function('!dirty && !saving')
    saved = backend.state['rosters']['p6'][1]
    assert (saved['score'], saved['xp'], saved['theme'], saved['poolEquipped']) == (57, 6000, 'default', 'chiikawa-1')
    assert saved['mechaUnlocks'] == ['m1-rail']
    assert page.locator('#card-s2 .skin-art image').get_attribute('href').endswith('chiikawa-1.webp')

    edit.click()
    assert collected.get_attribute('aria-pressed') == 'true'
    editor.locator('#edit-name').fill('學生編輯測試')
    editor.locator('#edit-save').click()
    page.wait_for_function('!dirty && !saving')
    assert backend.state['rosters']['p6'][1]['poolEquipped'] == 'chiikawa-1'

    edit.click()
    editor.locator('[data-equip-draft="t0-inferno"]').click()
    editor.locator('#edit-save').click()
    page.wait_for_function('!dirty && !saving')
    saved = backend.state['rosters']['p6'][1]
    assert saved['theme'] == 't0-inferno' and 'poolEquipped' not in saved
    assert (saved['score'], saved['xp'], saved['poolCards']) == (57, 6000, ['chiikawa-5', 'chiikawa-1'])


def check(browser, base, viewport, touch=False):
    backend = PoolBackend()
    first = backend.state['rosters']['p6'][0]
    first.update(score=30, name='測試學生')
    backend.state['rosters']['p6'] += [
        {**first, 'id': 's2', 'score': 67, 'name': '彩色星星測試', 'poolCards': ['chiikawa-5']},
        {**first, 'id': 's3', 'score': 9},
        {**first, 'id': 's4', 'present': False},
    ]
    backend.state['extras']['classroom'] = {'p4': {'starsPerRainbow': 10, 'groups': []}}
    context = browser.new_context(viewport=viewport, has_touch=touch)
    context.route('https://script.google.com/**', backend.route)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base)
    login(page)
    page.locator('[data-tab="pools"]').click()
    if not touch:
        check_previews(page, first['name'])
    else:
        page.locator('#pool-hero').evaluate("""hero => {
          for (const [type,x] of [['touchstart',220],['touchend',66]]) {
            const point = new Touch({identifier:1,target:hero,clientX:x,clientY:50});
            hero.dispatchEvent(new TouchEvent(type,{touches:[point],changedTouches:[point]}));
          }
        }""")
        assert 'Chiikawa' in page.locator('#pool-name').inner_text()

    page.locator('[data-pool-index="2"]').click()
    page.locator('#pool-draw').click()
    assert '退回 2 顆' in page.locator('#pool-message').inner_text()
    assert page.locator('#pool-dialog').bounding_box()['width'] >= viewport['width'] * .9
    page.locator('#pool-close').click()
    assert first['score'] == 30 and not backend.draw_attempts

    backend.drop_next_save = True
    page.evaluate('Math.random = () => 0')
    page.locator('#pool-draw').click()
    page.locator('#pool-confirm').click()
    page.locator('#pool-dialog[data-phase="opening"]').wait_for()
    assert 'gacha-sssr.mp4' in (page.locator('#pool-gacha-video').get_attribute('data-source') or '')
    assert page.locator('#pool-gacha-video').evaluate('v => v.muted === true')
    page.wait_for_function('syncError')
    page.locator('#pool-skip-cinema').click()
    page.locator('#pool-dialog[data-phase="retry"]').wait_for()
    assert backend.state['rosters']['p6'][0]['score'] == 20
    page.locator('#pool-confirm').click()
    page.locator('#pool-dialog[data-phase="opening"]').wait_for()
    if touch:
        page.locator('#pool-skip-cinema').click()
    else:
        page.wait_for_function("() => ($('#pool-gacha-video').getAttribute('data-source') || '').includes('jojo-1-ultimate.mp4')", timeout=9000)
    page.locator('#pool-dialog[data-phase="result"]').wait_for(timeout=12000)
    assert backend.draw_attempts[0] == backend.draw_attempts[1]
    assert 'SSSR · 動態名片' == page.locator('#pool-result-rank').inner_text()
    wait_for_video(page, '#pool-prize-motion')
    page.locator('#pool-confirm').click()
    page.wait_for_function('!dirty && !saving')
    saved = backend.state['rosters']['p6'][0]
    assert (saved['score'], saved['xp'], saved['poolCards'], saved['poolEquipped']) == (20, 6000, ['jojo-1'], 'jojo-1')

    page.reload()
    page.wait_for_function('loaded && !loading')
    card = page.locator('#card-s1')
    card.scroll_into_view_if_needed()
    wait_for_video(page, '#card-s1 video')
    assert card.locator('[aria-label="大星星 2 顆"]').count() == 1
    assert card.locator('[aria-label="彩色超級星星 0 顆"]').count() == 1
    click_manage(page, '#motion')
    assert card.locator('video').count() == 0
    click_manage(page, '#motion')
    page.keyboard.press('Escape')

    page.locator('[data-tab="pools"]').click()
    page.locator('[data-pool-index="1"]').click()
    page.locator('#pool-student').select_option('s2')
    assert '吉伊卡哇' in page.locator('.pool-item.rank-2 strong').inner_text()
    assert page.locator('.pool-item.rank-0:has-text("海獺") small').inner_text() == 'SR · 已收藏'
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('Math.random = () => 0')
    page.locator('#pool-draw').click()
    page.locator('#pool-stage').click()
    page.locator('#pool-dialog[data-phase="result"]').wait_for()
    assert page.locator('#pool-prize-motion').evaluate('v => v.paused')
    assert page.locator('#pool-prize').is_visible()
    page.locator('#pool-close').click()
    saved = backend.state['rosters']['p6'][1]
    assert (saved['score'], saved['xp'], saved['poolCards']) == (57, 6000, ['chiikawa-5', 'chiikawa-1'])
    assert '大星星 2 顆 · 彩色星星 1 顆' in page.locator('#pool-wallet').inner_text()
    check_editor(page, backend)
    page.locator('[data-tab="pools"]').click()
    page.locator('[data-pool-index="1"]').click()
    page.locator('#pool-student').select_option('s2')
    page.locator('[data-pool-equip="chiikawa-5"]').click()
    page.wait_for_function('!dirty && !saving')
    saved = backend.state['rosters']['p6'][1]
    assert saved['score'] == 57 and saved['poolEquipped'] == 'chiikawa-5'
    for student_id in ['s3', 's4']:
        page.locator('#pool-student').select_option(student_id)
        assert page.locator('#pool-draw').is_disabled()
    page.locator('#grade-select').select_option('p4')
    assert page.locator('#pool-draw').is_disabled()
    assert '沒有大星星' in page.locator('#pool-hint').inner_text()
    assert not errors, errors
    context.close()
    print(f"PASS {viewport['width']}px: card draws, reload, student-editor equip and return to beast skins", flush=True)


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
            base = f'http://127.0.0.1:{server.server_port}/'
            check(browser, base, {'width': 1280, 'height': 820})
            check(browser, base, {'width': 390, 'height': 844}, touch=True)
    finally:
        server.shutdown()
        server.server_close()
