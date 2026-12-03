# Sert les fichiers du projet DANS le navigateur de test (interception Playwright), sans ouvrir de port.
import os, mimetypes
ROOT = '/home/claude/art'
async def attach(page):
    async def handler(route):
        url = route.request.url
        path = url.split('localhost:9931', 1)[1].split('?', 1)[0] if 'localhost:9931' in url else None
        if path is None: return await route.continue_()
        fp = os.path.normpath(os.path.join(ROOT, path.lstrip('/') or 'index.html'))
        if not fp.startswith(ROOT) or not os.path.isfile(fp): return await route.fulfill(status=404, body='')
        ct = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
        with open(fp, 'rb') as f: await route.fulfill(status=200, body=f.read(), headers={'content-type': ct})
    await page.route('http://localhost:9931/**', handler)
