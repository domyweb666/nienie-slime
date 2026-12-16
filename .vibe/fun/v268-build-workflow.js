export const meta = {
  name: 'nienie-fun-v268-build',
  description: '捏捏史萊姆 v2.68「撐住、啵、看你」：十項一項一項在網頁做、挑錯驗收，每批整份自測，搬 Swift 雲端編譯，寫文件',
  phases: [
    { title: 'Batch1', detail: 'P1 放手不亂飛、P2 擠扁 Q 彈、P3 連點爆開、P4 大眼睛' },
    { title: 'Batch2', detail: 'P5 沿拉的方向彈回、P6 往上提黏住啵、P7 兩指捏噗啾' },
    { title: 'Batch3', detail: 'P10 擺飾變事件、P9 揉到高峰、P8 躲貓貓' },
    { title: 'Final', detail: '整份自測三輪、搬 Swift、雲端編譯、文件' },
  ],
}

const WT = 'E:/捏捏史萊姆/_wt-好玩'
const SP = 'C:/Users/fcharlie/AppData/Local/Temp/claude/s/534456198093/scratchpad/fun'

const CTX = `
## 背景（先讀懂）
- 專案：捏捏史萊姆（iOS app 加網頁原型，所有設計先在網頁做）。工作樹 ${WT}，分支 fun-v2.68。只在這個工作樹改，不碰 E:/捏捏史萊姆 底下其他資料夾。
- 這一批叫 v2.68「撐住、啵、看你」。多米 12-15 說「我覺得目前不好玩，幫我改成好玩」，又說「跑完直接照推薦方案做，不用問我」。完整方案在 ${WT}/.vibe/fun/評審合成.json 的 plan.items（每項的 what、why、numbers、web_impl、swift_cost、verify），agent_decided 是代決的事，診斷在 .vibe/fun/診斷.json，交接在 .vibe/HANDOFF.md 最上面那段。先讀你負責那一項的全文。
- 已經做好：#0 tools/web-bench/funbench.py（標準試玩：十二種手勢量形變毫米、首見毫秒、眼睛、聲音、觸覺，--shots 出對照圖；v2.66 基準在 .vibe/fun/funbench-v2.66-基準.json）；#1 固定物理小步長 1/240 秒（commit 1ca424b，index.html 的 PSDT、PACC、SUBN；量法 tools/web-bench/bounce.py）。
- 必讀：CLAUDE.md「移植時的硬規則」（Verlet 表演位移要位置和前一幀一起搬、beta=0、記形跟 EX 比等）、.uiux/lessons.md（反應量畫面上的毫米、不拿設定值換算；為一個手勢加的規則要用其他手勢各跑一次看副作用；畫面的東西改完要出圖看）。
- 程式：prototype/web/index.html 約 640KB、單行很長，用 Grep 找、Read 的 offset/limit 讀片段，不要整份讀。selftest 在 prototype/web/selftest.js（檔頭有每版的慣例：新項目放哪、舊項目怎麼釘開關）。
- 開關慣例（評審定的）：每一項做成 mat 參數，三個材質的 PRESETS 預設 1，0 逐點回 v2.66；調節台加一塊「這一批（v2.68）」（照 KEYS65 那塊的寫法做 KEYS68；matKeep 帶著、不進調節台存檔）；selftest.js 的舊項目一律把這一批的新開關釘 0（照 v2.64、v2.65 釘 signature、twinFb 的做法），新的自測項目從 T99 起往上接（T97、T98 留給架構批），放在 T74 前面。
- 不准改任何手指拉扯的物理數字（多米 11-14）。不准碰不做清單（扭蛋、每日任務、照顧、通知、拍照分享、嘴、3D、地面、吹氣、集滿）。
- 測試規矩（多米的電腦，他正在用，12-15 說很 lag）：瀏覽器一律無頭 Chrome 加 --mute-audio（多米不要聽到聲音），腳本開頭降優先權（st.py、funbench.py、bounce.py 已經有），一次只跑一支量測，瀏覽器最多 4 個，跑完就關；不准用內建瀏覽器；不准用「命令列含某字串」去關行程，不准關多米自己的 Chrome、Edge。Bash 裡不要用 python -c 寫含反引號的程式，寫成 .py 檔。Python 印中文要 sys.stdout.reconfigure(encoding='utf-8')。暫存檔放 ${SP}/。
- 工具：只跑幾項自測 python tools/web-bench/st.py prototype/web --tests T99 --arms '[{}]' --reps 2 --procs 2 --port 89xx；標準試玩 python tools/web-bench/funbench.py prototype/web --out <暫存資料夾> --reps 3 [--only tap,hold] [--shots] [--over '{"key":0}'] --port 89xx（--over 把開關設 0 量改之前）；整份自測 python tools/web-bench/st.py prototype/web --full 1 --out <暫存>.json --port 89xx（約 20 分鐘，用 run_in_background 跑，等它跑完再讀），再用 tools/web-bench/stcmp.py 對 tools/web-bench/baseline-v2.66.json。
- git：只 add 自己改的檔（列路徑，不用 -A），commit 訊息英文，結尾空一行加一行 Co-Authored-By，寫你自己實際的模型（Sonnet 就寫 "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"）。不要 push（搬 Swift 的代理除外）。不要用 git stash。
- 回報用繁體中文、台灣用語，講數字。
`

const IMPL = { type: 'object', properties: {
  item: { type: 'string' }, status: { type: 'string', enum: ['done', 'partial', 'off_by_default', 'blocked'] },
  commits: { type: 'array', items: { type: 'string' } }, toggles: { type: 'array', items: { type: 'string' } },
  tests: { type: 'array', items: { type: 'string' } }, measured: { type: 'array', items: { type: 'string' } },
  deviations: { type: 'array', items: { type: 'string' } }, concerns: { type: 'array', items: { type: 'string' } },
}, required: ['item', 'status', 'commits', 'toggles', 'tests', 'measured', 'deviations', 'concerns'] }
const VERIFY = { type: 'object', properties: {
  item: { type: 'string' }, pass: { type: 'boolean' },
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['block', 'major', 'minor'] }, issue: { type: 'string' }, evidence: { type: 'string' } }, required: ['severity', 'issue', 'evidence'] } },
  measured: { type: 'array', items: { type: 'string' } },
}, required: ['item', 'pass', 'findings', 'measured'] }
const FULL = { type: 'object', properties: {
  pass: { type: 'boolean' }, failing: { type: 'array', items: { type: 'string' } }, diffs: { type: 'array', items: { type: 'string' } }, blame: { type: 'string' }, secs: { type: 'number' },
}, required: ['pass', 'failing', 'diffs', 'blame', 'secs'] }
const SWIFT = { type: 'object', properties: {
  status: { type: 'string' }, commits: { type: 'array', items: { type: 'string' } }, ci_run: { type: 'string' }, ci_result: { type: 'string' },
  not_ported: { type: 'array', items: { type: 'string' } }, notes: { type: 'array', items: { type: 'string' } },
}, required: ['status', 'commits', 'ci_run', 'ci_result', 'not_ported', 'notes'] }
const DOCS = { type: 'object', properties: { files: { type: 'array', items: { type: 'string' } }, table: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' } }, required: ['files', 'table', 'summary'] }

const ITEMS = [
  { idx: 0, key: 'P1', batch: 1, extra: '固定小步長已經做好（1ca424b），你要做的是：一、把它做成開關 sub240（0 回 dt/SUB 的舊切法；預設 1）；二、規格裡的 relGuard（放手後 0.5 秒內整團往上的速度上限）照規格做成開關，用 tools/web-bench/bounce.py 在 60、120、180 Hz 和 --jit 0.35 量開關前後，確認刻意的跳（開心小跳、進場）和甩出去照舊；三、這是第一項：網頁標題和角落的版本字樣 v2.66 改 v2.68，並建立調節台「這一批（v2.68）」那塊（KEYS68）和 selftest 舊項目釘 0 的做法，後面九項照著加。' },
  { idx: 1, key: 'P2', batch: 1, extra: '這一項的擠扁（JIG）後面 P3、P5、P6、P7、P10 都要共用，寫成一個共用的函式或狀態，介面寫在 commit 訊息和回報裡。' },
  { idx: 2, key: 'P3', batch: 1, extra: '規格裡的 posePulse、swayTo、hop 加高度和橫移寫成共用工具，P8、P9 會用到。' },
  { idx: 3, key: 'P4', batch: 1, extra: '眼睛放大是外觀，做成開關加滑桿（多米要在手機上自己比）。' },
  { idx: 4, key: 'P5', batch: 2, extra: '' },
  { idx: 5, key: 'P6', batch: 2, extra: '會把身體釘住往上拉，最容易翻三角形。用 prototype/web/fuzz.js 跑 30 組種子比開關 0 和 1 的翻面、外框交叉；比 v2.66 多就把 liftStick 預設 0、只留 liftPop 1，寫進 deviations。' },
  { idx: 6, key: 'P7', batch: 2, extra: '兩指把身體擠窄，同樣用 fuzz.js 30 組種子比翻面、交叉，多了就預設 0。出圖看頭頂冒出來那團，像長出觸手（多米 11-01「不是海星」）就拿掉鼓包、只留擠高和聲音震動。' },
  { idx: 9, key: 'P10', batch: 3, extra: '先做「你揉、按、慢拖時碰到擺飾只晃不倒」（heldBump），P9 會用到；再做把東西放到牠旁邊牠推下去。' },
  { idx: 8, key: 'P9', batch: 3, extra: '' },
  { idx: 7, key: 'P8', batch: 3, extra: '用 P3 寫好的 hop、posePulse。' },
]

const reports = []
const short = (o) => JSON.stringify(o).slice(0, 6000)

async function doItem(it) {
  const ph = 'Batch' + it.batch
  const spec = `先讀 ${WT}/.vibe/fun/評審合成.json 裡 plan.items[${it.idx}]（${it.key}）的全文，那是你的規格。`
  let impl = await agent(`${CTX}
## 你負責：方案 ${it.key}（第 ${it.batch} 批）
${spec}
${it.extra}
照規格在網頁做出來：
1. 先用 funbench 量改之前（--only 跟這項有關的手勢、--shots），記下數字。
2. 實作，做成開關（key 名照規格；規格沒寫就取短的英文 key）。
3. 量改之後：同樣的手勢開關 1 一次、--over 開關 0 一次。開關 0 要跟改之前一樣；開關 1 要達到規格寫的毫米數（量畫面上的）。用 Read 打開對照圖看：像不像規格寫的、會不會像抽動或壞掉、看起來好不好玩。
4. 寫新自測項目（下一個沒用的 T 號碼，先 grep selftest.js），驗規格的關鍵數字，跑兩輪要過；舊項目把這一項的開關釘 0。
5. 跑會被你影響的舊自測項目（至少 T31、T33、T34、T37、T88，再加你改到的），開關 0 時數字要跟改之前一樣。
6. commit。
規格做不到或量出來不對，照「最保守、最好改回來」調整（把數字調小、或預設改 0），寫進 deviations。`, { label: it.key + ' 實作', phase: ph, schema: IMPL, model: 'sonnet' })
  if (!impl) return { key: it.key, status: 'agent_failed' }
  let ver = await agent(`${CTX}
## 你的任務：驗收方案 ${it.key}，盡力找它的錯，不要改程式
${spec}
實作代理的回報（JSON）：${short(impl)}
不要相信回報，自己量：
- 讀這一項的 diff（git log 找它的 commits，git show），找邏輯錯：開關 0 有沒有真的逐點回 v2.66（漏掉的分支、改到共用變數、Math.random 呼叫次數變了會讓舊自測的亂數錯開）、表演位移是不是位置和前一幀一起搬、會不會在別的手勢誤觸發（點、按、拉、揉、摸、兩指捏、搔癢、拖、甩、打節奏、手指放旁邊各想一次）。
- 跑 funbench 全部手勢（--reps 3 --shots）開關 1 一次、--over 開關 0 一次，對照 .vibe/fun/funbench-v2.66-基準.json：開關 0 這一項的手勢要跟基準一樣；開關 1 要達到規格，其他手勢不能變差。打開對照圖看。
- 跑這一項的新自測兩輪，T42、T11 各一輪。
pass=true 只在：規格的主要行為做到、開關 0 回得去、沒有新的壞掉。findings 每條寫嚴重度（block、major、minor）、哪裡、證據。`, { label: it.key + ' 驗收', phase: ph, schema: VERIFY, model: 'sonnet' })
  if (ver && !ver.pass && ver.findings.some(f => f.severity !== 'minor')) {
    const fix = await agent(`${CTX}
## 你的任務：修方案 ${it.key} 驗收找到的問題
${spec}
實作回報（JSON）：${short(impl)}
驗收結果（JSON）：${short(ver)}
只修 block 和 major。修完重新量（funbench、相關自測），commit。修不好就把這一項預設改 0（開關留著），寫清楚原因。回報格式同實作。`, { label: it.key + ' 修正', phase: ph, schema: IMPL, model: 'sonnet' })
    if (fix) {
      impl = { ...fix, commits: [...impl.commits, ...fix.commits] }
      const ver2 = await agent(`${CTX}
## 你的任務：複驗方案 ${it.key} 的修正，不要改程式
${spec}
上一次驗收（JSON）：${short(ver)}
修正回報（JSON）：${short(fix)}
只檢查上一次的 block、major 有沒有真的修好、修正有沒有弄壞別的（funbench 相關手勢、新自測兩輪、T42）。`, { label: it.key + ' 複驗', phase: ph, schema: VERIFY, model: 'sonnet' })
      ver = ver2 || ver
    }
  }
  const r = { key: it.key, status: impl.status, commits: impl.commits, toggles: impl.toggles, tests: impl.tests, measured: impl.measured.slice(0, 6), deviations: impl.deviations, concerns: impl.concerns.slice(0, 4), verified: ver ? ver.pass : null, open: ver ? ver.findings.filter(f => f.severity !== 'minor').map(f => f.severity + '：' + f.issue).slice(0, 4) : ['驗收代理失敗'] }
  log(`${it.key} ${r.status}，驗收 ${r.verified}`)
  return r
}

async function fullRun(tag, ph, reps) {
  return agent(`${CTX}
## 你的任務：${tag}，跑整份自測 ${reps} 次，不要改程式
在工作樹跑 python tools/web-bench/st.py prototype/web --full ${reps} --out ${SP}/full_${tag}.json --port 8961（用 run_in_background，${reps === 1 ? '約 20 分鐘' : '約 50 分鐘'}；等它跑完再讀，中間不要開別的瀏覽器），再跑 python tools/web-bench/stcmp.py 對 tools/web-bench/baseline-v2.66.json（先讀 stcmp.py 的用法）。
回報：全過沒有、哪幾項沒過、沒過的跟基準差多少；讀那一項在量什麼，對照 git log e025116..HEAD 這一批的 commits，判斷是哪一項造成的（blame）。T42、T65 到 T67、T70、T81 本來每次都不同，不要拿單次差異當結論。`, { label: tag + ' 整份自測', phase: ph, schema: FULL, model: 'sonnet' })
}

async function fixFull(tag, ph, full) {
  return agent(`${CTX}
## 你的任務：修${tag}整份自測沒過的項目
自測結果（JSON）：${short(full)}
這一批每項的回報（JSON）：${short(reports)}
找出原因（多半是新開關沒在舊項目釘 0，或開關 0 沒逐點回 v2.66），修好，只跑沒過的那幾項確認（st.py --tests），commit。真的修不好就把造成的那一項預設改 0。回報格式同實作，item 寫「${tag} 自測修正」。`, { label: tag + ' 自測修正', phase: ph, schema: IMPL, model: 'sonnet' })
}

for (const b of [1, 2, 3]) {
  phase('Batch' + b)
  for (const it of ITEMS.filter(x => x.batch === b)) reports.push(await doItem(it))
  const full = await fullRun('第' + b + '批', 'Batch' + b, 1)
  if (full && !full.pass) {
    const fx = await fixFull('第' + b + '批', 'Batch' + b, full)
    reports.push({ key: 'B' + b + '-fix', status: fx ? fx.status : 'agent_failed', commits: fx ? fx.commits : [], deviations: fx ? fx.deviations : [], failing: full.failing, blame: full.blame })
  } else reports.push({ key: 'B' + b + '-full', pass: full ? full.pass : null })
}

phase('Final')
const [final3, swift] = await parallel([
  () => fullRun('最後', 'Final', 3),
  () => agent(`${CTX}
## 你的任務：把這一批搬到 iPhone 版（Swift），推分支跑雲端編譯
- 網頁這一批的 commits：git log e025116..HEAD。每一項的回報（JSON）：${short(reports)}
- iOS 程式在 ios/NieNie（Slime/SlimeRig.swift 物理與行為、Slime/FeelParams.swift 參數、UI/TunePanel.swift 隱藏面板、Slime/SlimeView.swift 畫圖、觸覺、聲音）。照以前的搬法：網頁每個新 mat 參數在 FeelParams 有同名的（預設跟網頁 PRESETS 一樣），TunePanel 加一塊「這一批 v2.68」放這些開關；版本字樣 UI/FeelDeskModel.swift 的 version 改 v2.68。
- 固定小步長：SlimeRig.update 的 n = max(1, round(dt*240)) 改成跟網頁一樣的累加器（每小步固定 1/240 秒；累加值存在 rig 裡；sub240 0 回舊切法）。
- 一兩項 commit 一次（只 add 自己改的檔）。全部搬完：git push -u origin fun-v2.68，gh workflow run ios.yml --ref fun-v2.68 -f testflight=false，用 gh run list --workflow ios.yml --branch fun-v2.68 -L 1 找到那個 run，gh run watch 它；編不過就 gh run view --log-failed 讀錯誤、修、push、再跑，最多 4 輪。絕對不准開 testflight。
- 搬不了的（例如網頁才有的擺飾物理）寫進 not_ported。整份自測同時在跑，你不要開瀏覽器。`, { label: '搬 Swift', phase: 'Final', schema: SWIFT, model: 'sonnet' }),
])
let fix3 = null
if (final3 && !final3.pass) fix3 = await fixFull('最後', 'Final', final3)

const docs = await agent(`${CTX}
## 你的任務：量最後的成果、寫文件
這一批每項的回報（JSON）：${short(reports)}
最後整份自測（JSON）：${short(final3)}${fix3 ? ' 修正：' + short(fix3) : ''}
搬 Swift（JSON）：${short(swift)}
1. 先跑 funbench 全部手勢 --reps 3 --shots，存到 .vibe/fun/funbench-v2.68.json（--tag v268），表格的毫米數用它跟 .vibe/fun/funbench-v2.66-基準.json 比。
2. 寫 .uiux/04-手感/好玩提案-暫定.md，給多米看：開頭一段講這次為什麼改、改成什麼感覺；一張表「這次改了哪幾件、調節台哪顆開關關掉、手機上看得到幾毫米（改之前、改之後）」；每項一小段：你怎麼做、牠怎麼回；沒做到的、預設關掉的；兩個替代方案各一段（評審合成.json 的 alternatives）；要多米在手機上看的事，最後問他「哪一下最無聊、哪一下最想再做一次」。寫之前先讀 C:/Users/fcharlie/.claude/skills/domi-longform-to-notion/references/anti-ai-voice.md 並照它寫（不准「不是 X 而是 Y」這類對仗、三段排比、空話、破折號堆、粗體轟炸、聊天殘留）。
3. .uiux/04-手感/參數表-暫定.md 最後加「v2.68」一節（每個新參數、預設、範圍、意思）。
4. .vibe/代決清單.md 加這一批 Agent 代決的事（評審合成.json 的 agent_decided 加上實作時的偏離）。
5. .vibe/CLAUDE-md-v2.68-草稿.md：照以前的草稿格式寫要加進 CLAUDE.md 的段落（不要直接改 CLAUDE.md）。
6. .vibe/HANDOFF.md 最上面那段改成完成版：做了什麼、commits、自測、CI、沒做到的、等多米的；不發 TestFlight，多米開口才發。
7. commit，然後 git push（分支已經在 GitHub 上）。
table：每列一句「項目｜開關｜改之前→改之後（毫米）」，summary：三句話講結果。`, { label: '文件', phase: 'Final', schema: DOCS })

return {
  items: reports,
  final: final3 ? { pass: final3.pass, failing: final3.failing, blame: final3.blame } : null,
  fix3: fix3 ? { status: fix3.status, deviations: fix3.deviations } : null,
  swift: swift ? { status: swift.status, ci_run: swift.ci_run, ci_result: swift.ci_result, not_ported: swift.not_ported, notes: swift.notes.slice(0, 5) } : null,
  docs: docs ? { files: docs.files, table: docs.table, summary: docs.summary } : null,
}
