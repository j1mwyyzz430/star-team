"""Exercise classroom video playback with a mocked roster."""
import functools
import threading
from http.server import ThreadingHTTPServer

from playwright.sync_api import sync_playwright

from browser_sync import Backend, QuietHandler, ROOT, click_manage, login


def check(browser, base, options, label):
    backend = Backend('', modern=True)
    template = backend.state['rosters']['p6'][0]
    backend.state['rosters']['p6'] = [
        {**template, 'id': 's1', 'name': '列車測試一'},
        {**template, 'id': 's2', 'name': '列車測試二'},
        {**template, 'id': 's3', 'name': '缺席測試', 'present': False},
        {**template, 'id': 's4', 'name': '鎖定測試', 'xp': 4000, 'mechaUnlocks': [], 'score': 2},
    ]
    variants = [('p4', 'm1-sonic', 5000, 2.2), ('p5', 'm1-emperor', 6400, 2.3)]
    for grade, skin, xp, _ in variants:
        backend.state['rosters'][grade] = [{**template, 'theme': skin, 'xp': xp}]
    context = browser.new_context(**options)
    context.route('https://script.google.com/**', backend.route)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base)
    login(page)

    idle = page.locator('#card-s1 video.mecha-card-idle')
    score = page.locator('#card-s1 video.mecha-card-score')
    page.wait_for_function("document.querySelector('#card-s1 .mecha-card-idle')?.currentTime > .25")
    assert idle.evaluate('v => v.muted && v.playsInline && v.loop && v.duration === 3')
    assert page.locator('#card-s4 video').count() == 0
    assert abs(score.evaluate('v => v.duration') - 1.9333) < .02

    button = page.locator('[data-add="s1"]')
    button.click()
    page.wait_for_function("document.querySelector('#card-s1 .mecha-card-score')?.currentTime > .35")
    score.evaluate('video => window.firstScoreVideo = video')
    button.click()
    button.press('Space')
    page.wait_for_function('!dirty && !saving')
    assert score.evaluate('v => v === window.firstScoreVideo && v.currentTime > .55')
    assert score.evaluate('v => getComputedStyle(v).pointerEvents') == 'none'
    assert page.evaluate('students[0].score') == 15
    assert not page.locator('#collection-overlay').is_visible()
    page.wait_for_function('firstScoreVideo.ended')
    assert idle.evaluate('v => !v.paused')

    page.locator('#all').click()
    page.wait_for_function("document.querySelector('#card-s1 .mecha-card-score.is-visible')")
    page.wait_for_function("document.querySelector('#card-s2 .mecha-card-score.is-visible')")
    assert page.locator('#card-s3 .mecha-card-score.is-visible').count() == 0
    assert page.locator('#card-s4 video').count() == 0
    page.wait_for_function('!dirty && !saving')
    assert [s['score'] for s in backend.state['rosters']['p6']] == [16, 13, 12, 3]
    assert [s['xp'] for s in backend.state['rosters']['p6']] == [6080, 6020, 6000, 4020]

    click_manage(page, '#motion')
    assert page.locator('#students video').count() == 0
    click_manage(page, '#motion')
    page.keyboard.press('Escape')
    idle.wait_for(state='attached')
    page.emulate_media(reduced_motion='reduce')
    idle.wait_for(state='detached')
    page.emulate_media(reduced_motion='no-preference')
    idle.wait_for(state='attached')

    page.locator('[data-tab="wardrobe"]').click()
    idle.wait_for(state='detached')
    page.locator('#skin-student').select_option('s4')
    page.locator('[data-collection="mecha"]').click()
    page.locator('[data-skin-preview="m1-rail"]').click()
    assert page.locator('#skin-equip').is_disabled()
    page.locator('#skin-preview-card .mecha-card-idle.is-visible').wait_for(state='attached')
    page.locator('#skin-demo').click()
    page.locator('#skin-preview-card .mecha-card-score.is-visible').wait_for(state='attached')
    assert page.evaluate('students[3].score') == 3
    page.locator('#skin-dialog .close').click()
    page.locator('#skin-preview-card video').first.wait_for(state='detached')

    page.locator('[data-tab="score"]').click()
    for grade, skin, _, duration in variants:
        page.locator('#grade-select').select_option(grade)
        idle.wait_for(state='attached')
        assert idle.evaluate('v => v.src').endswith(f'/{skin}-idle.mp4')
        assert score.evaluate('v => v.src').endswith(f'/{skin}-score.mp4')
        page.wait_for_function("document.querySelector('#card-s1 .mecha-card-idle')?.currentTime > .2")
        button.click()
        page.wait_for_function("document.querySelector('#card-s1 .mecha-card-score.is-visible')?.currentTime > .3")
        assert abs(score.evaluate('v => v.duration') - duration) < .02
        page.wait_for_function("document.querySelector('#card-s1 .mecha-card-score')?.ended")
        assert idle.evaluate('v => !v.paused')
        page.wait_for_function('!dirty && !saving')
        assert backend.state['rosters'][grade][0]['score'] == 13

    # An unavailable clip still leaves the original art and scoring usable.
    page.locator('[data-tab="wardrobe"]').click()
    context.route('**/skins/motion/*.mp4', lambda route: route.fulfill(status=404))
    page.locator('#grade-select').select_option('p6')
    page.locator('[data-tab="score"]').click()
    page.wait_for_function("document.querySelector('#card-s1 .mecha-card-idle')?.error")
    assert page.locator('#card-s1 .skin-art').is_visible()
    button.click()
    assert page.evaluate('students[0].score') == 17
    assert page.locator('#card-s1 .mecha-card-score.is-visible').count() == 0
    assert not errors, errors
    context.close()
    print(f'PASS {label}: all three mecha, repeat scoring, saved results, class awards, wardrobe, reduced motion and missing media')


def check_beasts(browser, base, options, label):
    backend = Backend('', modern=True)
    template = backend.state['rosters']['p6'][0]
    skins = ['t0-inferno', 't0-rainbow', 't0-lunar', 't0-genesis', 't0-glacier']
    # Lv.120 starts at 5171 XP. The first student reaches it on the next +1.
    backend.state['rosters']['p6'] = [
        {**template, 'id': f's{i + 1}', 'theme': skin, 'xp': 5170 if i == 0 else 5171}
        for i, skin in enumerate(skins)
    ]
    context = browser.new_context(**options)
    context.route('https://script.google.com/**', backend.route)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base)
    login(page)
    assert page.locator('#card-s1 video').count() == 0
    assert page.locator('#card-s1 .skin-art').is_visible()
    page.locator('[data-add="s1"]').click()
    assert page.locator('#card-s1 .level-badge').text_content() == 'Lv.120'
    assert page.locator('#card-s1 .collection-inline-award i').count() == 6
    for i, skin in enumerate(skins[:4], 1):
        card = page.locator(f'#card-s{i}')
        card.scroll_into_view_if_needed()
        idle = card.locator('.beast-card-motion .mecha-card-idle.is-visible')
        idle.wait_for(state='attached')
        assert idle.evaluate('v => v.duration === 3 && v.muted && v.loop && v.playsInline')
        assert idle.evaluate('v => v.src').endswith(f'/{skin}-idle.mp4')
        assert idle.evaluate('v => getComputedStyle(v).objectPosition') == '100% 0%'
        assert card.locator('.mecha-card-score').count() == 0
    assert page.locator('#card-s5 video').count() == 0
    page.locator('[data-tab="wardrobe"]').click()
    page.locator('[data-collection="motion"]').click()
    assert page.locator('#skin-grid [data-skin-preview]').count() == 4
    assert '待機動畫已解鎖' in page.locator('#collection-summary').text_content()
    assert not errors, errors
    context.close()
    print(f'PASS {label}: all four Lv.120 beast clips, right framing, static fallback and dynamic collection')


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path='/usr/bin/chromium', headless=True,
                                                args=['--no-sandbox', '--disable-dev-shm-usage'])
            base = f'http://127.0.0.1:{server.server_port}/'
            desktop = {'viewport': {'width': 1280, 'height': 822}}
            check(browser, base, desktop, 'desktop')
            check_beasts(browser, base, desktop, 'desktop')
            ipad = dict(playwright.devices['iPad (gen 7)'])
            ipad.pop('default_browser_type')
            check(browser, base, ipad, 'iPad Chromium')
            check_beasts(browser, base, ipad, 'iPad Chromium')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
