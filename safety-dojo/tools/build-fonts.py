# 画面に出る文字だけを集めて、フォントを小さくする
#   python3 tools/build-fonts.py <アプリのフォルダ> <@fontsource の場所>
#   必要なもの：pip install fonttools brotli ／ npm i @fontsource/line-seed-jp @fontsource/yuji-boku
import glob, os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont

app, root = sys.argv[1], sys.argv[2]
read = lambda f: open(f, encoding='utf-8').read()
src = [read(f) for f in glob.glob(app + '/js/*.js') + [app + '/css/app.css', app + '/index.html']]
used = {ord(c) for t in src for c in t if ord(c) > 0x7e}
base = {c for a, b in [(0x20, 0x7f), (0xa0, 0x100), (0x3000, 0x3020), (0x3041, 0x3097), (0x309b, 0x309f), (0x30a0, 0x3100), (0xff01, 0xff5f)] for c in range(a, b)}
# 表には、使う人が自由に文字を書く。細い字は、JIS第1水準の漢字まで入れておく
level1 = {ord(bytes([0xa0 + r, 0xa0 + c]).decode('euc_jp', 'ignore') or ' ') for r in range(16, 48) for c in range(1, 95)}
# 筆の字は、看板・木札・章の名前・合格の印だけ
names = ''.join(re.findall(r"\{ n: \d+, t: '([^']+)'", ''.join(src)))
brush = {ord(c) for c in '安全道場第一指差呼称合格済 一二三四五六七八九十' + names}

for pkg, w, want in [('line-seed-jp', 400, used | base | level1), ('line-seed-jp', 800, used | base), ('yuji-boku', 400, brush)]:
    font = TTFont(f'{root}/{pkg}/files/{pkg}-japanese-{w}-normal.woff2'); have = set(font.getBestCmap())
    o = subset.Options(); o.layout_features = []; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'BASE', 'STAT', 'DSIG', 'meta'] + ([] if pkg == 'yuji-boku' else ['vhea', 'vmtx', 'VORG']);   # 筆の字は縦書きに使うので、縦の寸法を残す
    o.hinting = False; o.notdef_outline = True; o.name_IDs = ['*']; o.flavor = 'woff2'
    s = subset.Subsetter(o); s.populate(unicodes=want & have); s.subset(font); font.flavor = 'woff2'; p = f'{app}/fonts/{pkg}-{w}.woff2'; font.save(p)
    n = set(TTFont(p).getBestCmap()); print(f'{pkg}-{w}: {len(n)}文字 {os.path.getsize(p) // 1024}KB ／ フォントにない文字: ' + ''.join(map(chr, sorted((used if pkg != "yuji-boku" else brush) - n))))
