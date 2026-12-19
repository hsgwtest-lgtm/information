# コマンドに使う等幅フォント（JetBrains Mono）から、英数字と記号だけを抜き出す
#   python3 git-lab/tools/build-mono.py <@fontsource の場所>      先に：npm i @fontsource/jetbrains-mono ／ pip install fonttools brotli
#   「--」や「->」が1つの形につながると、打つ文字が分からなくなるので、合字は入れない
import os, shutil, sys
from fontTools import subset
from fontTools.ttLib import TTFont
src, out = sys.argv[1] + '/jetbrains-mono', os.path.join(os.path.dirname(__file__), '..', 'fonts')
for w in (400, 700):
    f = TTFont(f'{src}/files/jetbrains-mono-latin-{w}-normal.woff2'); o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True; o.name_IDs = ['*']; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'STAT', 'DSIG', 'meta']
    s = subset.Subsetter(o); s.populate(unicodes=list(range(0x20, 0x7f))); s.subset(f); f.flavor = 'woff2'; p = f'{out}/jetbrains-mono-{w}.woff2'; f.save(p); print(p, os.path.getsize(p))
shutil.copy(f'{src}/LICENSE', f'{out}/LICENSE-JetBrains-Mono.txt')
