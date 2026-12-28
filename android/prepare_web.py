"""Copies the phone web app into the Android package and applies the Android-only changes.

Every change must match exactly once, so a change in the app stops the build instead of being lost.
"""
import json
import pathlib
import re
import shutil

here = pathlib.Path(__file__).resolve().parent
site = here.parent
out = here / 'app/src/main/assets/www'

html = (site / 'index.html').read_text(encoding='utf-8')


def swap(pattern, new, flags=0):
    global html
    html, count = re.subn(pattern, lambda _: new, html, flags=flags)
    if count != 1:
        raise SystemExit(f'expected one match, found {count}: {pattern[:70]}')


# No service worker, web manifest or web icons: the files are already on the device.
swap(r'<link rel="manifest"[^>]*>\n', '<script src="android.js"></script>\n')
swap(r'<link rel="icon"[^>]*>\n', '')
swap(r'<link rel="apple-touch-icon"[^>]*>\n', '')

# Voice entry needs speech recognition, which a WebView does not have.
swap(r"  <div class=\"opt\">\$\{sw\('voice',.*?\)\}</div>\n", '')

# Google Play asks for the privacy policy inside the app.
policy = json.loads((here / 'web/privacy.json').read_text(encoding='utf-8'))
blocks = ''.join(
    f'<details class="help" data-noi18n ${{window.LANG{test}?\'\':\'hidden\'}}><summary>🔒 {p["title"]}</summary>'
    + ''.join(f'<p><b>{h}</b><br>{t}</p>' if h else f'<p>{t}</p>' for h, t in p['body'])
    + '</details>\n'
    for p, test in ((policy['el'], "!=='en'&&window.LANG!=='fr'"), (policy['en'], "==='en'"), (policy['fr'], "==='fr'")))
swap(r'(?=  <p class="note" style="text-align:center;margin-top:28px">My Basket Court)', '  ' + blocks)

shutil.rmtree(out, ignore_errors=True)
out.mkdir(parents=True)
(out / 'index.html').write_text(html, encoding='utf-8')
shutil.copy(here / 'web/android.js', out)
shutil.copy(site / 'fonts.css', out)
shutil.copytree(site / 'fonts', out / 'fonts')
