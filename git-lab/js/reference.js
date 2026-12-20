/* 資料棚：コマンド早引き・用語・困ったとき・GitHubの英語・始め方・出典 */
(function (G) {
'use strict';
const X = G.SHELL, { V, $, $$, el, esc } = X, solo = !!(navigator.standalone || (G.matchMedia && matchMedia('(display-mode: standalone)').matches)), snd = () => G.SND, md = t => G.PLAY.md(t);
/* 目的ごとのコマンド [コマンド, すること, くわしいターム] */
const CMDS = [
  ['状態を見る', [['git status', 'いまの状態。迷ったら、まずこれ', 3], ['git diff', 'まだ乗せていない変更', 3], ['git diff --staged', 'ステージに乗せた変更', 3], ['git log --oneline', '歴史を、1行ずつ', 3], ['git log --oneline --graph --all', '全部の枝を、線でつないで見る', 7], ['git show ハッシュ', '1つのコミットの中身', 3], ['git blame ファイル名', '1行ずつの、最後に変えた人とコミット', 19]]],
  ['記録する', [['git add ファイル名', 'ステージに乗せる', 2], ['git add .', '変わった物を、全部乗せる', 2], ['git commit -m "メモ"', '記録する', 2], ['git commit -am "メモ"', '変えた物を乗せて、記録までする。新しいファイルは入らない', 9], ['git rm --cached ファイル名', '手もとに残したまま、管理から外す', 5]]],
  ['やり直す', [['git restore ファイル名', '書きかけを捨てる。**戻せない**', 4], ['git restore --staged ファイル名', 'ステージから下ろす', 4], ['git commit --amend', '直前のコミットを、作り直す', 4], ['git revert ハッシュ', '打ち消すコミットを足す。送ったあとでも使える', 14], ['git reset HEAD~1', 'コミットだけを取り消す。変更は机に残る', 14], ['git reset --hard HEAD~1', '変更ごと捨てる。**書きかけも消える**', 14], ['git reflog', 'HEADが動いた記録。消したコミットを探す', 19]]],
  ['枝を使う', [['git switch -c 名前', '枝を作って、移る', 6], ['git switch 名前', 'その枝へ移る', 6], ['git branch', '枝の一覧', 6], ['git branch -d 名前', '終わった枝の、名札を外す', 7], ['git merge 名前', 'いまいる枝に、取り込む', 7], ['git merge --abort', 'マージを、途中でやめる', 8], ['git rebase main', 'main の先へ、付けかえる', 17], ['git rebase -i HEAD~3', '新しい3つを、整える', 18], ['git cherry-pick ハッシュ', '1つだけ、もらう', 16]]],
  ['GitHubとやりとりする', [['git clone URL', '歴史ごと、手もとに写す', 9], ['git remote -v', '接続先を見る', 9], ['git push -u origin 名前', 'はじめての枝を送る', 9], ['git push', '送る', 9], ['git fetch', '取り込むだけ。机は変わらない', 10], ['git pull', 'もらって、合わせる', 10], ['git push origin --delete 名前', 'GitHubの枝を消す', 11], ['git push --force-with-lease', '自分の枝を、安全に上書きする', 17]]],
  ['そのほか', [['git stash', '書きかけを、横に置く', 16], ['git stash pop', '横に置いた物を、出す', 16], ['git tag -a v1.0.0 -m "メモ"', '公開した姿に、印を付ける', 15], ['git push origin v1.0.0', 'タグを送る', 15], ['git bisect start', '壊れはじめを、探し始める', 19]]],
  ['作業フォルダを増やす', [['git worktree add ../名前 main', 'となりにフォルダを作って、`main` を開く', 21], ['git worktree add -b 枝 ../名前 v1.0.0', 'v1.0.0 から枝を作って、開く', 21], ['git worktree list', 'フォルダの一覧', 21], ['git worktree remove ../名前', '片づける。枝とコミットは残る', 21]]],
  ['社外と、ファイルで渡し合う', [['git bundle create ../名前.bundle --all', '歴史ごと、箱に詰める', 22], ['git bundle create ../名前.bundle v1.0.0..main', '増えた分だけを、詰める', 22], ['git bundle verify ../名前.bundle', '開ける箱かを、確かめる', 22], ['git clone 名前.bundle', '箱から、歴史ごと写す', 22], ['git fetch ../名前.bundle fix:fix', '箱の中の fix を、枝として取り出す', 22], ['git archive -o ../名前.zip v1.0.0', 'その版のファイルだけを、まとめる', 23], ['git format-patch -1', '新しい1つを、手紙（パッチ）にする', 23], ['git am ../手紙の名前', '手紙を、コミットとして取り込む', 23], ['git log --oneline -- ファイル名', 'そのファイルを変えたコミットを探す', 24], ['git filter-repo --path ファイル名 --invert-paths', '歴史から、ファイルを消す。**写しの中でする**', 24]]]
];
/* [言葉, 意味, くわしいターム] */
const WORD = [
  ['add', 'ファイルを、ステージに乗せること。', 2], ['bundle', 'リポジトリを、歴史ごと1つのファイルにした物。この教材では「箱」とも呼びます。', 22], ['cd', '作業するフォルダを、移るコマンド。', 21], ['CI', '変更を合わせるたびに、自動で確かめるやり方。継続的インテグレーションの略です。', 13], ['filter-repo', '歴史を作り直して、ファイルを消す道具。Gitとは別に入れます。', 24], ['Git', 'ファイルの変化を記録する道具。自分のパソコンの中で動きます。', 1], ['GitHub', 'Gitの記録をネット上に置いて、みんなで使うサービス。', 1], ['GitHub Actions', 'GitHubで、検査などを自動で動かす仕組み。', 13], ['GitHub Pages', 'リポジトリの中のWebページを、そのまま公開できる機能。', 15], ['HEAD', '「いま、どこにいるか」を表す印。ふつうは、枝の名札に付いています。', 6], ['Git LFS', '動画や3Dデータのような大きなファイルを、別の置き場に入れる仕組み。この教材では、扱っていません。', 0], ['Issue', '不具合や、ほしい機能、質問を書いておく所。番号が付きます。', 12], ['main', 'いちばんもとになる枝。いつも動く物を置いておきます。', 6], ['origin', '接続先のリポジトリに付けた名前。はじめの1つは、たいていこの名前です。', 9], ['README', 'そのリポジトリが何かを説明するファイル。GitHubで開くと、はじめに出ます。', 9], ['reflog', 'HEADが動いた記録。手もとだけにあります。', 19], ['SSH鍵', '自分のパソコンだと示すための、2つで1組のファイル。片方だけをGitHubに登録します。', 9], ['worktree（ワークツリー）', '作業フォルダのこと。1つのリポジトリに、いくつでも増やせます。', 21],
  ['アーカイブ', '1つの版のファイルだけを、まとめた物。歴史は入りません。', 23], ['親', '1つ前のコミット。マージコミットには、2つあります。', 7], ['クローン', 'リポジトリを、歴史ごと手もとに写すこと。', 9], ['コマンド', '文字で打つ命令。', 1], ['コミット', 'いまの姿を記録すること。また、その記録1つ1つ。', 1], ['コンフリクト', '2つの枝が同じ所をちがう形に変えていて、自動では合わせられないこと。', 8], ['作業フォルダ', 'いま書いているファイルがある所。作業ツリー、ワーキングツリーともいいます。', 2], ['差分', '前と後の、ちがい。', 3], ['サブモジュール', 'リポジトリの中に、別のリポジトリを組みこむ仕組み。この教材では、扱っていません。', 0], ['署名', 'コミットやタグが、本人の物だと示す印。GitHubでは Verified と出ます。この教材では、扱っていません。', 0], ['スカッシュ', 'いくつかのコミットを、1つにまとめること。', 11], ['スタッシュ', '書きかけを、横に置いておくこと。', 16], ['ステージ', '次のコミットに入れる物を、乗せておく所。インデックスともいいます。', 2], ['セマンティック バージョニング', '「大きな変更.機能の追加.小さな直し」の順に並べる、版の番号の決まり。', 15], ['タグ', 'コミットに付ける、動かない札。公開した姿に付けます。', 15], ['端末', 'コマンドを打つ画面。ターミナルともいいます。', 1], ['チェリーピック', 'ほかの枝のコミットを、1つだけ写すこと。', 16], ['トークン', 'パスワードの代わりに使う、長い文字。人に見せてはいけません。', 9], ['ハッシュ', '中身から計算した、40文字の名前。はじめの7文字ほどで呼びます。', 3], ['早送り', '名札を先へ進めるだけで終わるマージ。fast-forward ともいいます。', 7],
  ['パッチ', '1つのコミットの変更を、文字で書いたファイル。メールでも送れます。この教材では「手紙」とも呼びます。', 23], ['フェッチ', 'GitHubの新しい記録を、取り込むだけにすること。', 10], ['フォーク', 'ほかの人のリポジトリを、GitHubの自分の所に写すこと。書きこむ権限がないリポジトリに、変更を提案するときに使います。', 11], ['プッシュ', '手もとのコミットを、GitHubへ送ること。', 9], ['ブランチ（枝）', 'コミットを指す名札。別の線で作業するために使います。', 6], ['ブランチ保護', '大事な枝に、入れるための決まりを付けること。', 13], ['プル', 'GitHubの新しい記録を取り込んで、合わせること。', 10], ['プルリクエスト', '「この枝を取り込んでください」というお願い。PR、プルリクともいいます。', 11], ['ホットフィックス', '公開した物を、急いで直すこと。', 15], ['マージ', '枝を合わせること。', 7], ['マージコミット', '2つの枝が合流した所にできる、親が2つあるコミット。', 7], ['リベース', 'コミットを、別の場所の先に作り直すこと。', 17], ['リポジトリ', 'コミットをためておく場所。', 1], ['リモート', '手もとではない所にあるリポジトリ。この教材では、GitHubです。', 9], ['リリース', 'タグをもとに、説明や配る物を付けて公開した物。', 15], ['レビュー', '入れる前に、ほかの人が変更を読むこと。', 12], ['ローカル', '手もとのパソコンの中。', 9], ['ワークフロー', 'GitHub Actionsの手順書。.github/workflows に置きます。', 13]
];
/* [出てくる英語, 意味, すること, くわしいターム] */
const ERR = [
  ['not a git repository', 'ここは、リポジトリの中ではありません。', '`cd フォルダ名` で、リポジトリのフォルダへ移ります。まだなければ、`git clone` か `git init` から始めます。', 9],
  ['nothing to commit, working tree clean', '記録する物がありません。', 'ファイルを変えたはずなら、エディタで**保存し忘れて**いないかを見ます。', 2],
  ['no changes added to commit', '変えた物はありますが、ステージに乗っていません。', '`git add` で乗せてから、もう一度コミットします。', 2],
  ['Please tell me who you are', '記録する人の名前と、メールアドレスが決まっていません。', '`git config --global user.name "名前"` と、`git config --global user.email "メール"` を打ちます。', 0],
  ['Your local changes … would be overwritten', 'このまま進めると、書きかけが消えてしまいます。', 'コミットするか、`git stash` で横に置いてから、もう一度打ちます。', 16],
  ['CONFLICT … Merge conflict in', '同じ所が、両方で変わっていました。', 'ファイルの印を見て、残す形に直します。やめるなら `git merge --abort` です。', 8],
  ['[rejected] … (fetch first)', 'GitHubに、手もとにない記録があります。', '`git pull` で合わせてから、もう一度 `git push` します。', 10],
  ['Need to specify how to reconcile divergent branches', '手もととGitHubの両方が進んでいて、合わせ方が決まっていません。', '`git pull --no-rebase`（マージ）か、`git pull --rebase` を打ちます。', 10],
  ['has no upstream branch', 'この枝の、送り先が決まっていません。', '`git push -u origin 枝の名前` で送ります。次からは `git push` だけで済みます。', 9],
  ["'origin' does not appear to be a git repository", '接続先の origin が、まだ決まっていません。', '`git remote -v` で確かめて、なければ `git remote add origin URL` を打ちます。', 9],
  ['You are in \'detached HEAD\' state', 'どの枝にもいない状態です。見るだけなら、問題ありません。', '戻るときは `git switch -`。ここでコミットしたなら、`git switch -c 名前` で枝を付けておきます。', 6],
  ['is not fully merged', 'その枝には、まだ合わせていないコミットがあります。', '先に合わせます。本当にいらないときだけ、`git branch -D` を使います。', 7],
  ['protected branch', '守られている枝に、直接送ろうとしました。', '枝を作って送り、プルリクエストを通します。', 13],
  ['Authentication failed', '本人確認に、失敗しました。', 'アカウントのパスワードでは送れません。`gh auth login`、SSH鍵、トークンのどれかを使います。', 9],
  ['Permission denied (publickey)', 'SSH鍵が、GitHubに登録されていません。', '鍵を登録するか、`https://` で始まるURLを使います。', 9],
  ['refusing to merge unrelated histories', '別々に始まった2つの歴史を、合わせようとしました。', 'GitHub側でもREADMEを付けて作ったときに、よく起きます。中身を確かめてから、1回だけ `--allow-unrelated-histories` を付けて合わせます。', 10],
  ['is already used by worktree at', 'その枝は、別の作業フォルダで開いています。', 'うしろに出ている場所へ移って、続けます。もう使わないフォルダなら、`git worktree remove` で片づけます。', 21],
  ['Repository lacks these prerequisite commits', '続きだけが入った箱です。その手前のコミットが、ここにありません。', 'どこまで持っているかを相手に伝えて、そこから詰め直してもらいます。', 22],
  ['remote HEAD refers to nonexistent ref', '箱に、「はじめに開く枝」の印が入っていません。', '`git switch main` で開けます。詰めるときに `--all` を使うと、出なくなります。', 22],
  ['Patch failed at 0001', '手紙の変更が、いまのファイルに合いません。', '`git am --abort` で、始める前に戻せます。`git am -3` なら、ぶつかった所に印が付くので、直して続けられます。', 23],
  ['Refusing to destructively overwrite repo history', '`filter-repo` が、作りたての写しではないと見て、止まりました。', '`git clone` で写しを作り、その中で行います。', 24],
  ['LF will be replaced by CRLF', 'Windowsと、ほかのパソコンでは、行の終わりの印がちがいます。それをそろえる、というお知らせです。', 'そのまま進めて、たいていは問題ありません。', 0]
];
const EN = [
  ['リポジトリの画面', [['Code', 'ファイルの一覧と、写すためのURL'], ['Issues', '困りごとと、やりたいこと'], ['Pull requests', '取り込んでほしい、というお願い'], ['Actions', '自動検査の結果'], ['Settings', '設定'], ['Releases / Tags', '公開した版'], ['Commits', '歴史'], ['Public / Private', '公開 ／ 非公開'], ['Fork', '自分の所に写す'], ['Star / Watch', 'お気に入り ／ お知らせを受け取る']]],
  ['プルリクエストを作る', [['Compare & pull request', '見くらべて、プルリクエストを作る'], ['base ← compare', '入れる先 ← 入れる枝'], ['Create pull request', '作る'], ['Draft', '下書き。まだマージしないでください'], ['Reviewers', '見てもらう人'], ['Assignees', '担当する人'], ['Labels', '種類の札']]],
  ['レビューする', [['Files changed', '変わったファイル'], ['Conversation', 'やりとり'], ['Approve', '承認する'], ['Request changes', '直してほしい'], ['Comment', '意見だけ'], ['Resolve conversation', 'この話は、済んだことにする']]],
  ['マージする', [['All checks have passed', '検査は、全部合格です'], ['Some checks were not successful', '検査に、失敗があります'], ['This branch has conflicts that must be resolved', 'ぶつかっています。先に直してください'], ['Merge pull request', 'マージコミットを作って、入れる'], ['Squash and merge', '1つにまとめて、入れる'], ['Rebase and merge', '1つずつ付けかえて、入れる'], ['Delete branch', '枝を消す'], ['Revert', '打ち消すプルリクエストを作る']]]
];
const SRC = [
  ['コマンドの動きとメッセージ', 'Git 公式リファレンス', 'https://git-scm.com/docs'], ['歴史から消す道具', 'git-filter-repo', 'https://github.com/newren/git-filter-repo'], ['しくみの説明', 'Pro Git（日本語版）', 'https://git-scm.com/book/ja/v2'], ['入れ方', 'git-scm.com　Install', 'https://git-scm.com/install/windows'], ['仕事の流れ', 'GitHub Docs　GitHubフロー', 'https://docs.github.com/ja/get-started/using-github/github-flow'], ['Issueを閉じる言葉', 'GitHub Docs　プルリクエストを Issue にリンクする', 'https://docs.github.com/ja/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue'], ['秘密がもれたとき', 'GitHub Docs　機微なデータの削除', 'https://docs.github.com/ja/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository'], ['枝を守る決まり', 'GitHub Docs　保護されたブランチについて', 'https://docs.github.com/ja/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches'], ['自動検査', 'GitHub Docs　GitHub Actions', 'https://docs.github.com/ja/actions'], ['版の番号', 'セマンティック バージョニング 2.0.0', 'https://semver.org/lang/ja/']
];
const cm = t => `<p class="ps cm"><i>$</i> ${esc(t)}</p>`;
const START = [
  ['1. 入っているかを確かめる', ['端末（Macはターミナル、WindowsはPowerShell）を開いて、次を打ちます。番号が出れば、もう入っています。', cm('git --version')]],
  ['2. 入れる', ['**Windows**：git-scm.com からインストーラーを取ってきて、開きます。PowerShellなら、次の1行でも入ります。', cm('winget install --id Git.Git -e --source winget'), '**Mac**：`git --version` を打つと、入っていないときは、入れるかを聞かれます。Homebrewを使っているなら、次でも入ります。', cm('brew install git')]],
  ['3. 名前を決める', ['コミットに残る名前と、メールアドレスです。はじめに1回だけ打ちます。公開のリポジトリでは、**だれでも見られます**。', cm('git config --global user.name "名前"'), cm('git config --global user.email "メール"'), '新しく作るリポジトリの、はじめの枝の名前も決めておきます。', cm('git config --global init.defaultBranch main')]],
  ['4. ためしに、記録する', ['練習用のフォルダを作って、その中で始めます。', cm('git init'), 'ファイルを1つ作って保存したら、この部屋と同じです。', cm('git add .'), cm('git commit -m "はじめての記録"')]],
  ['5. GitHubにつなぐ', ['GitHubのアカウントを作り、2段階認証を設定します。GitHub CLI（`gh`）を入れておくと、ブラウザでサインインするだけで、つながります。', cm('gh auth login'), '会社のリポジトリでは、決められた方法に合わせます。']],
  ['ボタンで使う道具もある', ['VS Codeなどのエディタや、GitHub Desktopでは、ボタンでも操作できます。**中でしていることは、同じ**です。この部屋で覚えた言葉が、そのまま出てきます。']]
];
V.ref = p => {
  const v = X.page(1, 'shelf'), b = v.sc, N = ['コマンド', '用語', '困った', '英語', '始め方'], go = n => (n ? `<button type="button" class="tgo" data-n="${n}">Term ${n}</button>` : ''); b.innerHTML = X.head('資料棚') + `<div class="seg sg5">${N.map(t => `<button type="button">${t}</button>`).join('')}</div><div class="ref"></div>`; const o = $('.ref', b), B = $$('.seg button', b);
  const set = k => {
    p.tab = k; B.forEach((q, i) => { q.classList.toggle('on', i === k); q.setAttribute('aria-pressed', i === k); }); b.scrollTop = 0; o.innerHTML = '';
    if (k === 0) o.innerHTML = CMDS.map(([g, L]) => `<h3>${g}</h3><div class="cml">${L.map(([c, t, n]) => `<button type="button" class="tgo2" data-n="${n}"><code>${esc(c).split(' ').map(x => `<span class="nb">${x}</span>`).join(' ')}</code><span>${md(t)}</span><small>Term ${n}</small></button>`).join('')}</div>`).join('');
    if (k === 1) { o.innerHTML = '<input class="find" type="search" placeholder="言葉を探す" aria-label="言葉を探す"><div></div>'; const l = o.lastElementChild, up = q => { const L = WORD.filter(w => !q || w[0].toLowerCase().includes(q.toLowerCase()) || w[1].includes(q)); l.innerHTML = L.map(([n, d, t]) => `<div class="it"><h4>${esc(n)}</h4>${md(d)} ${go(t)}</div>`).join('') || '<p class="lead0">見つかりませんでした。短い言葉で、もう一度探してください。</p>'; wire(); }; $('input', o).oninput = e => up(e.target.value.trim()); up(''); }
    if (k === 2) { o.innerHTML = '<h3>やり直したい</h3><div class="fig"></div><h3>だれかに渡したい</h3><div class="fig"></div><h3>英語のメッセージが出た</h3>'; const [f1, f2] = $$('.fig', o); G.FIG.how(f1); G.FIG.how(f2, 'give'); o.append(...ERR.map(([e, t, d, n]) => el(`<div class="it er1"><p class="mono">${esc(e)}</p><h4>${esc(t)}</h4><div>${md(d)} ${go(n)}</div></div>`))); }
    if (k === 3) o.innerHTML = '<p class="lead0" style="margin-top:12px">GitHubの画面によく出る言葉です。画面の形や言葉は、変わることがあります。</p>' + EN.map(([g, L]) => `<h3>${g}</h3><table><tbody>${L.map(([e, j]) => `<tr><td>${esc(e)}</td><td>${esc(j)}</td></tr>`).join('')}</tbody></table>`).join('');
    if (k === 4) o.innerHTML = '<p class="lead0" style="margin-top:12px">自分のパソコンで、本物のGitを使い始めるまでの手順です。</p>' + START.map(([h, L]) => `<div class="it"><h4>${h}</h4>${L.map(t => (t[0] === '<' ? t : `<p>${md(t)}</p>`)).join('')}</div>`).join('') + `<h3>この教材について</h3><div class="src"><p>次の資料で確かめました（2026年12月）。</p><ul>${SRC.map(([w, t, u]) => `<li>${esc(w)}<br><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul><p>コマンドの結果は、Git 2.56.1 と見くらべて作りました。よく使う形にしぼってあるので、扱っていないコマンドや書き方もあります。たとえば、一部の行だけを乗せる <code>git add -p</code> は使えません。</p><p>GitHubの画面は、実習に要る所だけを、日本語で小さくした物です。本物とは、見た目がちがいます。名前の出てくる人とリポジトリは、架空の物です。</p><p>この教材は、Git や GitHub の公式の物ではありません。Git は Software Freedom Conservancy, Inc. の、GitHub は GitHub, Inc. の商標です。</p><p>3Dの表示には three.js（MITライセンス）、文字には Kosugi Maru、BIZ UDPGothic、JetBrains Mono を使っています。</p><p>記録と「自由練習」は、この端末の中だけに保存されます。どこにも送りません。</p>${solo ? '' : '<p>Safariの共有ボタンから「ホーム画面に追加」すると、全画面のアプリになり、電波がなくても使えます。記録は、追加する前のSafariとは別になります。</p>'}<p>バージョン ${esc(G.APP_VERSION || '')}</p></div>`;
    wire();
  }, wire = () => $$('[data-n]', o).forEach(q => { if (q.closest('.fig')) return; q.onclick = () => { snd().click(); X.go('term', { n: +q.dataset.n }); }; });
  B.forEach((q, i) => { q.onclick = () => { snd().click(); set(i); }; }); set(p.tab || 0); return v;
};
G.REF = { CMDS, WORD, ERR, EN, SRC, START };
})(window);
