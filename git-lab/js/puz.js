/* 実習の問題。set：はじめの状態、cond：合格の条件、ans：手本の手順（tools/check.mjs が、全問を実際に解いて確かめる）
   条件の関数が見る W：me（手もと）、hub（GitHub）、c（この実習の記録：h 打ったコマンド、ans 選んだ答え、s はじめの名札） */
(function (G) {
'use strict';
const Z = G.GIT, S = G.SH, RO = G.ROBO, SC = G.SCENE, { START: B, F, LINK } = SC, { H, TG } = S, URL0 = 'https://github.com/robo-team/robo.git';
/* ---- 条件でよく使う物さし ---- */
const at = (W, r) => S.rev(W.me, r), hat = (W, b) => W.hub && W.hub.refs[H + (b || 'main')], L = (W, r) => { const h = at(W, r || 'HEAD'); return h ? RO.look(G.HUB.files(W.me, h)) : { has: {}, more: [] }; }, HL = (W, b) => { const h = hat(W, b); return h ? RO.look(G.HUB.files(W.hub, h)) : { has: {}, more: [] }; };
const all = (R, h) => (h ? [...Z.anc(R, h)] : []), cnt = (W, r) => all(W.me, at(W, r || 'HEAD')).length, st = W => S.state(W.me), clean = W => st(W).clean && !W.me.st, tidy = W => !st(W).dirty && !W.me.st, txt = (W, r, f) => G.HUB.files(W.me, at(W, r))[f], old = (W, b) => W.c.s[H + b], did = (W, re) => W.c.h.some(l => re.test(l)), line = (R, h) => all(R, h).every(k => R.db[k].p.length < 2), cur = W => S.br(W.me), fl = (W, r) => G.HUB.files(W.me, at(W, r)), pr = (W, n) => W.hub.prs.find(p => p.n === n) || {}, subj = (R, h) => all(R, h).map(k => S.subj(R.db[k].m)), par = (W, r) => W.me.db[at(W, r)].p, one = (W, h) => { const k = W.me.db[h]; return S.stat(W.me, Z.treeOf(W.me, k.p[0]), Z.treeOf(W.me, h)).length === 1; };
const P = [], q = (id, title, o) => P.push(Object.assign({ id, title, n: +id.split('-')[0], cmd: [], hint: [] }, o));
const basic = ['status', 'diff', 'add', 'commit'], WF = ['name: 点検', 'on: [push, pull_request]', 'jobs:', '  test:', '    runs-on: ubuntu-latest', '    steps:', '      - uses: actions/checkout@v6', '      - run: sh test.sh'].join('\\n'), TS = '# 設定の値が正しいかを、1つずつ調べる\\n# まちがいがあれば、失敗（赤）で終わる';
const CION = [`w test.sh ${TS}`, `w .github/workflows/test.yml ${WF}`, 'git add .', 'git commit -m "自動検査を付けた"'];

/* ================= 入門1：Gitって何？ ================= */
q('1-1', 'いまの姿を記録する', {
  task: 'ロボットの色を、青から**赤**に変えました。この姿を、棚に記録してください。', set: [...B.顔, 'e からだ=赤'], cmd: ['add', 'commit'],
  cond: [['赤い姿が、棚に並んでいる', W => L(W).body === '赤' && cnt(W) > 2], ['書きかけが残っていない', clean]],
  hint: ['まず `git add` で、変えたファイルを右の丸い台（ステージ）に乗せます。', '次に `git commit` で記録します。`-m` のあとのメモは、候補から選べます。'], ans: ['git add color.txt', 'git commit -m "からだを赤にした"'],
  why: '記録を1つ残すことを、**コミット**といいます。赤い姿がガラスケースに入って、棚に並びました。前の青い姿も、消えずに残っています。'
});
q('1-2', '変えて、記録する', {
  task: 'こんどは、自分で変えるところからです。ロボットの**目を「ほし」**に変えて、記録してください。', set: B.顔, cmd: ['add', 'commit'], file: 'face.txt',
  cond: [['目が「ほし」の姿を記録した', W => L(W).eye === 'ほし'], ['書きかけが残っていない', W => clean(W) && L(W).eye === 'ほし']],
  hint: ['「ファイル」を押すと、ロボットの設定を変えられます。目は `face.txt` に書いてあります。', '変えたら、さっきと同じです。`git add` で乗せて、`git commit` で記録します。'], ans: ['e 目=ほし', 'git add face.txt', 'git commit -m "目をほしにした"'],
  why: '「**変える → 乗せる → 記録する**」。この3つのくり返しが、Gitのきほんです。'
});
q('1-3', '前の姿を見に行く', {
  say: (r, W) => (r.name !== 'switch' && r.name !== 'checkout' ? '' : cur(W) ? 'いちばん新しい姿に戻りました。見に行っただけなので、何も変わっていません' : '**そのときの姿**が、机に出てきました。新しい記録は、棚に残っています'),
  task: 'いちばん左の、**はじめの姿**を机に出して見てください。見終わったら、いちばん新しい姿に戻ります。', set: [...B.全部, 'e からだ=黄 あたま=ぼうし', 'git add .', 'git commit -m "黄色とぼうし"'], cmd: ['switch', 'log'],
  cond: [['はじめの姿を、机に出して見た', W => W.c.seen && W.c.seen.includes(all(W.me, at(W, 'main')).find(h => !W.me.db[h].p.length))], ['いちばん新しい姿に戻った', W => cur(W) === 'main' && W.c.seen && W.c.seen.length > 1]],
  hint: ['`git switch --detach` のあとに、棚のいちばん左のケースをタップします。', '戻るときは `git switch main` です。main は、いちばん新しい記録に付いている名札です。'], ans: ['git switch --detach main~4', 'git switch main'],
  why: '記録があれば、**いつの姿にも戻って見られます**。`--detach` は「見に行くだけ」という意味です。戻ったので、新しい記録も全部そのままです。'
});

/* ================= 入門2：記録までの3つの場所 ================= */
q('2-1', '色だけを記録する', {
  task: '色と目の、2つを変えました。**色だけ**を記録して、目の変更は机に残してください。', set: [...B.顔, 'e からだ=赤 目=ほし'], cmd: ['add', 'commit'],
  cond: [['赤い姿を記録した', W => L(W).body === '赤'], ['記録した姿の目は、まるのまま', W => L(W).eye === 'まる' && L(W).body === '赤'], ['机には、ほしの目が残っている', W => L(W).body === '赤' && /目: ほし/.test(W.me.wt['face.txt']) && st(W).un.some(x => x[1] === 'face.txt')]],
  hint: ['`git add .` だと、2つとも乗ってしまいます。', '色は `color.txt` に書いてあります。これだけをステージに乗せます。'], ans: ['git add color.txt', 'git commit -m "からだを赤にした"'],
  why: 'コミットに入るのは、**ステージに乗せた物だけ**です。変えた物が机にたくさんあっても、記録する物を選べます。'
});
q('2-2', '2回に分けて記録する', {
  task: '色と、ぼうし。この2つを、**別々のコミット**に分けて記録してください。', set: [...B.部品, 'e からだ=赤 あたま=ぼうし'], cmd: ['add', 'commit'],
  cond: [['コミットが2つ増えた', W => cnt(W) === 5], ['どちらのコミットも、変えたファイルは1つだけ', W => cnt(W) === 5 && one(W, at(W, 'HEAD')) && one(W, at(W, 'HEAD~1'))], ['書きかけが残っていない', clean]],
  hint: ['「乗せる → 記録する」を、2回くり返します。', '1回目は `color.txt`、2回目は `parts.txt` です。順番は、どちらが先でもかまいません。'], ans: ['git add color.txt', 'git commit -m "からだを赤にした"', 'git add parts.txt', 'git commit -m "ぼうしをのせた"'],
  why: '**1つのコミットには、1つの目的**。分けておくと、あとで「ぼうしだけ取り消したい」ときに、とても楽になります。'
});
q('2-3', '乗せたあとに、また変えた', {
  task: '赤にしてステージに乗せたあと、気が変わって**黄色**にしました。黄色い姿を、**1回のコミット**で記録してください。', set: [...B.顔, 'e からだ=赤', 'git add color.txt', 'e からだ=黄'], cmd: ['status', 'add', 'commit'],
  cond: [['黄色い姿を記録した', W => L(W).body === '黄'], ['赤い姿は、記録に入っていない', W => cnt(W) === 3 && L(W).body === '黄'], ['書きかけが残っていない', clean]],
  hint: ['ステージのロボットを見てください。まだ赤いままです。', 'もう一度 `git add` すると、いまの姿で乗せ直せます。'], ans: ['git add color.txt', 'git commit -m "からだを黄色にした"'],
  why: 'ステージに乗るのは、**add した時点の姿**です。そのあとで変えた分は、もう一度 add しないと入りません。'
});

/* ================= 入門3：いまの状態を見る ================= */
q('3-1', '打ちまちがいを探す', {
  task: '3つのファイルが変わっています。そのうち1つに、**打ちまちがい**が入りました。`git diff` で見つけて、ほかの2つを記録してください。', set: [...B.全部, 'w README.md # あいさつロボ\\n\\n元気にあいさつするロボットです。', 'w members.txt あき\\nけん', 'git add .', 'git commit -m "説明と名簿を足した"', 'e 動き=おじぎ', 'w README.md # あいさつロボ\\n\\n元気にあいさつするロボッｔでうｓ。', 'w members.txt あき\\nけん\\nみお'], cmd: basic,
  cond: [['正しい変更を、2つとも記録した', W => L(W).move === 'おじぎ' && /みお/.test(txt(W, 'HEAD', 'members.txt') || '')], ['打ちまちがいは、記録していない', W => cnt(W) > 5 && !/ｓ/.test(txt(W, 'HEAD', 'README.md')) && !/ｓ/.test(Z.text(W.me, W.me.idx['README.md']))]],
  hint: ['`git status` で、変わったファイルの名前が分かります。', '`git diff` を打つと、変わった行が出ます。- が前、+ が後です。', '打ちまちがいは `README.md` です。ほかの2つを `git add` します。'], ans: ['git diff', 'git add members.txt move.txt', 'git commit -m "みおさんを足して、動きをおじぎにした"'],
  why: '記録する前に `git diff` で見直すと、うっかりを防げます。**status で名前、diff で中身**を見ます。'
});
q('3-2', 'ログから探す', {
  task: 'ランプの色が**黄色**になったのは、どのコミットでしょう。`git log` で調べて、棚のケースを選んでください。', set: [...B.全部, 'e からだ=水色', 'git commit -am "水色にした"', 'e ランプ=黄', 'git commit -am "ランプを黄色にした"', 'e 目=ほそめ', 'git commit -am "やさしい目にした"', 'e あたま=リボン', 'git commit -am "リボンを付けた"'], cmd: ['log', 'show', 'diff'], ask: 'これに決める',
  cond: [['ランプを黄色にしたコミットを選んだ', W => W.c.ans === at(W, 'main~2')]],
  hint: ['`git log --oneline` で、メモが1行ずつ並びます。いちばん上が、最新です。', '`git show` に、あやしいケースを続けると、そのとき変わった行が見えます。', '見つけたら、棚のケースをタップして「これに決める」を押します。'], ans: ['git log --oneline', 'pick main~2'],
  why: 'メモがきちんと書いてあると、**あとから探せます**。「修正」「更新」だけのメモばかりだと、この調べ方は使えません。'
});

/* ================= 入門4：やり直す ================= */
q('4-1', '書きかけを捨てる', {
  task: '色は赤でよいのですが、顔の設定をまちがえて、**故障**させてしまいました。顔だけを元に戻して、赤い姿を記録してください。', set: [...B.全部, 'e からだ=赤', 'w face.txt 目: ぐるぐる\\n\\n口: にっこり'], cmd: ['status', 'diff', 'restore', 'add', 'commit'],
  cond: [['赤い姿を記録した', W => L(W).body === '赤'], ['顔は、元どおり', W => L(W).eye === 'まる' && /目: まる/.test(W.me.wt['face.txt'] || '')], ['書きかけが残っていない', clean]],
  hint: ['`git restore` は、書きかけを捨てて、ステージと同じ姿に戻します。', '戻すのは `face.txt` だけです。「.」にすると、赤い色まで消えてしまいます。'], ans: ['git restore face.txt', 'git add color.txt', 'git commit -m "からだを赤にした"'],
  why: '`git restore` で捨てた書きかけは、**もう戻せません**。コミットしていない物は、Gitも覚えていないからです。'
});
q('4-2', 'ステージから下ろす', {
  task: '`git add .` で、2つとも乗せてしまいました。**目の変更だけ下ろして**、色だけを記録してください。目の変更は、机に残します。', set: [...B.全部, 'e からだ=赤 目=ハート', 'git add .'], cmd: ['status', 'restore', 'add', 'commit'],
  cond: [['赤い姿を記録した', W => L(W).body === '赤'], ['目の変更は、記録していない', W => L(W).body === '赤' && L(W).eye === 'まる'], ['机には、ハートの目が残っている', W => L(W).body === '赤' && /目: ハート/.test(W.me.wt['face.txt'])]],
  hint: ['`--staged` を付けた `git restore` は、ステージから下ろすだけです。', '`git restore --staged face.txt` のあとで、コミットします。'], ans: ['git restore --staged face.txt', 'git commit -m "からだを赤にした"'],
  why: '同じ `restore` でも、`--staged` が**あるとステージ**から、**ないと机**から戻します。机の書きかけを消したくないときは、付け忘れに注意です。'
});
q('4-3', '直前のコミットをやり直す', {
  task: '黄色いぼうしのロボットを記録しましたが、**色の変更を入れ忘れ**ました。コミットの数を増やさずに、直前のコミットに入れてください。', set: [...B.全部, 'e からだ=黄 あたま=ぼうし', 'git add parts.txt', 'git commit -m "黄色いぼうしロボ"'], cmd: ['status', 'add', 'commit', 'restore'],
  cond: [['最後のコミットが、黄色でぼうし', W => L(W).body === '黄' && L(W).head === 'ぼうし'], ['コミットの数は、5つのまま', W => cnt(W) === 5 && L(W).body === '黄'], ['書きかけが残っていない', clean]],
  hint: ['まず、忘れた `color.txt` をステージに乗せます。', '`git commit --amend` は、直前のコミットを作り直します。`--no-edit` を付けると、メモは前のままです。'], ans: ['git add color.txt', 'git commit --amend --no-edit'],
  why: '`--amend` は「直す」ように見えて、じつは**新しいコミットに取りかえて**います。棚の灰色の姿が、前のコミットです。だから、人に渡したあとのコミットには使いません。'
});

/* ================= 入門5：記録しないもの ================= */
q('5-1', 'いらないファイルを無視する', {
  task: '動かすたびにできる `robot.log` と、自分用の `memo.tmp`。どちらも記録したくありません。`.gitignore` に書いて、**二度と出てこない**ようにしてください。', set: [...B.全部, 'w robot.log 09:00 起動\\n09:01 あいさつ', 'w memo.tmp あとで直す'], cmd: ['status', 'add', 'commit', 'restore'], file: '.gitignore', pick: { '.gitignore': ['*.log', '*.tmp', '*.txt', 'robot', '*.md'] },
  cond: [['.gitignore を記録した', W => !!fl(W, 'HEAD')['.gitignore']], ['robot.log も memo.tmp も、記録していない', W => !fl(W, 'HEAD')['robot.log'] && !fl(W, 'HEAD')['memo.tmp'] && cnt(W) > 4], ['`git status` に、何も出てこない', W => clean(W) && 'robot.log' in W.me.wt && 'memo.tmp' in W.me.wt]],
  hint: ['「ファイル」で `.gitignore` を開き、無視したい名前の形を選びます。', '`*.log` は「.log で終わる名前すべて」という意味です。`*.tmp` も要ります。', '`.gitignore` そのものは、記録します。チーム全員で同じ決まりを使うためです。'], ans: ['w .gitignore *.log\\n*.tmp', 'git add .gitignore', 'git commit -m "ログとメモを無視する"'],
  why: '`.gitignore` に書いた名前は、status にも出なくなり、`git add .` でも乗りません。**はじめに作っておく**のがおすすめです。'
});
q('5-2', '鍵を、記録から外す', {
  task: '秘密の `key.txt` を、コミットに入れてしまいました。ファイルは手もとに残したまま、**これからの記録から外して**ください。また入らないように、無視の決まりも書きます。', set: [...B.部品, 'w key.txt ABCD-1234-秘密', 'git add .', 'git commit -m "鍵が入ってしまった"'], cmd: ['status', 'add', 'commit', 'rm', 'log'], file: '.gitignore', pick: { '.gitignore': ['key.txt', '*.log', '*.txt'] },
  cond: [['最後のコミットに、key.txt がない', W => !fl(W, 'HEAD')['key.txt'] && cnt(W) > 4], ['手もとの key.txt は、残っている', W => !fl(W, 'HEAD')['key.txt'] && 'key.txt' in W.me.wt], ['key.txt を無視する決まりを記録した', W => Z.ignorer(fl(W, 'HEAD')['.gitignore'])('key.txt') && !Z.ignorer(fl(W, 'HEAD')['.gitignore'])('color.txt')]],
  hint: ['`.gitignore` に書いても、**もう記録に入っているファイル**は外れません。', '`git rm --cached key.txt` で、手もとに残したまま、Gitの管理から外します。', 'そのあと `.gitignore` を乗せて、コミットします。'], ans: ['w .gitignore key.txt', 'git rm --cached key.txt', 'git add .gitignore', 'git commit -m "鍵を管理から外した"'],
  why: '最後のコミットからは消えましたが、**1つ前のコミットには、鍵が残っています**。もしGitHubへ送っていたら、消すより先に、その鍵を無効にして作り直します。'
});

/* ================= 基礎6：ブランチ ================= */
q('6-1', '枝を作って、ためす', {
  task: 'いまの姿（`main`）はそのままに、**`hat`** という枝を作り、そちらで**ぼうし**をのせた姿を記録してください。', set: B.部品, cmd: ['switch', 'branch', 'add', 'commit', 'status'], name: ['hat'], file: 'parts.txt',
  cond: [['hat の先頭は、ぼうしの姿', W => L(W, 'hat').head === 'ぼうし'], ['main は、アンテナのまま', W => L(W, 'main').head === 'アンテナ' && at(W, 'main') === old(W, 'main') && !!at(W, 'hat')], ['書きかけが残っていない', W => clean(W) && L(W, 'hat').head === 'ぼうし']],
  hint: ['`git switch -c hat` で、枝を作って、そこへ移ります。', 'そのあとは、いつもの「変える → 乗せる → 記録する」です。'], ans: ['git switch -c hat', 'e あたま=ぼうし', 'git add parts.txt', 'git commit -m "ぼうしをのせた"'],
  why: '**ブランチ（枝）**は、コミットに付けた名札です。コミットすると、いまいる枝の名札だけが先へ進みます。だから main は、動いていません。'
});
q('6-2', '枝を行き来する', {
  task: '`hat` で作業をしていたら、`main` の色を**赤**にしてほしいと頼まれました。`main` に移って、赤い姿を記録してください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'], cmd: ['switch', 'branch', 'add', 'commit', 'status'], file: 'color.txt',
  cond: [['main の先頭は、赤い姿', W => L(W, 'main').body === '赤'], ['hat は、青のまま', W => L(W, 'main').body === '赤' && L(W, 'hat').body === '青' && at(W, 'hat') === old(W, 'hat')], ['いま、main にいる', W => cur(W) === 'main' && L(W, 'main').body === '赤']],
  hint: ['`git switch main` で移ります。机のロボットのぼうしが、どうなるか見ていてください。', '移ったら、色を赤に変えて、記録します。'], ans: ['git switch main', 'e からだ=赤', 'git add color.txt', 'git commit -m "からだを赤にした"'],
  why: '枝を移ると、**机の上のファイルが、その枝の姿に入れかわります**。ぼうしが消えたように見えても、hat の枝に残っているので安心です。'
});
q('6-3', 'mainで始めてしまった', {
  task: '枝を作るのを忘れて、`main` のまま**ドリル**を付けてしまいました。まだ記録はしていません。**`drill`** という枝に記録して、`main` は元のままにしてください。', set: [...B.部品, 'e 手=ドリル'], cmd: ['switch', 'branch', 'add', 'commit', 'restore', 'status'], name: ['drill'],
  cond: [['drill の先頭は、ドリルの姿', W => L(W, 'drill').hand === 'ドリル'], ['main は、元のまま', W => at(W, 'main') === old(W, 'main') && L(W, 'drill').hand === 'ドリル'], ['書きかけが残っていない', clean]],
  hint: ['書きかけを捨てたり、やり直したりしなくても大丈夫です。', '`git switch -c drill` で枝を作ると、書きかけも、いっしょに付いてきます。'], ans: ['git switch -c drill', 'git add parts.txt', 'git commit -m "ドリルを付けた"'],
  why: '記録していない変更は、**まだどの枝の物でもありません**。だから、枝を作って移れば、そのまま持っていけます。とてもよく使う手です。'
});

/* ================= 基礎7：マージ ================= */
q('7-1', '名札を進めるだけ', {
  task: '`hat` の作業が終わりました。`main` に**合わせて**ください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e 目=ほし', 'git commit -am "目をほしにした"', 'git switch main'], cmd: ['merge', 'switch', 'branch', 'log'],
  cond: [['main が、hat と同じ姿になった', W => L(W, 'main').head === 'ぼうし' && L(W, 'main').eye === 'ほし'], ['いま、main にいる', W => cur(W) === 'main' && all(W.me, at(W, 'main')).includes(at(W, 'hat'))]],
  hint: ['「合わせてもらう側」の枝にいる状態で、`git merge` を使います。いまは main にいます。', '`git merge hat` です。'], ans: ['git merge hat'],
  why: 'main は、枝分かれしたあと動いていませんでした。だから、**名札を先へ進めるだけ**で済みます。これを**早送り（fast-forward）**といいます。'
});
q('7-2', '2つの枝を、1つに', {
  task: '`hat` ではぼうしを、`main` では色を変えました。**両方がそろった姿**を、`main` に作ってください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'git switch main', 'e からだ=黄', 'git commit -am "黄色にした"', 'git switch hat'], cmd: ['merge', 'switch', 'branch', 'log'],
  cond: [['main の先頭は、黄色でぼうし', W => L(W, 'main').body === '黄' && L(W, 'main').head === 'ぼうし'], ['main に、両方の枝がつながっている', W => Z.isAnc(W.me, old(W, 'hat'), at(W, 'main')) && Z.isAnc(W.me, old(W, 'main'), at(W, 'main'))], ['hat は、動かしていない', W => at(W, 'hat') === old(W, 'hat') && L(W, 'main').head === 'ぼうし']],
  hint: ['いまは hat にいます。合わせてもらう側は、どちらでしょう。', '`git switch main` で移ってから、`git merge hat` です。'], ans: ['git switch main', 'git merge hat'],
  why: 'どちらの枝も進んでいたので、2つを合わせた**新しいコミット**ができました。親が2つある、**マージコミット**です。変えた所がちがったので、自動で合わさりました。'
});
q('7-3', '3本をまとめて、片づける', {
  task: '`hat` と `drill` の2本を `main` に合わせて、終わった枝の**名札を外して**ください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'git switch -c drill main', 'e 手=ドリル', 'git commit -am "ドリルを付けた"', 'git switch main', 'e からだ=橙', 'git commit -am "だいだい色にした"'], cmd: ['merge', 'branch', 'switch', 'log'],
  cond: [['main の先頭に、3つの変更がそろっている', W => { const a = L(W, 'main'); return a.head === 'ぼうし' && a.hand === 'ドリル' && a.body === '橙'; }], ['枝は、main だけになった', W => Object.keys(W.me.refs).filter(k => k.startsWith(H)).join() === H + 'main' && L(W, 'main').hand === 'ドリル']],
  hint: ['1本ずつ、`git merge` で合わせます。', '合わせ終わった枝は、`git branch -d 名前` で外せます。', '合わせる前に外そうとすると、Gitが「まだ合わせていない」と止めてくれます。'], ans: ['git merge hat', 'git merge drill', 'git branch -d hat', 'git branch -d drill'],
  why: '`branch -d` で消えるのは、**名札だけ**です。コミットは main につながっているので、歴史は残っています。終わった枝は、こまめに片づけます。'
});

/* ================= 基礎8：コンフリクト ================= */
q('8-1', '色がぶつかった', {
  task: '`yellow` を合わせると、**色がぶつかります**。話し合いで、**黄色**に決まりました。ぶつかった所を直して、マージを終わらせてください。', set: [...B.部品, 'git switch -c yellow', 'e からだ=黄', 'git commit -am "黄色にした"', 'git switch main', 'e からだ=赤', 'git commit -am "赤にした"'], cmd: ['merge', 'status', 'diff', 'add', 'commit'],
  cond: [['main の先頭は、黄色', W => L(W, 'main').body === '黄' && !L(W, 'main').mark], ['マージが終わっている', W => !W.me.st && par(W, 'main').length === 2], ['赤の歴史も残っている', W => Z.isAnc(W.me, old(W, 'main'), at(W, 'main')) && par(W, 'main').length === 2]],
  hint: ['まず `git merge yellow`。止まったら、あわてずに「ファイル」を開きます。', '印の付いた所で、黄色のほうを選びます。', '直したら `git add color.txt`、さいごに `git commit` です。'], ans: ['git merge yellow', 'fix color.txt からだ=黄', 'git add color.txt', 'git commit'],
  why: '同じ行が、両方の枝でちがう値になっていました。これが**コンフリクト（衝突）**です。故障ではなく、「**どちらにするか、人が決めてください**」という合図です。'
});
q('8-2', '両方を残す', {
  task: '2つの枝で、`README.md` の同じ場所に、1行ずつ足していました。**両方の行を残して**、マージを終わらせてください。', set: [...B.部品, 'w README.md # あいさつロボ', 'git add .', 'git commit -m "説明を書いた"', 'git switch -c doc', 'w README.md # あいさつロボ\\n- 手をふります', 'git commit -am "手のことを書いた"', 'git switch main', 'w README.md # あいさつロボ\\n- 車輪で走ります', 'git commit -am "車輪のことを書いた"'], cmd: ['merge', 'status', 'diff', 'add', 'commit'],
  cond: [['README.md に、両方の行がある', W => { const t = txt(W, 'main', 'README.md'); return /車輪で走ります/.test(t) && /手をふります/.test(t); }], ['印が残っていない', W => !Z.marked(txt(W, 'main', 'README.md')) && /手をふります/.test(txt(W, 'main', 'README.md'))], ['マージが終わっている', W => !W.me.st && par(W, 'main').length === 2]],
  hint: ['`git merge doc` のあと、「ファイル」で README.md を開きます。', '「両方」を選ぶと、2つの行が並びます。'], ans: ['git merge doc', 'fix README.md', 'git add README.md', 'git commit'],
  why: '答えは、どちらか片方とはかぎりません。**両方を残す**ことも、まったく新しい形に書き直すこともあります。大事なのは、2人のやりたかったことを、両方いかすことです。'
});
q('8-3', 'いったん、やめる', {
  task: '合わせたいのは `hat` です。ところが、まちがえて `red` を合わせ始めて、ぶつかってしまいました。**途中のマージをやめて**、`hat` を合わせてください。', set: [...B.部品, 'git switch -c red', 'e からだ=赤', 'git commit -am "赤にした"', 'git switch -c hat main', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'git switch main', 'e からだ=黄', 'git commit -am "黄色にした"', '!git merge red'], cmd: ['merge', 'status', 'add', 'commit', 'restore'],
  cond: [['main の先頭は、黄色でぼうし', W => !W.me.st && L(W, 'main').body === '黄' && L(W, 'main').head === 'ぼうし'], ['red は、合わさっていない', W => !Z.isAnc(W.me, old(W, 'red'), at(W, 'main')) && L(W, 'main').head === 'ぼうし']],
  hint: ['ぶつかった所を直しても、red が入ってしまいます。', '`git merge --abort` で、マージを始める前の姿に戻れます。'], ans: ['git merge --abort', 'git merge hat'],
  why: '`--abort` は「なかったことにする」です。**いつでも引き返せる**と知っていれば、コンフリクトは怖くありません。'
});

/* ================= 基礎9：GitHubにつなぐ ================= */
q('9-1', 'はじめてのpush', {
  task: 'GitHubに、空のリポジトリを作りました。**接続先を教えて**、手もとの `main` を送ってください。', set: [...B.部品, 'hub'], cmd: ['remote', 'push', 'status', 'log'],
  cond: [['接続先 origin を覚えた', W => W.me.rem.origin === URL0], ['GitHubの main に、3つのコミットが並んだ', W => hat(W) === at(W, 'main')], ['次からは git push だけで送れる', W => W.me.up.main === 'origin/main']],
  hint: ['`git remote add origin` のあとに、GitHubのURLを書きます。', 'はじめての枝は、`-u` を付けて送ります。`git push -u origin main` です。'], ans: [`git remote add origin ${URL0}`, 'git push -u origin main'],
  why: '**origin** は、接続先に付けた名前です。`-u` は「この枝の相手を覚えておく」という意味で、次からは `git push` だけで送れます。'
});
q('9-2', '写して、直して、送る', {
  task: 'あきさんの作ったリポジトリが、GitHubにあります。手もとに**写して**、ランプを**黄色**にして、送り返してください。', set: ['hub', 'aki main からだ=緑 ランプ=赤 :: からだを作った', 'aki main 目=ほそめ 口=にっこり :: 顔をつけた', 'aki main あたま=プロペラ 手=まる 足=足 :: 手足をつけた'], cmd: ['clone', 'add', 'commit', 'push', 'status', 'log'], file: 'color.txt',
  cond: [['手もとに写した', W => !!W.me.on && !!at(W, 'main')], ['GitHubの main のランプが、黄色', W => HL(W).lamp === '黄'], ['あきさんの記録も、残っている', W => subj(W.hub, hat(W)).includes('顔をつけた') && HL(W).lamp === '黄']],
  hint: ['`git clone` は、GitHubのリポジトリを、歴史ごと手もとに写します。', '写したあとは、いつもの「変える → 乗せる → 記録する」。さいごに `git push` です。'], ans: [`git clone ${URL0}`, 'e ランプ=黄', 'git add color.txt', 'git commit -m "ランプを黄色にした"', 'git push'],
  why: '`git clone` すると、**接続先（origin）も、枝の相手も、はじめから決まっています**。だから `git push` だけで送れました。'
});
q('9-3', '枝を送る', {
  task: '`hat` の枝は、まだ手もとにしかありません。パソコンがこわれても困らないように、**GitHubにも送って**ください。', set: [...B.部品, ...LINK, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'], cmd: ['push', 'status', 'branch', 'log'],
  cond: [['GitHubに、hat の枝ができた', W => hat(W, 'hat') === at(W, 'hat')], ['main は、動いていない', W => hat(W) === old(W, 'main') && !!hat(W, 'hat')]],
  hint: ['`git push` だけだと、「相手が決まっていない」と断られます。', '`git push -u origin hat` です。'], ans: ['git push -u origin hat'],
  why: 'push で送るのは、**枝を1本ずつ**です。main を送ってあっても、新しい枝は、その枝を送るまでGitHubにはありません。'
});

/* ================= 基礎10：もらう・合わせる ================= */
q('10-1', '同僚の変更をもらう', {
  task: 'あきさんが、GitHubの `main` を2つ進めました。手もとの `main` を、**同じ所まで**進めてください。', set: [...B.部品, ...LINK, 'aki main からだ=赤 :: 赤にした', 'aki main あたま=ぼうし :: ぼうしをのせた'], cmd: ['pull', 'fetch', 'status', 'log', 'merge'],
  cond: [['手もとの main が、GitHubと同じ', W => at(W, 'main') === hat(W)], ['机のロボットも、新しい姿', W => /ぼうし/.test(W.me.wt['parts.txt']) && clean(W)]],
  hint: ['GitHubの新しいコミットを取り込んで、いまの枝に合わせるコマンドは、`git pull` です。'], ans: ['git pull'],
  why: '`git pull` は、**取り込む（fetch）と合わせる（merge）を、続けてする**コマンドです。仕事を始める前に、まず pull するのが習慣です。'
});
q('10-2', '送れない！', {
  task: 'ぼうしをのせて `git push` すると、**断られます**。GitHubでは、あきさんの変更が先に進んでいました。**合わせてから**、送ってください。', set: [...B.部品, ...LINK, 'aki main からだ=赤 :: 赤にした', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'], cmd: ['push', 'pull', 'fetch', 'status', 'merge', 'log'],
  cond: [['GitHubの main が、赤くてぼうし', W => HL(W).body === '赤' && HL(W).head === 'ぼうし'], ['あきさんのコミットも、残っている', W => subj(W.hub, hat(W)).includes('赤にした') && HL(W).head === 'ぼうし'], ['手もとと、GitHubが同じ', W => at(W, 'main') === hat(W) && HL(W).head === 'ぼうし']],
  hint: ['ためしに `git push` を打って、英語のメッセージと説明を読んでみましょう。', '`git pull` で合わせます。両方が進んでいるので、合わせ方を選ぶように言われます。', 'マージで合わせるなら、`git pull --no-rebase` です。そのあと、もう一度 push します。'], ans: ['git pull --no-rebase', 'git push'],
  why: 'GitHubは、**手もとにない記録を消してしまう push を断ります**。`--force` で無理に送ると、あきさんの仕事が消えます。断られたら、まず pull です。'
});
q('10-3', '見てから、合わせる', {
  task: 'いきなり合わせるのは、少し不安です。まず**取り込むだけ**にして、何が変わったかを見てください。よければ、合わせます。', set: [...B.部品, ...LINK, 'aki main ランプ=青 目=ハート :: ランプと目を変えた'], cmd: ['fetch', 'diff', 'log', 'merge', 'pull', 'status'],
  cond: [['先に、取り込むだけにした（fetch）', W => did(W, /^git fetch/)], ['合わせる前に、ちがいを見た', W => { const i = W.c.h.findIndex(l => /^git (diff|log|show) .*origin\/main/.test(l)), j = W.c.h.findIndex(l => /^git (merge|pull)/.test(l)); return i >= 0 && (j < 0 || i < j); }], ['手もとの main が、GitHubと同じ', W => at(W, 'main') === hat(W)]],
  hint: ['`git fetch` は取り込むだけで、自分の枝も机も変わりません。', 'GitHubの main の控えが `origin/main` です。`git diff main origin/main` でくらべられます。', 'よければ `git merge origin/main` です。'], ans: ['git fetch', 'git diff main origin/main', 'git merge origin/main'],
  why: '**origin/main** は、「最後に見たときの、GitHubの main」の控えです。fetch すると新しくなります。pull の中身を、自分の手で1つずつやったことになります。'
});

/* ================= 実践11：プルリクエスト ================= */
q('11-1', 'はじめてのプルリクエスト', {
  task: '`hat` の枝で、ぼうしをのせました。GitHubへ送って**プルリクエスト**を作り、`main` に取り込んでください。', set: [...B.部品, ...LINK, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'], cmd: ['push', 'status', 'log', 'switch'], web: ['pr'],
  cond: [['hat を、GitHubへ送った', W => !!hat(W, 'hat') || W.hub.prs.length > 0], ['プルリクエストを作った', W => W.hub.prs.length > 0], ['main に取り込まれた', W => HL(W).head === 'ぼうし' && pr(W, 1).st === 'merged']],
  hint: ['まず `git push -u origin hat` で、枝を送ります。', '「GitHub」を開いて、プルリクエストを作ります。', '中身を確かめたら、「マージする」を押します。'], ans: ['git push -u origin hat', 'web pr hat :: ぼうしをのせた', 'web merge 1'],
  why: '**プルリクエスト**は、「この枝を main に入れてください」というお願いです。変更を見てもらう場所にもなります。仕事では、main に直接コミットせず、この道を通します。'
});
q('11-2', 'マージのあと片づけ', {
  task: '`hat` のプルリクエストは、GitHubでマージされました。手もとの `main` を**最新に**して、終わった `hat` の枝を、GitHubと手もとの**両方から**片づけてください。', set: [...B.部品, ...LINK, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'git push -u origin hat', 'web pr hat :: ぼうしをのせた', 'web merge 1'], cmd: ['switch', 'pull', 'branch', 'push', 'fetch', 'status'], web: ['pr'],
  cond: [['手もとの main が、GitHubと同じ', W => at(W, 'main') === hat(W)], ['GitHubの hat を片づけた', W => !hat(W, 'hat')], ['手もとの hat を片づけた', W => !at(W, 'hat') && at(W, 'main') === hat(W)]],
  hint: ['まず `git switch main` で移ります。いまいる枝は、消せません。', '`git pull` で、マージされた main をもらいます。先にもらっておくと、hat を安全に消せます。', 'GitHubの枝は、プルリクエストの画面のボタンか、`git push origin --delete hat` で消せます。'], ans: ['git switch main', 'git pull', 'git branch -d hat', 'git push origin --delete hat'],
  why: '**マージされたのは、GitHubの main だけ**です。手もとの main は、pull するまで古いままです。ここを忘れて古い main から枝を作るのが、よくある失敗です。'
});
q('11-3', 'mainとぶつかった', {
  task: 'あなたのプルリクエストは、`main` と**ぶつかって**マージできません。手もとで `main` の変更を取り込み、色を**黄色**に直して送り直してください。さいごに、マージします。', set: [...B.部品, ...LINK, 'git switch -c yellow', 'e からだ=黄', 'git commit -am "黄色にした"', 'git push -u origin yellow', 'web pr yellow :: 黄色にする', 'aki main からだ=赤 あたま=ぼうし :: 赤いぼうしロボにした'], cmd: ['fetch', 'merge', 'pull', 'add', 'commit', 'push', 'status'], web: ['pr'],
  cond: [['main の色が、黄色になった', W => HL(W).body === '黄'], ['あきさんのぼうしも、残っている', W => HL(W).body === '黄' && HL(W).head === 'ぼうし'], ['プルリクエストがマージされた', W => pr(W, 1).st === 'merged']],
  hint: ['`yellow` にいるまま、`git fetch` で取り込み、`git merge origin/main` で合わせます。', 'ぶつかった所を「ファイル」で直して、`git add`、`git commit`。', '`git push` すると、同じプルリクエストが、そのまま新しくなります。'], ans: ['git fetch', 'git merge origin/main', 'fix color.txt からだ=黄', 'git add color.txt', 'git commit', 'git push', 'web merge 1'],
  why: 'プルリクエストを作り直す必要はありません。**同じ枝に push すれば、中身が新しくなります**。「main の変更を、自分の枝に取り込む」のが、ぶつかったときの定石です。'
});

/* ================= 実践12：レビューとIssue ================= */
q('12-1', '指摘に応える', {
  task: 'けんさんから、**変更を求めるレビュー**が届きました。「GitHub」で読んで、指摘どおりに直し、同じ枝に送ってください。承認されたら、マージします。', set: [...B.部品, ...LINK, 'git switch -c tool', 'e 手=ドリル', 'git commit -am "ドリルを付けた"', 'git push -u origin tool', 'web pr tool :: 手に道具を付ける', W => { G.HUB.review(W, W.hub, W.hub.prs[0], { by: 'けん', ok: false, f: 'parts.txt', t: '子ども向けなので、とがった物は心配です。手は「ブラシ」にしませんか？' }); }], cmd: ['add', 'commit', 'push', 'status', 'diff'], web: ['pr'],
  auto: W => { const p = W.hub.prs[0]; if (p && p.st === 'open' && HL(W, 'tool').hand === 'ブラシ' && !p.rev.some(r => r.ok)) { G.HUB.review(W, W.hub, p, { by: 'けん', ok: true, t: 'ありがとうございます。とてもよいです。' }); return 'けんさんが、承認しました'; } },
  cond: [['手を、ブラシに直した', W => HL(W, 'tool').hand === 'ブラシ' || HL(W).hand === 'ブラシ'], ['けんさんが承認した', W => pr(W, 1).rev && pr(W, 1).rev.some(r => r.ok)], ['main に取り込まれた', W => pr(W, 1).st === 'merged' && HL(W).hand === 'ブラシ']],
  hint: ['「GitHub」のプルリクエストを開くと、けんさんのコメントがあります。', '「ファイル」で手をブラシに変えて、add、commit、push します。', '送ると、けんさんがもう一度見てくれます。承認されたら、マージします。'], ans: ['e 手=ブラシ', 'git add parts.txt', 'git commit -m "手をブラシにした"', 'git push', 'web merge 1'],
  why: 'レビューは、**人ではなく、変更について話す**場所です。指摘は、良い物にするための手伝いです。直したら、同じ枝に push するだけで伝わります。'
});
q('12-2', 'Issueとつなぐ', {
  task: '**Issue #1** で、ランプを赤にしてほしいと頼まれています。`lamp` の枝で直し、プルリクエストの説明に **`Fixes #1`** と書いて、マージと同時にIssueが閉じるようにしてください。', set: [...B.部品, ...LINK, W => { G.HUB.issue(W, W.hub, { title: 'ランプが見えにくい', body: '緑のランプが、暗い部屋で見えにくいです。赤にできますか？', by: 'みお' }); }], cmd: ['switch', 'add', 'commit', 'push', 'status'], web: ['issue', 'pr'], name: ['lamp'], body: ['Fixes #1', '#1 を見て直しました'], file: 'color.txt',
  cond: [['main のランプが、赤になった', W => HL(W).lamp === '赤'], ['プルリクエストを通した', W => W.hub.prs.some(p => p.st === 'merged') && HL(W).lamp === '赤'], ['Issue #1 が、自動で閉じた', W => W.hub.issues[0].st === 'closed']],
  hint: ['`git switch -c lamp` で枝を作り、ランプを赤にして記録し、送ります。', 'プルリクエストを作るとき、説明に `Fixes #1` を選びます。', '`#1` とだけ書くと、リンクはしますが、閉じません。'], ans: ['git switch -c lamp', 'e ランプ=赤', 'git add color.txt', 'git commit -m "ランプを赤にした"', 'git push -u origin lamp', 'web pr lamp :: ランプを赤にする :: Fixes #1', 'web merge 2'],
  why: '**Issue** は、困りごとや、やりたいことのメモです。`Fixes` や `Closes` と番号を書くと、main に入ったときに自動で閉じます。なぜ変えたかも、あとからたどれます。'
});
q('12-3', '見る側になる', {
  task: 'あきさんとけんさんから、プルリクエストが1つずつ届いています。**変わった行を読んで**、良いほうは承認してマージ、まちがいのあるほうには**変更を求めて**ください。', set: [...B.全部, ...LINK, 'aki +ribbon あたま=リボン :: リボンを付けた', 'ken +happy 目=ほそめ 動き=じゃんぷ :: うれしそうにした', W => { G.HUB.open(W, W.hub, { head: 'ribbon', title: 'リボンを付ける', body: 'アンテナの代わりに、リボンを付けました。', by: 'あき' }); G.HUB.open(W, W.hub, { head: 'happy', title: 'うれしそうにする', body: '目をほそめて、ジャンプするようにしました。', by: 'けん' }); }], cmd: ['fetch', 'switch', 'status', 'log'], web: ['pr', 'review'],
  cond: [['あきさんのほうを承認して、マージした', W => pr(W, 1).st === 'merged' && pr(W, 1).rev.some(r => r.ok)], ['けんさんのほうに、変更を求めた', W => pr(W, 2).rev.some(r => !r.ok)], ['けんさんのほうは、マージしていない', W => pr(W, 2).st === 'open' && pr(W, 2).rev.some(r => !r.ok)]],
  hint: ['「GitHub」でプルリクエストを開くと、変わった行が、- と + で出ています。', '動きに使えるのは「ジャンプ」です。ひらがなの「じゃんぷ」では、ロボットが故障します。'], ans: ['web review 1 ok :: 見ました。よいと思います。', 'web merge 1', 'web review 2 ng :: 動きの値は、カタカナの「ジャンプ」です。'],
  why: '見る側の仕事は、**あら探しではなく、いっしょに守ること**です。「どこを」「なぜ」「どうしたらよいか」をそろえて伝えると、相手がすぐ動けます。'
});

/* ================= 実践13：自動検査 ================= */
q('13-1', '検査をしかける', {
  task: 'GitHubへ送るたびに `test.sh` が動く、**ワークフロー**を作ります。`.github/workflows/test.yml` を完成させて送り、結果が**緑**になるのを確かめてください。', set: [...B.全部, `w test.sh ${TS}`, 'git add .', 'git commit -m "検査の手順を書いた"', ...LINK], cmd: ['add', 'commit', 'push', 'status'], web: ['act'], file: '.github/workflows/test.yml',
  yaml: { '.github/workflows/test.yml': ['name: 点検\non: [$0]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: $1\n      - run: $2', [['push', 'issues', 'release'], ['actions/checkout@v6', 'actions/cache@v4'], ['sh test.sh', 'echo OK', 'sh color.txt']]] },
  cond: [['送ったときに動く', W => W.hub.runs.length > 0], ['test.sh を動かしている', W => W.hub.runs.some(r => r.log.some(l => /test\.sh/.test(l[1])))], ['結果が、緑になった', W => W.hub.runs.length > 0 && W.hub.runs[0].ok && W.hub.runs[0].log.some(l => /test\.sh/.test(l[1]))]],
  hint: ['`on` は、いつ動かすかです。送ったときは `push` です。', 'まず `actions/checkout` で、リポジトリのファイルを取り出します。これがないと、test.sh が見つかりません。', '`echo OK` は「OK」と表示するだけで、何も調べていません。'], ans: ['w .github/workflows/test.yml name: 点検\\non: [push]\\njobs:\\n  test:\\n    runs-on: ubuntu-latest\\n    steps:\\n      - uses: actions/checkout@v6\\n      - run: sh test.sh', 'git add .', 'git commit -m "自動検査を付けた"', 'git push'],
  why: 'これで、だれが送っても、**GitHubが毎回かならず調べて**くれます。この仕組みを **CI（継続的インテグレーション）**といいます。手順書そのものも、Gitで記録されます。'
});
q('13-2', '赤を、緑に', {
  task: 'プルリクエストの自動検査が、**失敗（赤）**しています。記録を読んで原因を直し、緑にしてから、マージしてください。', set: [...B.全部, ...CION, ...LINK, 'git switch -c orange', 'e からだ=オレンジ あたま=かんむり', 'git commit -am "オレンジの王さま"', 'git push -u origin orange', 'web pr orange :: オレンジの王さまにする'], cmd: ['add', 'commit', 'push', 'status', 'diff'], web: ['pr', 'act'],
  cond: [['自動検査が、緑になった', W => { const p = pr(W, 1), i = G.HUB.checks(W.hub, p.st === 'merged' ? p.h0 : hat(W, 'orange')); return i.length > 0 && i.every(r => r.ok); }], ['main に取り込まれた', W => pr(W, 1).st === 'merged'], ['だいだい色の、かんむりロボになった', W => HL(W).body === '橙' && HL(W).head === 'かんむり']],
  hint: ['「GitHub」の検査の結果を開くと、どの行が失敗したかが書いてあります。', '「オレンジ」という値は、使えません。だいだい色は「橙」です。', '直して push すると、検査が自動でもう一度動きます。'], ans: ['e からだ=橙', 'git add color.txt', 'git commit -m "色の名前を直した"', 'git push', 'web merge 1'],
  why: '赤は「だめな人」の印ではなく、**main に入る前に見つかってよかった**、という印です。記録（ログ）の、×の付いた行から読むのがこつです。', rule: { pr: 1, check: 1 }
});
q('13-3', 'mainを守る', {
  task: '`main` へ直接送ってしまう事故が続いています。GitHubの**設定**で、プルリクエストと検査の合格を**必須**にしてください。そのうえで、手もとの `crown` の枝を取り込みます。', set: [...B.全部, ...CION, ...LINK, 'git switch -c crown', 'e あたま=かんむり', 'git commit -am "かんむりをのせた"'], cmd: ['push', 'status', 'switch', 'log'], web: ['rule', 'pr', 'act'],
  cond: [['main に、2つの決まりを付けた', W => !!W.hub.rule && W.hub.rule.pr && W.hub.rule.check], ['プルリクエストを通して、取り込んだ', W => W.hub.prs.some(p => p.st === 'merged') && HL(W).head === 'かんむり'], ['決まりは、付けたまま', W => !!W.hub.rule && W.hub.rule.pr && W.hub.rule.check && HL(W).head === 'かんむり']],
  hint: ['「GitHub」の「設定」で、2つのスイッチを入れます。', 'そのあとは、`crown` を push して、プルリクエストを作ります。'], ans: ['web rule pr check', 'git push -u origin crown', 'web pr crown :: かんむりをのせる', 'web merge 1'],
  why: '「気をつける」だけでは、いつか事故が起きます。**仕組みで守る**と、忘れていても止まります。工場の、安全柵のインターロックと同じ考え方です。'
});

/* ================= 実践14：取り消す ================= */
q('14-1', '送ったものは、打ち消す', {
  task: 'もうGitHubへ送った「**ランプを消した**」のコミットが、まちがいでした。みんなが使っている歴史は変えずに、**打ち消して**、送ってください。', set: [...B.部品, 'e ランプ=消灯', 'git commit -am "ランプを消した"', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', ...LINK], cmd: ['revert', 'push', 'log', 'status', 'reset'],
  cond: [['GitHubの main で、ランプがついた', W => HL(W).lamp === '緑'], ['ぼうしは、残っている', W => HL(W).lamp === '緑' && HL(W).head === 'ぼうし'], ['前の歴史は、そのまま残っている', W => Z.isAnc(W.hub, old(W, 'main'), hat(W)) && HL(W).lamp === '緑']],
  hint: ['`git revert` は、あるコミットの**逆の変更**を、新しいコミットとして足します。', '「ランプを消した」のケースを、棚からタップして選べます。', 'さいごに `git push` を忘れずに。'], ans: ['git revert HEAD~1', 'git push'],
  why: '`revert` は歴史を消さずに、**打ち消すコミットを足します**。だから、もう受け取っている人も困りません。「消したこと」も「戻したこと」も、記録に残ります。'
});
q('14-2', 'コミットだけ取り消す', {
  task: 'コミットを1つ、早まって作ってしまいました。まだ送っていません。**コミットだけを取り消して**、変更は机に残してください。', set: [...B.部品, ...LINK, 'e からだ=桃 あたま=リボン', 'git commit -am "まだ途中なのに記録した"'], cmd: ['reset', 'revert', 'restore', 'status', 'log'],
  cond: [['main が、GitHubと同じ所に戻った', W => at(W, 'main') === hat(W)], ['変更は、机に残っている', W => at(W, 'main') === hat(W) && /桃/.test(W.me.wt['color.txt']) && /リボン/.test(W.me.wt['parts.txt'])], ['打ち消すコミットは、増えていない', W => cnt(W, 'main') === 3]],
  hint: ['`git reset` は、枝の名札を、前のコミットへ戻します。', '`HEAD~1` は「1つ前」という意味です。', '`--hard` を付けると、机の変更まで消えてしまいます。'], ans: ['git reset HEAD~1'],
  why: '`reset` は、**名札を後ろへ動かす**コマンドです。送る前の、自分だけの歴史なら、こうして整えられます。**送ったあとなら revert、送る前なら reset** と覚えます。'
});
q('14-3', '変更ごと、捨てる', {
  task: '実験のコミットを2つと、書きかけが1つ。どれもいらなくなりました。**変更ごと捨てて**、GitHubの `main` と同じ姿に戻してください。', set: [...B.部品, ...LINK, 'e からだ=黒', 'git commit -am "実験その1"', 'e 手=ドリル', 'git commit -am "実験その2"', 'e 目=しかく'], cmd: ['reset', 'restore', 'status', 'log', 'revert'],
  cond: [['main が、GitHubと同じ所に戻った', W => at(W, 'main') === hat(W)], ['机もステージも、その姿になった', W => clean(W) && at(W, 'main') === hat(W)]],
  hint: ['`git reset --hard` は、名札も、ステージも、机も、その時の姿にします。', '戻る先は `origin/main` と書けます。`HEAD~2` でも同じです。'], ans: ['git reset --hard origin/main'],
  why: '`--hard` は、**書きかけも消します**。打つ前に `git status` で、消えて困る物がないか見ます。コミットしてあった物なら、あとで救い出せます（Term 19）。'
});

/* ================= 実践15：公開する ================= */
q('15-1', 'v1.0.0を出す', {
  task: 'いまの `main` を、**v1.0.0** として公開します。メモを付けたタグを作ってGitHubへ送り、**リリース**を作ってください。', set: [...B.全部, 'e からだ=橙 あたま=かんむり', 'git commit -am "公開の姿にした"', ...LINK], cmd: ['tag', 'push', 'log', 'status'], web: ['release'], name: ['v1.0.0'],
  cond: [['v1.0.0 のタグを付けた（メモ付き）', W => { const t = W.me.refs[TG + 'v1.0.0']; return t && W.me.db[t].t === 'tag' && S.peel(W.me, t) === at(W, 'main'); }], ['タグを、GitHubへ送った', W => !!W.hub.refs[TG + 'v1.0.0']], ['リリースを作った', W => W.hub.rel.some(r => r.tag === 'v1.0.0')]],
  hint: ['`git tag -a v1.0.0 -m "メモ"` で、メモ付きのタグになります。', 'タグは、ふつうの `git push` では送られません。`git push origin v1.0.0` と書きます。', '送ったら、「GitHub」の「リリース」で作ります。'], ans: ['git tag -a v1.0.0 -m "はじめての公開"', 'git push origin v1.0.0', 'web release v1.0.0'],
  why: '枝の名札は進みますが、**タグは動きません**。「公開したのは、この姿」と、ずっと指し続けます。番号は「大きな変更・機能の追加・小さな直し」の順に上げるのが習わしです。'
});
q('15-2', '急ぎの修正', {
  task: '公開中の **v1.0.0** で、ランプがつかない不具合が見つかりました。`main` には、まだ出せない作りかけがあります。v1.0.0 から **`hotfix`** の枝を作ってランプを**緑**にし、**v1.0.1** を付けて送ってください。`main` にも、直しを入れます。', set: [...B.部品, 'e からだ=橙 あたま=かんむり ランプ=消灯', 'git commit -am "公開の姿にした"', 'git tag -a v1.0.0 -m "はじめての公開"', 'e 手=ドリル', 'git commit -am "道具を作りかけ"', ...LINK, 'git push origin v1.0.0'], cmd: ['switch', 'add', 'commit', 'tag', 'push', 'merge', 'log', 'status'], name: ['hotfix', 'v1.0.1'], file: 'color.txt',
  cond: [['v1.0.1 で、ランプが緑', W => !!at(W, 'v1.0.1') && L(W, 'v1.0.1').lamp === '緑' && Z.isAnc(W.me, at(W, 'v1.0.0'), at(W, 'v1.0.1'))], ['v1.0.1 に、作りかけが入っていない', W => !!at(W, 'v1.0.1') && L(W, 'v1.0.1').hand === 'まる'], ['v1.0.1 を、GitHubへ送った', W => !!W.hub.refs[TG + 'v1.0.1']], ['main にも直しが入っている', W => L(W, 'main').lamp === '緑' && L(W, 'main').hand === 'ドリル']],
  hint: ['`git switch -c hotfix v1.0.0` で、タグの所から枝を作れます。', '直して記録したら、`git tag` で v1.0.1 を付け、`git push origin v1.0.1` で送ります。', 'さいごに main へ移り、`git merge hotfix` で、同じ直しを入れます。'], ans: ['git switch -c hotfix v1.0.0', 'e ランプ=緑', 'git add color.txt', 'git commit -m "ランプがつくようにした"', 'git tag -a v1.0.1 -m "ランプの不具合を直した"', 'git push origin v1.0.1', 'git switch main', 'git merge hotfix'],
  why: 'タグがあるから、**公開した姿から、すぐにやり直せました**。main への取り込みを忘れると、次の版で不具合が復活します。ここまでが1セットです。'
});

/* ================= 応用16：ちょっと置く・1つだけもらう ================= */
q('16-1', '急ぎの仕事が入った', {
  task: '`hat` で作業の途中ですが、`main` の色を急いで**赤**にしてほしいと言われました。書きかけを**横に置いて** `main` で記録し、戻ってきて**続きを出して**ください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e 手=ブラシ'], cmd: ['stash', 'switch', 'add', 'commit', 'status'],
  cond: [['main の先頭は、赤い姿', W => L(W, 'main').body === '赤' && L(W, 'main').hand === 'まる'], ['hat に戻っている', W => cur(W) === 'hat' && L(W, 'main').body === '赤'], ['書きかけのブラシが、机に戻っている', W => /手: ブラシ/.test(W.me.wt['parts.txt']) && cur(W) === 'hat' && L(W, 'main').body === '赤']],
  hint: ['そのまま `git switch main` すると、「書きかけが消える」と止められます。', '`git stash` で、書きかけを横のかごに置きます。', '戻ってきたら `git stash pop` で、かごから出します。'], ans: ['git stash', 'git switch main', 'e からだ=赤', 'git add color.txt', 'git commit -m "からだを赤にした"', 'git switch hat', 'git stash pop'],
  why: '`stash` は、**コミットするほどではない書きかけ**の、仮の置き場です。置いたまま忘れやすいので、長く置くなら、枝を作ってコミットするほうが安心です。'
});
q('16-2', '1つだけもらう', {
  task: '`dev` には作りかけが並んでいます。その中の「**ランプを直した**」だけを、いますぐ `main` にほしいです。**1つだけ**、もらってください。', set: [...B.部品, 'e ランプ=消灯', 'git commit -am "ランプが消えてしまった"', 'git switch -c dev', 'e 手=ドリル', 'git commit -am "道具を作りかけ"', 'e ランプ=緑', 'git commit -am "ランプを直した"', 'e 目=しかく', 'git commit -am "目も作りかけ"', 'git switch main'], cmd: ['cherry-pick', 'merge', 'log', 'show', 'status'],
  cond: [['main のランプが、緑になった', W => L(W, 'main').lamp === '緑'], ['作りかけは、入っていない', W => L(W, 'main').lamp === '緑' && L(W, 'main').hand === 'まる' && L(W, 'main').eye === 'まる'], ['増えたコミットは、1つだけ', W => cnt(W, 'main') === 5 && L(W, 'main').lamp === '緑']],
  hint: ['`git merge dev` だと、作りかけも全部入ってしまいます。', '`git cherry-pick` のあとに、棚の「ランプを直した」のケースをタップします。', 'どれか分からないときは、`git log --oneline --all` で名前を見ます。'], ans: ['git cherry-pick dev~1'],
  why: '`cherry-pick` は、**変更の中身を写して、新しいコミットを作ります**。元のコミットは dev に残っています。中身は同じでも、ハッシュはちがいます。'
});
q('16-3', '枝をまちがえた', {
  task: '`hat` の枝に入れるはずのコミットを2つ、まちがえて `main` に作りました。まだ送っていません。`hat` の枝へ**引っこし**させて、`main` は、GitHubと同じ所へ戻してください。', set: [...B.部品, ...LINK, 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e からだ=水色', 'git commit -am "ぼうしに合う色にした"'], cmd: ['branch', 'switch', 'reset', 'cherry-pick', 'status', 'log'], name: ['hat'],
  cond: [['hat に、2つのコミットがある', W => !!at(W, 'hat') && L(W, 'hat').head === 'ぼうし' && L(W, 'hat').body === '水色' && cnt(W, 'hat') === 5], ['main は、GitHubと同じ', W => at(W, 'main') === hat(W)], ['書きかけが残っていない', W => clean(W) && at(W, 'main') === hat(W)]],
  hint: ['先に、いまの場所に `hat` の名札を付けます。名札があれば、コミットはなくなりません。', 'そのあとで、main の名札を戻します。`git reset --hard origin/main` です。'], ans: ['git branch hat', 'git reset --hard origin/main'],
  why: 'コミットを運んだのではなく、**名札を付けかえただけ**です。「枝は、コミットを指す名札」と分かっていると、こういう場面で落ち着いて直せます。'
});

/* ================= 応用17：リベース ================= */
q('17-1', 'まっすぐな歴史にする', {
  task: '`hat` の2つのコミットを、いまの `main` の**先へ付けかえて**ください。そのあと `main` に合わせて、**枝分かれのない、まっすぐな歴史**にします。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e 手=ブラシ', 'git commit -am "ブラシを付けた"', 'git switch main', 'e からだ=緑', 'git commit -am "緑にした"', 'git switch hat'], cmd: ['rebase', 'switch', 'merge', 'log', 'status'],
  cond: [['main に、すべての変更が入った', W => { const a = L(W, 'main'); return a.body === '緑' && a.head === 'ぼうし' && a.hand === 'ブラシ'; }], ['歴史が、まっすぐ（マージコミットがない）', W => line(W.me, at(W, 'main')) && L(W, 'main').hand === 'ブラシ'], ['main の「緑にした」は、動いていない', W => Z.isAnc(W.me, old(W, 'main'), at(W, 'main')) && L(W, 'main').hand === 'ブラシ']],
  hint: ['いまは hat にいます。`git rebase main` で、hat のコミットを main の先へ作り直します。', 'そのあと main へ移って、`git merge hat`。早送りになります。'], ans: ['git rebase main', 'git switch main', 'git merge hat'],
  why: '**リベース**は、コミットを**別の場所に作り直す**ことです。灰色になったのが、元のコミットです。中身は同じでも、新しいコミットなので、ハッシュが変わっています。'
});
q('17-2', 'pullを、まっすぐに', {
  task: 'あきさんと自分が、同時に `main` を進めました。**マージコミットを作らずに**合わせて、送ってください。', set: [...B.部品, ...LINK, 'aki main からだ=赤 :: 赤にした', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'], cmd: ['pull', 'push', 'fetch', 'rebase', 'status', 'log'],
  cond: [['GitHubの main が、赤くてぼうし', W => HL(W).body === '赤' && HL(W).head === 'ぼうし'], ['歴史が、まっすぐ', W => line(W.hub, hat(W)) && HL(W).head === 'ぼうし'], ['手もとと、GitHubが同じ', W => at(W, 'main') === hat(W) && HL(W).head === 'ぼうし']],
  hint: ['Term 10では、`git pull --no-rebase` で合わせました。', '`git pull --rebase` は、自分のコミットを、もらった歴史の先に付け直します。'], ans: ['git pull --rebase', 'git push'],
  why: 'まだ送っていない自分のコミットなら、作り直してもだれも困りません。**小さな「mainを合わせました」のコミットが増えない**ので、この形を決まりにしているチームも多いです。'
});
q('17-3', '付けかえで、ぶつかった', {
  task: '`yellow` を、新しい `main` の先へ付けかえます。**色がぶつかる**ので、**黄色**に直して続けてください。この枝は前に送ってあるので、さいごに**安全な上書き**で送り直します。', set: [...B.部品, ...LINK, 'git switch -c yellow', 'e からだ=黄', 'git commit -am "黄色にした"', 'e 目=ほし', 'git commit -am "目をほしにした"', 'git push -u origin yellow', 'aki main からだ=赤 :: 赤にした'], cmd: ['fetch', 'rebase', 'add', 'push', 'status', 'log'],
  cond: [['yellow が、新しい main の先にある', W => !W.me.st && Z.isAnc(W.me, hat(W), at(W, 'yellow'))], ['色は黄色、目はほし', W => !W.me.st && L(W, 'yellow').body === '黄' && L(W, 'yellow').eye === 'ほし' && Z.isAnc(W.me, hat(W), at(W, 'yellow'))], ['GitHubの yellow も、同じ歴史', W => !W.me.st && hat(W, 'yellow') === at(W, 'yellow') && Z.isAnc(W.hub, hat(W), hat(W, 'yellow'))]],
  hint: ['まず `git fetch` で、新しい main を取り込みます。それから `git rebase origin/main` です。', '止まったら「ファイル」で直して `git add`。続けるときは、commit ではなく `git rebase --continue` です。', '作り直した枝は、ふつうの push では断られます。`git push --force-with-lease` を使います。'], ans: ['git fetch', 'git rebase origin/main', 'fix color.txt からだ=黄', 'git add color.txt', 'git rebase --continue', 'git push --force-with-lease'],
  why: '`--force-with-lease` は、**知らないうちに人が進めていたら止まる**、安全な上書きです。上書きするのは**自分だけの枝**にかぎります。みんなの main には、使いません。'
});

/* ================= 応用18：履歴を整える ================= */
q('18-1', '3つを、1つに', {
  task: '`hat` の3つのコミットは、どれも「ぼうしをのせる」作業です。見せる前に、**1つのコミットにまとめて**ください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e あたま=リボン', 'git commit -am "やっぱりリボン"', 'e あたま=ぼうし 口=おー', 'git commit -am "ぼうしに戻して、口も変えた"'], cmd: ['rebase', 'reset', 'commit', 'log', 'status'],
  cond: [['hat は、main から1つだけ先', W => !W.me.st && par(W, 'hat')[0] === at(W, 'main') && par(W, 'hat').length === 1], ['姿は、ぼうしと「おー」のまま', W => L(W, 'hat').head === 'ぼうし' && L(W, 'hat').mouth === 'おー' && !W.me.st && par(W, 'hat')[0] === at(W, 'main')], ['書きかけが残っていない', W => clean(W) && at(W, 'hat') !== old(W, 'hat')]],
  hint: ['`git rebase -i HEAD~3` で、3つのコミットの並びを書きかえられます。`main` と書いても同じです。', 'いちばん上は `pick` のまま、下の2つを `fixup` にすると、上のコミットにまとまります。'], ans: ['todo git rebase -i HEAD~3 :: pick 1, fixup 2, fixup 3'],
  why: '`fixup` は、前のコミットにまとめて、メモは捨てます。`squash` なら、メモも残します。**見る人に分かりやすい歴史**に整えてから、見せます。'
});
q('18-2', '並べかえて、1つ消す', {
  task: '3つのうち「**実験**」は、いりません。歴史から取りのぞいて、「**ぼうし**」が「**色**」より先に来るように、並べかえてください。', set: [...B.部品, 'git switch -c work', 'e からだ=紫', 'git commit -am "色を紫にした"', 'e 目=しかく', 'git commit -am "実験"', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'], cmd: ['rebase', 'log', 'status'],
  cond: [['「実験」が、歴史にない', W => !W.me.st && cnt(W, 'work') === cnt(W, 'main') + 2 && L(W, 'work').eye === 'まる'], ['ぼうし → 色 の順に並んでいる', W => !W.me.st && L(W, 'work').body === '紫' && L(W, 'work~1').body !== '紫' && L(W, 'work~1').head === 'ぼうし' && L(W, 'work~2').head !== 'ぼうし'], ['姿は、紫でぼうし', W => L(W, 'work').body === '紫' && L(W, 'work').head === 'ぼうし' && L(W, 'work').eye === 'まる']],
  hint: ['`git rebase -i HEAD~3` で、並びを開きます。**上が古いほう**です。', '「実験」は `drop`。行は、矢印で上下に動かせます。'], ans: ['todo git rebase -i HEAD~3 :: pick 3, pick 1, drop 2'],
  why: '別々のファイルを変えていたので、順番を変えても、ぶつかりませんでした。**コミットを小さく分けておく**と、こうして自由に組みかえられます。'
});
q('18-3', '1つを、2つに分ける', {
  task: '最後のコミットに、**色とぼうしの、2つの変更**がまざっています。1つずつのコミットに、分け直してください。', set: [...B.部品, 'e からだ=水色 あたま=ぼうし', 'git commit -am "いろいろ変えた"'], cmd: ['reset', 'add', 'commit', 'rebase', 'status', 'diff'],
  cond: [['「いろいろ変えた」が、なくなった', W => !all(W.me, at(W, 'main')).includes(old(W, 'main'))], ['2つのコミットに分かれた', W => cnt(W, 'main') === 5 && one(W, at(W, 'main')) && one(W, at(W, 'main~1'))], ['さいごの姿は、水色でぼうし', W => !all(W.me, at(W, 'main')).includes(old(W, 'main')) && clean(W) && L(W, 'main').body === '水色' && L(W, 'main').head === 'ぼうし']],
  hint: ['まず `git reset HEAD~1` で、コミットだけを取り消します。変更は、机に残ります。', 'あとは、Term 2と同じです。1つずつ乗せて、2回コミットします。'], ans: ['git reset HEAD~1', 'git add color.txt', 'git commit -m "からだを水色にした"', 'git add parts.txt', 'git commit -m "ぼうしをのせた"'],
  why: '大きなコミットは、**いったんほどいて**、作り直せます。入門で習った「選んで乗せる」が、ここでも生きています。'
});

/* ================= 応用19：救い出す・原因を探す ================= */
q('19-1', '消したコミットを、取り戻す', {
  task: 'まちがえて `git reset --hard` を打ち、コミットが**2つ消えて**しまいました。`git reflog` で探して、取り戻してください。', set: [...B.部品, 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e からだ=水色 目=ほし', 'git commit -am "仕上げた"', 'git reset --hard HEAD~2'], cmd: ['reflog', 'reset', 'log', 'status', 'branch'],
  cond: [['main に、5つのコミットが戻った', W => cnt(W, 'main') === 5], ['水色で、ぼうしをかぶり、ほしの目', W => { const a = L(W, 'main'); return a.body === '水色' && a.head === 'ぼうし' && a.eye === 'ほし'; }], ['机も、その姿になった', W => cnt(W, 'main') === 5 && clean(W)]],
  hint: ['`git reflog` は、名札が動いた記録です。いちばん上が、いまです。', '1つ前の場所は `HEAD@{1}` と書けます。', '`git reset --hard HEAD@{1}` で、消す前の所へ戻れます。'], ans: ['git reflog', 'git reset --hard HEAD@{1}'],
  why: 'コミットは、**名札が外れても、すぐには消えません**。手もとに、初期設定で少なくとも30日は残ります。「コミットしてあれば、たいてい救える」と覚えておきます。'
});
q('19-2', '消した枝を、戻す', {
  task: '合わせていない `crown` の枝を、`git branch -D` で**消してしまいました**。探し出して、同じ名前で戻してください。', set: [...B.部品, 'git switch -c crown', 'e あたま=かんむり', 'git commit -am "かんむりをのせた"', 'e からだ=紫', 'git commit -am "紫の王さま"', 'git switch main', 'git branch -D crown'], cmd: ['reflog', 'branch', 'switch', 'log', 'cherry-pick'], name: ['crown'],
  cond: [['crown の枝が、戻った', W => !!at(W, 'crown')], ['紫で、かんむりの姿', W => !!at(W, 'crown') && L(W, 'crown').head === 'かんむり' && L(W, 'crown').body === '紫'], ['main は、動いていない', W => at(W, 'main') === old(W, 'main') && !!at(W, 'crown')]],
  hint: ['`git reflog` の中から、「紫の王さま」をコミットした行を探します。左の7文字が、ハッシュです。', '`git branch crown ハッシュ` で、そこに名札を付け直せます。'], ans: ['git reflog', W => `git branch crown ${S.sh(W.me.log.HEAD.find(e => /紫の王さま/.test(e.m)).b)}`],
  why: '枝を消すのは、名札を外すだけ。**名札を付け直せば、元どおり**です。`git branch -D` の表示にも、消す前のハッシュが出ています。'
});
q('19-3', 'どこから壊れた？', {
  task: 'いまのロボットは、**故障**しています。はじめのころは、動いていました。ケースにはふたがしてあって、外からは見えません。`git bisect` で、**どのコミットから壊れたか**を見つけて、元の枝に戻ってください。', set: [...B.全部, 'e からだ=赤', 'git commit -am "赤にした"', 'e 目=ほし', 'git commit -am "目を変えた"', 'e あたま=リボン', 'git commit -am "リボンにした"', 'e ランプ=黄', 'git commit -am "ランプを変えた"', 'e 足=くるま', 'git commit -am "足を変えた"', 'e 口=おー', 'git commit -am "口を変えた"', 'e からだ=紫', 'git commit -am "紫にした"', 'e 手=はた', 'git commit -am "はたを持たせた"'], cmd: ['bisect', 'log', 'status', 'show'], veil: 1,
  cond: [['壊れはじめのコミットを見つけた', W => (W.me.st && W.me.st.hit === at(W, 'main~3')) || W.c.hit === at(W, 'main~3')], ['元の枝（main）に戻った', W => cur(W) === 'main' && !W.me.st && W.c.hit === at(W, 'main~3')]],
  hint: ['`git bisect start` で始めます。いまは壊れているので `git bisect bad`。動いていた、いちばん左のケースを `git bisect good` で教えます。', 'Gitが、まん中のコミットを机に出します。ロボットが動けば good、故障していれば bad です。', '見つかったら、`git bisect reset` で戻ります。'], ans: ['git bisect start', 'git bisect bad', 'git bisect good main~11', W => bis(W), W => bis(W), W => bis(W), W => bis(W), 'git bisect reset'],
  why: '12個を前から順に調べると、9回かかります。**半分ずつにしぼる**と、4回で見つかりました。1000個あっても、およそ10回です。コミットが小さいほど、原因もすぐ分かります。'
});
const bis = W => (W.me.st && W.me.st.hit ? '' : `git bisect ${RO.look(W.me.wt).bad.length ? 'bad' : 'good'}`);

/* ================= 応用20：Gitの中身 ================= */
q('20-1', '中身をたどる', {
  task: 'コミット、一覧、ファイル。Gitの中身は、ハッシュでつながっています。`git cat-file -p` でたどって、いまのコミットの **`face.txt` の中身**を表示してください。', set: [...B.全部, 'e 目=ハート', 'git commit -am "ハートの目にした"'], cmd: ['cat-file', 'log', 'rev-parse'],
  cond: [['コミットの中身を見た', W => W.c.cat && W.c.cat.includes('commit')], ['ファイルの一覧（tree）を見た', W => W.c.cat && W.c.cat.includes('tree')], ['face.txt の中身（blob）を見た', W => !!W.c.blobs && W.c.blobs.includes(W.me.idx['face.txt'])]],
  hint: ['はじめは `git cat-file -p HEAD` です。', '`tree` の行にあるハッシュを、次に見ます。結果に出たハッシュは、下の候補から選べます。', '一覧の `face.txt` の左にあるのが、中身（blob）のハッシュです。'], ans: ['git cat-file -p HEAD', W => `git cat-file -p ${S.sh(W.me.db[at(W, 'HEAD')].tree)}`, W => `git cat-file -p ${S.sh(W.me.idx['face.txt'])}`],
  why: '**commit → tree → blob**。この3種類で、歴史ができています。どれも、中身から計算した名前でしまわれるので、1文字でも変われば、別の名前になります。'
});
q('20-2', '名札を動かす', {
  task: '枝の正体は、コミットを指す名札です。コミットを作らずに、`old` の名札を、**はじめのコミット**へ動かしてください。', set: [...B.部品, 'git branch old'], cmd: ['branch', 'log', 'show-ref', 'switch'],
  cond: [['old が、はじめのコミットを指している', W => !!at(W, 'old') && !W.me.db[at(W, 'old')].p.length], ['main は、動いていない', W => at(W, 'main') === old(W, 'main') && at(W, 'old') !== at(W, 'main')]],
  hint: ['`git branch` に `-f` を付けると、すでにある名札を動かせます。', '`git branch -f old` のあとに、棚のいちばん左のケースをタップします。'], ans: ['git branch -f old main~2'],
  why: '枝を作るのも、動かすのも、消すのも、**40文字のハッシュを書きかえるだけ**です。だから一瞬で終わります。コミットもマージも reset も、さいごは名札を動かしているだけです。'
});
q('20-3', '卒業課題', {
  task: '仕上げです。**Issue #1** の「ぼうしをかぶらせてほしい」に応えてください。`main` は守られています。**枝を作り → 記録し → 送り → プルリクエスト → 検査と承認 → マージ**。さいごに、手もとの `main` も最新にします。', set: [...B.全部, ...CION, ...LINK, 'aki main からだ=水色 :: 水色にした', W => { G.HUB.issue(W, W.hub, { title: 'ぼうしをかぶらせてほしい', body: '外に出るので、日よけのぼうしがあるとうれしいです。', by: 'みお' }); W.hub.rule = { pr: true, check: true, n: 1 }; }], cmd: ['switch', 'pull', 'add', 'commit', 'push', 'status', 'log', 'branch'], web: ['issue', 'pr', 'act'], name: ['hat'], body: ['Fixes #1', 'ぼうしをのせました'], file: 'parts.txt',
  auto: W => { const p = W.hub.prs.find(x => x.st === 'open'); if (p && HL(W, p.head).head === 'ぼうし' && G.HUB.checks(W.hub, hat(W, p.head)).every(r => r.ok) && !p.rev.some(r => r.ok)) { G.HUB.review(W, W.hub, p, { by: 'けん', ok: true, t: '検査も緑ですね。とてもよいです。' }); return 'けんさんが、承認しました'; } },
  cond: [['GitHubの main が、ぼうしの姿', W => HL(W).head === 'ぼうし' && HL(W).body === '水色'], ['検査と承認を通して、マージした', W => W.hub.prs.some(p => p.st === 'merged' && p.rev.some(r => r.ok))], ['Issue #1 が閉じた', W => W.hub.issues[0].st === 'closed'], ['手もとの main も、最新', W => at(W, 'main') === hat(W) && HL(W).head === 'ぼうし']],
  hint: ['まず `git pull` で、main を最新にしておくと、あとが楽です。', '`git switch -c hat` → ぼうしをのせる → add → commit → `git push -u origin hat`。', 'プルリクエストの説明に `Fixes #1` を選びます。マージしたら、main に移って `git pull` です。'], ans: ['git pull', 'git switch -c hat', 'e あたま=ぼうし', 'git add parts.txt', 'git commit -m "ぼうしをのせた"', 'git push -u origin hat', 'web pr hat :: ぼうしをのせる :: Fixes #1', 'web merge 2', 'git switch main', 'git pull'],
  why: 'おめでとうございます。これが、世界中のチームが毎日くり返している流れです。**小さく変えて、記録して、見てもらって、合わせる**。もう、自分の手でできます。このあとの「発展」は、必要になったときに開いてください。'
});

/* ---- 2つ以上の作業フォルダ、もう1台のPCを見る物さし ---- */
const mine = W => (W.pc ? W.you : W.me), yours = W => (W.pc ? W.me : W.you), RL = (R, r) => { const h = R && S.rev(R, r || 'HEAD'); return h ? RO.look(G.HUB.files(R, h)) : { has: {}, more: [] }; }, dirOf = (W, b) => S.folders(W.me).find(f => f.b === b), alone = W => S.folders(W.me).length === 1, sentBox = W => (W.sent || []).filter(x => !x.pc && x.k === 'box').map(x => S.inside(W, yours(W).out[x.n])).filter(Boolean), has = (R, h, f) => f in G.HUB.files(R, h);
/* 前に渡した箱は片づけておく */
const sweep = W => { W.me.out = {}; W.you.out = {}; W.sent = []; }, MIDORI = ['you みどり製作所', 'git bundle create ../robo.bundle --all', 'give! robo.bundle', '@ git clone robo.bundle', sweep];

/* ================= 発展21：作業場所を増やす（worktree） ================= */
q('21-1', 'となりのフォルダで直す', {
  task: '`hat` で書きかけの途中に、`main` の色を急いで**赤**にしてほしいと頼まれました（16-1と同じ場面です）。こんどは書きかけを動かさず、**となりに `../robo-fix` というフォルダ**を作って `main` を開き、そこで直してください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e 手=ブラシ'], cmd: ['worktree', 'cd', 'add', 'commit', 'status', 'switch', 'branch'], file: 'color.txt', dir: ['../robo-fix'],
  cond: [['となりのフォルダで、main を開いた', W => did(W, /^git worktree add/) && (!alone(W) || L(W, 'main').body === '赤')], ['main が、赤い姿になった', W => L(W, 'main').body === '赤'], ['hat の机は、書きかけのまま', W => { const f = dirOf(W, 'hat'); return L(W, 'main').body === '赤' && !!f && RO.look(f.wt).hand === 'ブラシ' && at(W, 'hat') === old(W, 'hat') && !W.me.stash.length; }]],
  hint: ['`git worktree add` のあとに、新しいフォルダの場所と、開きたい枝を書きます。', '`cd ../robo-fix` で、となりのフォルダへ移ります。机のまん中の、小さなロボットをタップしても移れます。', '移った先で、色を赤にして、いつもどおり add と commit をします。'], ans: ['git worktree add ../robo-fix main', 'cd ../robo-fix', 'e からだ=赤', 'git add color.txt', 'git commit -m "からだを赤にした"'],
  why: '**作業フォルダ（worktree）は、いくつでも作れます**。歴史は1つを共有しているので、どちらで記録しても、同じ棚に並びます。書きかけを片づけずに、別の仕事ができます。'
});
q('21-2', '終わった机を、片づける', {
  task: '`robo-fix` のフォルダで、`fix` の直しが終わっています。`main` に**取り込んで**から、いらなくなった**フォルダと枝を、両方とも**片づけてください。', set: [...B.部品, 'git worktree add -b fix ../robo-fix', 'cd ../robo-fix', 'e ランプ=黄', 'git commit -am "ランプを黄色にした"', 'cd ../robo'], cmd: ['merge', 'worktree', 'branch', 'status', 'log'],
  cond: [['main に、直しが入った', W => L(W, 'main').lamp === '黄'], ['となりのフォルダが、なくなった', W => L(W, 'main').lamp === '黄' && alone(W)], ['fix の名札も、外れた', W => L(W, 'main').lamp === '黄' && !at(W, 'fix')]],
  hint: ['先に `git merge fix` で、直しを `main` に入れます。', 'フォルダは `git worktree remove` で片づけます。', '枝の名札は、フォルダで開いている間は外せません。**フォルダ → 枝** の順に片づけます。'], ans: ['git merge fix', 'git worktree remove ../robo-fix', 'git branch -d fix'],
  why: 'フォルダを片づけても、**枝とコミットは残ります**。枝もいらなければ、あとから外します。手で削除するより、`git worktree remove` のほうが、書きかけが残っていないかも確かめてくれます。'
});
q('21-3', '公開した版を、横で直す', {
  task: '公開中の **v1.0.0** で、ランプがつかないと連絡がありました。`main` の机は**書きかけのまま**、となりに v1.0.0 から **`hotfix`** の枝を開いて、ランプを**緑**に直し、**v1.0.1** を付けます。そのあと `main` にも取り込んで、となりのフォルダを片づけてください。', set: [...B.部品, 'e からだ=橙 ランプ=消灯', 'git commit -am "公開の姿にした"', 'git tag -a v1.0.0 -m "はじめての公開"', 'e 手=ドリル', 'git commit -am "ドリルを作りかけ"', 'e あたま=かんむり'], cmd: ['worktree', 'cd', 'commit', 'tag', 'merge', 'status', 'log', 'branch'], name: ['hotfix', 'v1.0.1'], dir: ['../robo-hot'], file: 'color.txt',
  cond: [['v1.0.1 で、ランプが緑', W => { const a = L(W, 'v1.0.1'); return a.lamp === '緑' && a.hand !== 'ドリル'; }], ['main にも、直しが入っている', W => { const a = L(W, 'main'); return a.lamp === '緑' && a.hand === 'ドリル'; }], ['main の机は、書きかけのまま', W => { const f = dirOf(W, 'main'); return !!at(W, 'v1.0.1') && !!f && RO.look(f.wt).head === 'かんむり' && L(W, 'main').head !== 'かんむり'; }], ['となりのフォルダを、片づけた', W => !!at(W, 'v1.0.1') && alone(W)]],
  hint: ['`git worktree add -b hotfix ../robo-hot v1.0.0` で、**新しい枝を作りながら**、その版を開けます。', '移って直し、`git commit -am` で記録したら、`git tag -a v1.0.1` を付けます。', '`cd ../robo` で戻って `git merge hotfix`。さいごに `git worktree remove` です。'], ans: ['git worktree add -b hotfix ../robo-hot v1.0.0', 'cd ../robo-hot', 'e ランプ=緑', 'git commit -am "ランプを緑にした"', 'git tag -a v1.0.1 -m "不具合を直した"', 'cd ../robo', 'git merge hotfix', 'git worktree remove ../robo-hot'],
  why: '`-b` を付けると、**枝を作る・フォルダを作る・開く**を、1回でできます。公開した版と、開発中の姿を**並べて動かせる**ので、見くらべながら直せるのも、よいところです。'
});

/* ================= 発展22：箱に詰めて渡す（bundle） ================= */
q('22-1', '歴史ごと、箱に詰める', {
  task: '協力会社の**みどり製作所**とは、GitHubを共有していません。そこで、リポジトリを**歴史ごと、1つのファイル**に詰めて渡します。`git bundle` で箱を作って渡し、相手のPCで開いてください。', set: [...B.部品, 'git switch -c hat', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'git switch main', 'you みどり製作所'], cmd: ['bundle', 'clone', 'switch', 'status', 'log'], box: ['../robo.bundle'],
  cond: [['みどり製作所の机に、ロボットが出た', W => yours(W).on && !!RO.look(yours(W).wt).body], ['歴史も、全部届いた', W => all(yours(W), S.rev(yours(W), 'origin/main')).length === 3], ['hat の枝も、届いた', W => !!(S.rev(yours(W), 'origin/hat') || S.rev(yours(W), 'hat'))]],
  hint: ['`git bundle create` のあとに、箱の名前と、詰める物を書きます。全部なら `--all` です。', '箱ができたら「robo.bundle」を押して、渡します。', '相手のPCでは、GitHubのURLのかわりに、箱の名前で `git clone` します。'], ans: ['git bundle create ../robo.bundle --all', 'give robo.bundle', 'git clone robo.bundle'],
  why: '**bundle は、リポジトリをまるごと1つのファイルにした箱**です。ネットがつながらなくても、共有フォルダやUSBメモリで渡せます。相手は、GitHubと同じように clone や pull ができます。'
});
q('22-2', '増えた分だけ、渡す', {
  task: 'みどり製作所には、前に **v1.0.0** まで渡してあります。そのあとに作った**2つのコミットだけ**を箱に詰めて渡し、相手の `main` を最新にしてください。', set: [...B.部品, 'git tag -a v1.0.0 -m "はじめての公開"', ...MIDORI, 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"', 'e からだ=橙', 'git commit -am "だいだい色にした"'], cmd: ['bundle', 'pull', 'fetch', 'merge', 'log', 'status'], box: ['../update.bundle'],
  cond: [['箱に入れたのは、増えた分だけ', W => sentBox(W).some(b => b.need.length && b.commits.length === 2)], ['みどり製作所の main が、最新', W => S.rev(yours(W), 'main') === S.rev(mine(W), 'main')], ['机も、その姿になった', W => { const a = RO.look(yours(W).wt); return a.head === 'ぼうし' && a.body === '橙'; }]],
  hint: ['範囲は `前に渡した所..いまの所` と書きます。ここでは `v1.0.0..main` です。', '渡したら、相手のPCで `git bundle verify` を使うと、開ける箱かどうかが分かります。', '`git pull` に、箱の名前と、枝の名前 `main` を続けます。'], ans: ['git bundle create ../update.bundle v1.0.0..main', 'give update.bundle', 'git pull ../update.bundle main'],
  why: '続きだけの箱は、**前提のコミットを持っている相手だけ**が開けます。だから「**どこまで渡したか**」を覚えておくことが大事です。渡した所にタグを付けておくと、次も迷いません。'
});
q('22-3', '返ってきた直しを、もらう', {
  task: 'みどり製作所が、直しを `fix.bundle` に詰めて**送り返して**くれました。中の枝 `fix` を、**手もとの枝として取り出し**、何が変わったかを見てから、`main` に合わせてください。', set: [...B.部品, 'git tag -a v1.0.0 -m "はじめての公開"', ...MIDORI, '@ git switch -c fix', '@ e ランプ=赤', '@ git commit -am "ランプを赤にした"', '@ e 手=ハサミ', '@ git commit -am "ハサミを付けた"', '@ git bundle create ../fix.bundle main..fix', '@ give! fix.bundle', 'e からだ=水色', 'git commit -am "水色にした"'], cmd: ['fetch', 'bundle', 'log', 'diff', 'merge', 'pull', 'branch'],
  cond: [['直しを、枝 fix として取り出した', W => !!at(W, 'fix')], ['main に、直しが入った', W => { const a = L(W, 'main'); return a.lamp === '赤' && a.hand === 'ハサミ'; }], ['自分の変更も、残っている', W => { const a = L(W, 'main'); return a.lamp === '赤' && a.body === '水色'; }]],
  hint: ['箱は、GitHubのように `git fetch` で開けます。', '`git fetch ../fix.bundle fix:fix` は「箱の中の fix を、手もとの fix として取り出す」という意味です。', '`git diff main fix` や `git log` で見てから、`git merge fix` です。'], ans: ['git fetch ../fix.bundle fix:fix', 'git diff main fix', 'git merge fix'],
  why: '`fix:fix` は「**相手の枝：手もとの枝**」です。いきなり pull せず、枝として取り出せば、**中身を見てから**取り込めます。社外から届いた物なら、なおさらです。'
});

/* ================= 発展23：渡し方を選ぶ（archive・format-patch・am） ================= */
q('23-1', 'ファイルだけを、渡す', {
  task: '**お客さん**は、Gitを使っていません。公開した **v1.0.0** の**ファイルだけ**を `robo.zip` にまとめて、渡してください。作りかけのドリルは、入れてはいけません。', set: [...B.全部, 'e からだ=橙 あたま=かんむり', 'git commit -am "公開の姿にした"', 'git tag -a v1.0.0 -m "はじめての公開"', 'e 手=ドリル', 'git commit -am "ドリルを作りかけ"', 'e 目=ハート', 'you お客さん -'], cmd: ['archive', 'bundle', 'log', 'status'], zip: ['../robo.zip'], box: ['../robo.bundle'],
  cond: [['お客さんの手もとに、ロボットが出た', W => !!RO.look(W.you.wt).body], ['作りかけのない、v1.0.0 の姿', W => { const a = RO.look(W.you.wt); return a.body === '橙' && a.head === 'かんむり' && a.hand !== 'ドリル' && a.eye !== 'ハート'; }]],
  hint: ['`git archive` は、あるコミットのファイルだけを取り出して、まとめます。', '`-o` のあとに作るファイルの名前、さいごに、どの版かを書きます。'], ans: ['git archive -o ../robo.zip v1.0.0', 'give robo.zip'],
  why: '`git archive` に入るのは、**そのコミットのファイルだけ**です。歴史も、書きかけも、`.gitignore` で無視した物も入りません。フォルダを手で zip にするより、入れまちがいがありません。'
});
q('23-2', '1つの直しを、手紙で', {
  task: 'みどり製作所がほしいのは「**lamp: ランプを赤にした**」の**1つだけ**です。このコミットを**手紙（パッチ）**にして渡し、相手のPCで取り込んでください。', set: [...B.部品, 'git tag -a v1.0.0 -m "はじめての公開"', ...MIDORI, 'e 手=ドリル', 'git commit -am "try: ドリルを作りかけ"', 'e ランプ=赤', 'git commit -am "lamp: ランプを赤にした"', 'e からだ=桃', 'git commit -am "wip: 桃色をためす"'], cmd: ['format-patch', 'am', 'log', 'show', 'status', 'bundle'], box: ['../lamp.bundle'],
  cond: [['みどり製作所の main で、ランプが赤', W => RL(yours(W), 'main').lamp === '赤'], ['ほかの変更は、入っていない', W => { const a = RL(yours(W), 'main'); return a.lamp === '赤' && a.body === '青' && a.hand === 'まる'; }], ['書いた人の名前が、残っている', W => { const Y = yours(W), k = Y.db[S.rev(Y, 'main')]; return RL(Y, 'main').lamp === '赤' && k.a.n === 'わたし' && k.c.n === 'みどり'; }]],
  hint: ['`git format-patch -1` のあとに、そのコミットを続けます。`-1` は「1つだけ」という意味です。', 'できた `0001-lamp.patch` を渡します。', '相手のPCでは `git am` に、手紙の名前を続けます。'], ans: ['git format-patch -1 main~1', 'give 0001-lamp.patch', 'git am ../0001-lamp.patch'],
  why: 'パッチは、**変わった行と、メモと、書いた人**が書いてある文字のファイルです。メールに付けて送れます。`git am` で取り込むと、コミットとして記録されます。cherry-pick を、離れた場所どうしでしたことになります。'
});
q('23-3', '相手に合わせて、渡し分ける', {
  task: '3つの相手に、渡す物を用意してください。**お客さん**は、Gitなしで **v1.0.0 のファイルだけ**。**みどり製作所**は、**歴史ごと全部**。**あおば電機**は、いちばん新しい「lamp」の**直し1つだけ**です。', set: [...B.部品, 'e からだ=橙', 'git commit -am "公開の姿にした"', 'git tag -a v1.0.0 -m "はじめての公開"', 'e ランプ=赤', 'git commit -am "lamp: ランプを赤にした"'], cmd: ['archive', 'bundle', 'format-patch', 'log', 'status'], zip: ['../robo.zip'], box: ['../robo.bundle'],
  cond: [['お客さん：v1.0.0 のファイルだけ', W => S.parcels(W, W.me).some(x => x.k === 'zip' && S.unzip(x.t).h === at(W, 'v1.0.0'))], ['みどり製作所：歴史が全部入った箱', W => S.parcels(W, W.me).some(x => { const b = x.k === 'box' && S.inside(W, x.t); return b && !b.need.length && b.refs.HEAD && b.refs[H + 'main'] === at(W, 'main'); })], ['あおば電機：lamp の手紙が1つ', W => { const l = S.parcels(W, W.me).filter(x => x.k === 'mail'); return l.length === 1 && /^lamp/.test(S.openLetter(l[0].t).s); }]],
  hint: ['ファイルだけなら `git archive`、歴史ごとなら `git bundle`、直し1つなら `git format-patch` です。', '`git bundle create ../robo.bundle --all`。`--all` なら、はじめに開く枝の印（HEAD）も入ります。', 'いちばん新しいコミットの手紙は、`git format-patch -1` だけで作れます。'], ans: ['git archive -o ../robo.zip v1.0.0', 'git bundle create ../robo.bundle --all', 'git format-patch -1'],
  why: '選ぶ目安は、**相手がGitを使うか、歴史が要るか**です。使わない人には zip。続きをいっしょに作る相手には bundle。変更を1つ提案するだけなら、パッチが軽くて確かです。'
});

/* ================= 発展24：渡す前に確かめる ================= */
const KEY = [...B.顔, 'w key.txt ABCD-1234-秘密', 'git add .', 'git commit -m "通信の準備をした"', F('parts.txt'), 'git add .', 'git commit -m "手足をつけた"', 'd key.txt', 'git commit -am "いらない物を片づけた"', 'e あたま=ぼうし', 'git commit -am "ぼうしをのせた"'];
q('24-1', '歴史の中を、点検する', {
  task: '社外に渡す前の点検です。いまのフォルダに、鍵はありません。でも、**歴史の中**はどうでしょう。`key.txt` を**はじめて入れてしまった**コミットを見つけて、棚から選んでください。', set: KEY, cmd: ['log', 'show', 'status'], ask: 'これに決める', mute: 1,
  cond: [['鍵が入ったコミットを選んだ', W => W.c.ans === at(W, 'main~3')]],
  hint: ['`git log` のさいごに `-- ファイル名` を付けると、そのファイルを変えたコミットだけが出ます。', '`git log --oneline -- key.txt` と打ちます。いまはないファイルも、調べられます。', '出てきたうちの、**古いほう（下）**が、入れてしまったコミットです。棚のケースをタップして選びます。'], ans: ['git log --oneline -- key.txt', 'pick main~3'],
  why: '「消した」コミットをしても、**消す前の姿は、歴史に残っています**。歴史ごと渡せば、鍵も渡ります。渡す前に、`git log -- ファイル名` で確かめる習慣を付けましょう。'
});
q('24-2', '鍵を、歴史から消す', {
  task: 'みどり製作所へ、歴史ごと渡します。でも、途中のコミットに `key.txt` が残っています。いまいるのは、**渡すために写したフォルダ** `robo-out` です。鍵を**すべてのコミットから消して**、箱に詰めて渡してください。', set: [...KEY, 'you みどり製作所', SC.copied, W => { W.stay = 1; }], cmd: ['filter-repo', 'bundle', 'log', 'status'], box: ['../robo.bundle'],
  cond: [['どのコミットにも、鍵がない', W => Object.values(W.me.refs).every(r => all(W.me, S.peel(W.me, r)).every(h => !has(W.me, h, 'key.txt')))], ['ほかの記録は、残っている', W => { const a = L(W, 'main'); return cnt(W, 'main') >= 4 && a.head === 'ぼうし' && a.eye === 'まる' && !all(W.me, at(W, 'main')).some(h => has(W.me, h, 'key.txt')); }], ['鍵の入っていない箱を、渡した', W => sentBox(W).some(b => !b.need.length && b.refs.HEAD) && sentBox(W).every(b => b.commits.every(h => !has(S.pool(W), h, 'key.txt')))]],
  hint: ['`git filter-repo` は、歴史を全部作り直して、決めたファイルを取りのぞく道具です。', '`--path key.txt` で「このファイル」、`--invert-paths` で「それ**以外**を残す」という意味になります。', '終わったら、いつもどおり `git bundle create ../robo.bundle --all` で詰めて、渡します。'], ans: ['git filter-repo --path key.txt --invert-paths', 'git bundle create ../robo.bundle --all', 'give robo.bundle'],
  why: 'コミットを**全部作り直した**ので、ハッシュが変わりました。だから、仕事用のフォルダではなく、写しの中でします。**一度でも外に出た鍵**は、歴史から消すより先に、無効にして作り直します。'
});
q('24-3', '仕上げ：社外と、ひとまわり', {
  task: 'みどり製作所と、ひとまわりします。前に渡した **v1.0.0** から**増えた分だけ**を、箱に詰めて渡してください。すると、直しの入った **`fix.bundle`** が返ってきます。枝 `fix` として取り出し、`main` に合わせて、**v1.1.0** のタグを付けます。', set: [...B.全部, 'git tag -a v1.0.0 -m "はじめての公開"', ...MIDORI, 'e からだ=緑', 'git commit -am "みどり色にした"', 'e あたま=プロペラ', 'git commit -am "プロペラを付けた"', W => { W.stay = 1; }], cmd: ['bundle', 'fetch', 'log', 'diff', 'merge', 'tag', 'status'], box: ['../update.bundle'], name: ['v1.1.0'],
  auto: W => { const x = (W.sent || []).filter(q => !q.pc && q.k === 'box').pop(); if (W.c.back || !x || W.c.tried === W.sent.length) return; W.c.tried = W.sent.length; S.swap(W); let r; try { r = S.run(W, `git pull ../${x.n} main`); if (r.ok && RL(W.me, 'main').head === 'プロペラ') { for (const l of ['git switch -c fix', 'e 足=車輪 ランプ=黄', 'git commit -am "車輪にして、ランプを黄色にした"', 'git bundle create ../fix.bundle main..fix', 'give! fix.bundle']) SC.step(W, l); W.c.back = 1; } } finally { S.swap(W); } return W.c.back ? `**みどり製作所**から、直しの入った \`fix.bundle\` が返ってきました` : '!みどり製作所から「**箱が開けません**」と連絡がありました。v1.0.0 の続きから、詰め直します'; },
  cond: [['増えた分だけを、渡した', W => !!W.c.back && sentBox(W).some(b => b.need.length && b.commits.length === 2)], ['返ってきた直しが、main に入った', W => { const a = L(W, 'main'); return a.foot === '車輪' && a.lamp === '黄' && a.head === 'プロペラ'; }], ['v1.1.0 の札が、その姿に付いた', W => { const a = L(W, 'v1.1.0'); return !!at(W, 'v1.1.0') && a.foot === '車輪'; }]],
  hint: ['詰める範囲は `v1.0.0..main` です。できた箱を渡します。', '返ってきたら `git fetch ../fix.bundle fix:fix` で、枝として取り出します。', '`git merge fix` のあと、`git tag -a v1.1.0 -m "…"` です。'], ans: ['git bundle create ../update.bundle v1.0.0..main', 'give update.bundle', 'git fetch ../fix.bundle fix:fix', 'git merge fix', 'git tag -a v1.1.0 -m "みどり製作所の直しを入れた"'],
  why: 'これで、**GitHubが使えない相手とも**、歴史をそろえながら、いっしょに作れます。覚えておくのは「どこまで渡したか」と「**渡す前に、歴史の中も確かめる**」の2つです。'
});

/* ================= 行きちがいへの声かけ =================
   ありがちなまちがいで、進めなくなったときだけ出す。[いまの姿, 伝えること, 1なら課題の欄だけ]。上から順に、はじめに当てはまった1つ。
   BK は「1つ戻してから、やり直す」形。tools/check.mjs が、手本では出ないこと、まちがいでは出ることを確かめる */
const BK = t => `右上の矢印で戻して、${t}`, gone = (W, f, v) => !(W.me.wt[f] || '').includes(v), joined = W => !W.me.st && par(W, 'main').length === 2, on = (W, f) => W.me.on && st(W).st.some(x => x[1] === f), pmain = W => RL(yours(W), 'main'), boxes = W => S.parcels(W, W.me).filter(x => x.k === 'box').map(x => S.inside(W, x.t));
const SLIP = {
  '2-1': [[W => L(W).eye === 'ほし', `目の変更まで、記録に入りました。${BK('`color.txt` だけを乗せます。')}`], [W => on(W, 'face.txt'), `目の変更も、ステージに乗っています。${BK('`color.txt` だけを乗せます。')}`, 1]],
  '2-2': [[W => cnt(W) === 4 && L(W).body === '赤' && L(W).head === 'ぼうし', `2つとも、1つのコミットに入りました。${BK('1つずつ乗せます。')}`], [W => on(W, 'color.txt') && on(W, 'parts.txt'), `2つとも、ステージに乗っています。${BK('1つずつ乗せます。')}`, 1]],
  '2-3': [[W => cnt(W) > 2 && L(W).body === '赤', `記録されたのは、**赤い姿**です。ステージには、add した時の姿が乗っています。${BK('もう一度 `git add` します。')}`], [W => cnt(W) > 3, `赤い姿のコミットが、あいだに残っています。${BK('1回のコミットで記録します。')}`]],
  '3-1': [[W => /ｓ/.test(txt(W, 'HEAD', 'README.md')), `打ちまちがいのある \`README.md\` まで、記録されました。${BK('ほかの2つだけを乗せます。')}`], [W => on(W, 'README.md'), `打ちまちがいのある \`README.md\` も、ステージに乗っています。${BK('ほかの2つだけを乗せます。')}`, 1]],
  '4-1': [[W => cnt(W) > 4 && L(W).eye !== 'まる', `故障した顔まで、記録されました。${BK('先に `git restore face.txt` をします。')}`], [W => L(W).body === '青' && gone(W, 'color.txt', '赤'), `赤い色まで、元に戻りました。${BK('`face.txt` だけを戻します。')}`], [W => on(W, 'face.txt'), `故障した顔も、ステージに乗っています。${BK('先に `git restore face.txt` をします。')}`, 1]],
  '4-2': [[W => cnt(W) > 4 && L(W).eye === 'ハート', `目の変更も、いっしょに記録されました。${BK('先に `git restore --staged face.txt` で下ろします。')}`], [W => gone(W, 'face.txt', 'ハート'), `机の書きかけまで、消えました。${BK('`--staged` を付けて下ろします。')}`]],
  '4-3': [[W => cnt(W) > 5, `コミットが、1つ増えました。${BK('`git commit --amend` を使います。')}`], [W => at(W, 'main') !== old(W, 'main') && L(W).body !== '黄', '直前のコミットに、まだ色が入っていません。`git add color.txt` で乗せて、もう一度 `--amend` します。']],
  '5-1': [[W => fl(W, 'HEAD')['robot.log'] != null || fl(W, 'HEAD')['memo.tmp'] != null, `ログやメモまで、記録されました。${BK('先に `.gitignore` を作ります。')}`], [W => !('robot.log' in W.me.wt) || !('memo.tmp' in W.me.wt), `消しても、動かすたびに、また出てきます。${BK('`.gitignore` に名前を書きます。')}`]],
  '5-2': [[W => !('key.txt' in W.me.wt), `手もとの \`key.txt\` まで、消えました。${BK('`git rm --cached` を使います。')}`], [W => cnt(W) > 4 && 'key.txt' in fl(W, 'HEAD'), 'もう記録に入っている `key.txt` には、無視の決まりが効きません。`git rm --cached key.txt` で外して、コミットします。']],
  '6-1': [[W => at(W, 'main') !== old(W, 'main'), `\`main\` に、記録されました。${BK('先に `git switch -c hat` で、枝を作ります。')}`]],
  '6-2': [[W => at(W, 'hat') !== old(W, 'hat'), `\`hat\` に、記録されました。${BK('先に `git switch main` で、移ります。')}`]],
  '6-3': [[W => at(W, 'main') !== old(W, 'main'), `\`main\` に、記録されました。${BK('先に `git switch -c drill` で、枝を作ります。')}`], [W => !at(W, 'drill') && gone(W, 'parts.txt', 'ドリル'), `書きかけのドリルが、消えました。${BK('そのまま、枝を作ります。')}`]],
  '7-2': [[W => at(W, 'hat') !== old(W, 'hat'), `\`hat\` のほうに、合わさりました。${BK('先に `git switch main` で、移ります。')}`]],
  '8-1': [[W => joined(W) && L(W, 'main').body !== '黄', `黄色にならないまま、マージが終わりました。${BK('「ファイル」で、黄色を選びます。')}`]],
  '8-2': [[W => joined(W) && Z.marked(txt(W, 'main', 'README.md')), `印が残ったまま、記録されました。${BK('「ファイル」で、両方を選びます。')}`], [W => joined(W) && !(/車輪/.test(txt(W, 'main', 'README.md')) && /手をふり/.test(txt(W, 'main', 'README.md'))), `片方の行が、なくなりました。${BK('「ファイル」で、両方を選びます。')}`]],
  '8-3': [[W => Z.isAnc(W.me, old(W, 'red'), at(W, 'main')), `\`red\` が、合わさりました。${BK('`git merge --abort` で、いったんやめます。')}`]],
  '10-2': [[W => !subj(W.hub, hat(W)).includes('赤にした'), `あきさんのコミットが、GitHubから消えました。${BK('先に `git pull` で合わせます。')}`]],
  '10-3': [[W => at(W, 'main') === hat(W) && !did(W, /^git (diff|log|show) .*origin\/main/), `中身を見る前に、合わさりました。${BK('`git fetch` で、取り込むだけにします。')}`]],
  '11-1': [[W => !W.hub.prs.length && HL(W).head === 'ぼうし', `プルリクエストを通さずに、\`main\` へ入りました。${BK('`hat` の枝を送ります。')}`]],
  '12-3': [[W => pr(W, 2).st === 'merged', `まちがいのあるほうまで、\`main\` に入りました。${BK('けんさんの変更を、もう一度読みます。')}`]],
  '14-1': [[W => HL(W).head !== 'ぼうし', `ぼうしまで、消えました。${BK('`git revert` で、1つだけ打ち消します。')}`]],
  '14-2': [[W => cnt(W, 'main') > 4, `打ち消すコミットが、増えました。${BK('`git reset HEAD~1` で、コミットだけを取り消します。')}`], [W => at(W, 'main') === hat(W) && gone(W, 'color.txt', '桃'), `変更まで、消えました。${BK('`--hard` を付けずに打ちます。')}`]],
  '14-3': [[W => at(W, 'main') === hat(W) && !clean(W), '名札は戻りましたが、変更が机に残っています。捨てるには、`git reset --hard` を使います。']],
  '15-1': [[W => { const t = W.me.refs[TG + 'v1.0.0']; return !!t && W.me.db[t].t !== 'tag'; }, `メモのない札になりました。${BK('`git tag -a` で作ります。')}`]],
  '15-2': [[W => !!at(W, 'v1.0.1') && L(W, 'v1.0.1').hand === 'ドリル', `v1.0.1 に、作りかけのドリルが入りました。${BK('`v1.0.0` から枝を作ります。')}`]],
  '16-2': [[W => cnt(W, 'main') > 5, `作りかけまで、入りました。${BK('`git cherry-pick` で、1つだけもらいます。')}`]],
  '16-3': [[W => at(W, 'main') === hat(W) && !at(W, 'hat'), `2つのコミットに、名札がなくなりました。${BK('先に `git branch hat` で、名札を付けます。')}`]],
  '17-1': [[W => !line(W.me, at(W, 'hat')) || !line(W.me, at(W, 'main')), `マージコミットが、できました。${BK('`git rebase main` で、付けかえます。')}`]],
  '17-2': [[W => !line(W.me, at(W, 'main')), `マージコミットが、できました。${BK('`git pull --rebase` で合わせます。')}`]],
  '18-1': [[W => !W.me.st && par(W, 'hat')[0] === at(W, 'main') && !/おー/.test(L(W, 'hat').mouth || '') && cnt(W, 'hat') === cnt(W, 'main') + 1, `あとの2つの変更まで、なくなりました。${BK('`drop` ではなく `fixup` を選びます。')}`]],
  '18-3': [[W => cnt(W, 'main') === 3 && gone(W, 'color.txt', '水色'), `変更まで、消えました。${BK('`--hard` を付けずに打ちます。')}`]],
  '19-3': [[W => did(W, /^git bisect reset/) && !W.c.hit, `見つかる前に、終わりました。${BK('good か bad を、答え続けます。')}`]],
  '21-1': [[W => alone(W) && L(W, 'main').body === '赤' && !did(W, /^git worktree add/), `16-1のやり方で、できました。こんどは、書きかけを動かさない方法です。${BK('`git worktree add` を使います。')}`], [W => at(W, 'hat') !== old(W, 'hat'), `\`hat\` に、記録されました。\`main\` を開いているのは、となりのフォルダです。${BK('`cd` で移ります。')}`]],
  '21-2': [[W => !at(W, 'fix') && L(W, 'main').lamp !== '黄', `合わせる前に、\`fix\` の名札が外れました。${BK('先に `git merge fix` をします。')}`]],
  '21-3': [[W => !at(W, 'v1.0.1') && at(W, 'main') !== old(W, 'main'), `\`main\` のフォルダで、記録されました。${BK('となりのフォルダで直します。')}`], [W => !!at(W, 'v1.0.1') && L(W, 'v1.0.1').hand === 'ドリル', `v1.0.1 に、作りかけのドリルが入りました。${BK('`v1.0.0` から枝を作ります。')}`]],
  '22-1': [[W => yours(W).on && !S.rev(yours(W), 'origin/hat') && !S.rev(yours(W), 'hat'), '`hat` の枝が、入っていません。右上の矢印で、箱を作る所まで戻して、`--all` で詰めます。'], [W => !yours(W).on && (W.sent || []).some(x => x.k === 'zip'), `zip には、歴史が入っていません。${BK('`git bundle` で、箱を作ります。')}`]],
  '22-2': [[W => sentBox(W).some(b => !b.need.length) && !sentBox(W).some(b => b.need.length), `前に渡した分まで、入っています。${BK('`v1.0.0..main` の範囲で詰めます。')}`]],
  '22-3': [[W => !at(W, 'fix') && L(W, 'main').lamp === '赤', `中身を見る前に、\`main\` へ入りました。${BK('`fix:fix` と書いて、枝として取り出します。')}`], [W => !!at(W, 'fix') && at(W, 'main') === at(W, 'fix'), `自分の「水色にした」が、なくなりました。${BK('`git merge fix` で合わせます。')}`]],
  '23-1': [[W => RO.look(W.you.wt).hand === 'ドリル', '作りかけのドリルまで、渡しました。`v1.0.0` を指定して、zip を作り直します。'], [W => !RO.look(W.you.wt).body && (W.sent || []).some(x => x.k !== 'zip'), 'お客さんは、Gitを使っていないので、開けません。`git archive` で、ファイルだけをまとめます。']],
  '23-2': [[W => { const a = pmain(W); return a.body === '桃' || a.hand === 'ドリル'; }, `ほかの変更まで、入りました。${BK('「lamp」のコミットだけを、手紙にします。')}`], [W => (W.sent || []).some(x => x.k === 'mail') && !(W.sent || []).some(x => /lamp/.test(x.n)), `渡したのは、ちがうコミットの手紙です。${BK('「lamp」のコミットを選びます。')}`]],
  '23-3': [[W => S.parcels(W, W.me).some(x => x.k === 'zip' && S.unzip(x.t).h !== at(W, 'v1.0.0')) && !S.parcels(W, W.me).some(x => x.k === 'zip' && S.unzip(x.t).h === at(W, 'v1.0.0')), 'zip に、v1.0.0 より後の変更が入っています。`v1.0.0` を指定して、作り直します。'], [W => boxes(W).length && boxes(W).every(b => b.need.length), 'みどり製作所には、はじめから全部を渡します。`--all` で、詰め直します。'], [W => S.parcels(W, W.me).filter(x => x.k === 'mail').length > 1, `手紙が、2つ以上できました。${BK('`-1` で、1つだけにします。')}`]],
  '24-2': [[W => sentBox(W).some(b => b.commits.some(h => has(S.pool(W), h, 'key.txt'))), `**鍵の入った箱**を、渡しました。仕事なら、すぐに鍵を無効にする所です。${BK('先に、歴史から消します。')}`], [W => !L(W, 'main').body, `\`key.txt\` **だけ**が残りました。${BK('`--invert-paths` を付けます。')}`]],
  '24-3': [[W => !!W.c.back && !sentBox(W).some(b => b.need.length), `前に渡した分まで、入っていました。${BK('`v1.0.0..main` の範囲で詰めます。')}`]]
};
/* いま出す声かけ。なければ空 */
const slip = (m, W) => { for (const [f, t, q] of SLIP[m.id] || []) { try { if (f(W)) return { t, q }; } catch (e) {} } return null; };

/* ================= 進め方 ================= */
/* 問題を始める。W.c に、この実習の記録を持つ */
function start(m) { const W = SC.build(m.set); if (m.rule) W.hub.rule = Object.assign({}, m.rule); W.c = { h: [], ans: null, s: Object.assign({}, W.me.refs), n: 0 }; return W; }
/* 1手進める。→ 結果。記録も付ける */
function play(m, W, l) { if (typeof l === 'function') l = l(W); if (!l) return null; const r = SC.step(W, l) || { ok: true, name: 'edit', kind: 'act', out: [], ja: '' }; return after(m, W, l, r); }
function after(m, W, l, r) {
  const c = W.c; if (r.ok || /^git (merge|rebase|pull|cherry-pick|revert)/.test(l)) { c.h.push(l.replace(/^todo /, '').split(' :: ')[0]); if (r.kind === 'act' && r.name !== 'edit' && r.name !== 'pick') c.n++; } const h = W.me.on && S.head(W.me); if (r.name === 'switch' || r.name === 'checkout' || r.name === 'reset') c.seen = [...(c.seen || []), h]; if (W.me.st && W.me.st.hit) c.hit = W.me.st.hit;
  const q = /^git cat-file -p (\S+)/.exec(l); if (q && r.ok) { const id = S.rev(W.me, q[1], 1) || (Z.treeOf(W.me, S.rev(W.me, q[1].split(':')[0])) || {})[q[1].split(':')[1]], o = W.me.db[id]; c.cat = [...(c.cat || []), o.t]; if (o.t === 'blob') c.blobs = [...(c.blobs || []), id]; } if (m.auto) { const t = m.auto(W); if (t) r.auto = t; } const sl = slip(m, W); if (sl && !sl.q && !(c.told || []).includes(sl.t)) { c.told = [...(c.told || []), sl.t]; if (!r.auto) r.auto = '!' + sl.t; } return r;
}
const judge = (m, W) => m.cond.map(([t, f]) => { let ok = false; try { ok = !!f(W); } catch (e) {} return { t, ok }; });
/* 手本を実際に動かして、手数（見るだけのコマンドは数えない）と、棚に要る広さを調べる */
const least = m => {
  if (m.par != null) return m.par; const W = start(m); let a = G.GRAPH.memo(), b = G.GRAPH.memo(), pc = 0; const d = m.dim = { least: 3, lmin: 1, hmin: 0, mute: m.mute || 0 }; const size = () => { if (!!W.pc !== !!pc) { pc = W.pc; [a, b] = [b, a]; } if (W.me.on) { const q = G.GRAPH.arrange(W.me, a); d.least = Math.max(d.least, q.cols); d.lmin = Math.max(d.lmin, q.lanes); } const up = W.you || W.hub; if (up) { const q = G.GRAPH.arrange(up, b, { hub: 1 }); d.least = Math.max(d.least, q.cols); d.hmin = Math.max(d.hmin, q.lanes, 1); } }; size();
  for (const l of m.ans) { try { play(m, W, l); } catch (e) { if (!/→/.test(e.message)) throw e; after(m, W, l, { ok: false, kind: 'act', name: '' }); } size(); } m.par = W.c.n; return m.par;
};
G.PUZ = { L: P, by: id => P.find(p => p.id === id), of: n => P.filter(p => p.n === n), start, play, after, judge, least, slip, SLIP, URL: URL0, look: L };
})(typeof window === 'undefined' ? globalThis : window);
