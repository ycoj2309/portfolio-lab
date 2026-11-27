"""Build portfolio_v2.html: template + data blocks extracted from the 3D station file (single source of facts)."""
import re, json, sys, pathlib
ROOT = pathlib.Path(r'C:\Users\jahdi\Downloads\Portfolio')
HERE = pathlib.Path(__file__).parent
src = (ROOT / 'kinvi_kcss_portfolio.html').read_text(encoding='utf-8')

def block(name):
    i = src.index(f'const {name} = ')
    j = i + len(f'const {name} = ')
    opener = src[j]; closer = {'{': '}', '[': ']'}[opener]
    depth, k, q = 0, j, None
    while True:
        c = src[k]
        if q:
            if c == '\\': k += 2; continue
            if c == q: q = None
        elif src.startswith('/*', k):
            k = src.index('*/', k) + 2; continue
        elif c in '\'"`': q = c
        elif c == opener: depth += 1
        elif c == closer:
            depth -= 1
            if depth == 0: return src[i:k + 1] + ';'
        k += 1

parts = ['const ASSETS = { galleries: {} };']
g0 = src.index('if (!ASSETS.galleries) ASSETS.galleries = {};')
g1 = src.index('/* Preload logos')
parts.append(src[g0:g1].strip())
for n in ['PROJECTS', 'MODULE_DETAILS', 'STORIES', 'PATH_STEPS', 'CONTACTS', 'SKILL_EXTRA']:
    parts.append(block(n))
sk = block('SKILL_RINGS')
sk = re.sub(r'\n\s*/\*[^\n]*\*/', '', sk)
sk = re.sub(r'\n\s*geomFactory:[^\n]*', '', sk)
parts.append(sk)
a = re.search(r'<script id="assets-data" type="application/json">(.*?)</script>', src, re.S)
logos = json.loads(a.group(1))['logos']
# logos du dossier logos/ pour les compétences qui n'en avaient pas
EXTRA = {'SQL': 'logos/SQL%20logo.webp', 'Tableau': 'logos/image%20tableau%20logo.jpeg', 'APIFY': 'logos/Apify_Logo.svg.png', 'Figma': 'logos/figma.svg', 'Lovable': 'logos/lovable.png', 'NumPy': 'logos/numpy.svg', 'Hugging Face': 'logos/huggingface.svg', 'v0': 'logos/v0.svg', 'Vercel': 'logos/vercel.svg', 'Replit': 'logos/replit.svg',
         'Excel VBA': 'logos/Microsoft_Office_Excel_(2025%E2%80%93present).svg.png', 'Power Query': 'logos/power%20query.jpg', 'MySQL': 'logos/mysql.svg',
         'Google Sheets': 'logos/Gsheets.png', 'Google Analytics': 'logos/googleanalytics.svg', 'Dataiku': 'logos/dataiku.svg',
         'Power Automate': 'logos/powerautomate.svg', 'Zapier': 'logos/zapier.svg', 'ChatGPT': 'logos/ChatGPT_OpenAI.png', 'ElevenLabs': 'logos/elevenlabs.svg',
         'Bolt': 'logos/bolt.png', 'Notion': 'logos/notion.svg', 'Airtable': 'logos/Airtable_Logo.svg.png', 'HubSpot': 'logos/hubspot.svg',
         'CARL Source': 'logos/carl%20source.png', 'SAP': 'logos/sap.svg', 'SolidWorks': 'logos/solidworks.png', 'CATIA': 'logos/catia.png',
         'Arduino': 'logos/arduino%20uno.png', 'C/C++': 'logos/C++.png', 'Matlab': 'logos/matlab.jpg', '5S': 'logos/5S.jpg'}
for k, v in EXTRA.items():
    logos.setdefault(k, v)
parts.append('const LOGOS = ' + json.dumps(logos) + ';')
data = '\n'.join(parts)

tpl = (HERE / 'template.html').read_text(encoding='utf-8')
assert '/*@@DATA@@*/' in tpl
import datetime
out = tpl.replace('/*@@DATA@@*/', data).replace('@@BUILD_DATE@@', datetime.date.today().strftime('%d.%m.%Y'))
(ROOT / 'portfolio_v2.html').write_text(out, encoding='utf-8')
print('ok', len(out))
