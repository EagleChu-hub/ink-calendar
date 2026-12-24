# 水墨日曆：專案進度與備忘

最後更新：2026-09-25

## 現況（已完成、已上線）
- 網站（GitHub Pages）：https://eaglechu-hub.github.io/ink-calendar/
- repository（公開）：https://github.com/EagleChu-hub/ink-calendar ，分支 `main`
- claude.ai 私人連結：https://claude.ai/artifact/8YMKxUYNaqAu3JuUEuzfoc （第 7 版；已宣告 downloads 能力）
- 內容：2026-09-23 至 2027-12-31 共 465 則，全部通過 `tools/validate.py`
- 離線快取版本：`sw.js` 的 `VERSION = 'ink-calendar-v10'`

## 版面決策（使用者已確認，勿改回）
- 日期在左（使用者不喜歡日期在右）。
- 右側直書原文，由右至左；題字方印當「引首章」蓋在第一行正上方（104px），印文讀序改為「先由左到右、再由上到下」。
- 短句（1–2 行）置中在「日期右緣到右邊界」的空白中；字級上限：1 行 110、2 行以上 96。
- 合併行（同一句內的子句，以 。；！？ 為句界，冒號視為子句）在分句處加淡墨句讀圈點。
- 出處維持在短文下方靠右；篆書落款章「毅講堂」（64px）蓋在出處那行末端。
- 標題為 4 字主題詞，不可直接取自原文、全年不重複（validate.py 會檢查）。
- 朱紅最多三處：節日框存在時朱紅夕陽改為淡墨。

## 程式結構
- `js/card.js` 卡片繪製（Canvas 1080×1920）；`js/scene.js` 山水場景合成＋落款章載入；`js/ink.js` 宣紙紋理與程序化山水備援；`js/app.js` 互動；`js/export.js` 存圖（Artifact 內走 downloads 能力）。
- 素材：`assets/`（Claude Design 交付，已逐檔審閱）；場景範本 `data/scenes.json`（13 個）。
- 工具：`tools/validate.py`（校對）、`tools/fetch_sources.py`（下載校對用古籍原文，sources/ 不進 repo）、`tools/dev_server.py`（本機預覽 :8765，可 POST /__save 存圖）、`tools/build_artifact.py`（產生 dist/ 供 Artifact 發布）、`tools/calendar_notes.js`、`tools/find.py`。

## 更新流程
1. 改內容 → `python tools/validate.py`
2. `sw.js` VERSION 加一
3. `git add -A` → `git commit` → `git push`（家裡電腦：gh 在 PATH 上（`C:\Program Files\GitHub CLI\gh.exe`），已登入 EagleChu-hub；學校電腦是 `%LOCALAPPDATA%\gh-cli\bin\gh.exe`）
4. 若要同步 Artifact：`python tools/build_artifact.py`，再用同一 URL 重新發布

## 備忘 / 待辦（可選）
- 易經象傳的卦名（如「損」）會單獨成一行；使用者尚未決定是否併入前行。
- 153 個標題為 Claude 改寫，使用者可自行瀏覽 `data/quotes/` 調整。
- 崇羲篆體授權 CC BY-ND 3.0 TW，已在「關於與授權」標示。
- 本機未上傳的資料：`水墨日曆 App 設計/`（設計原檔）、`handoff-claude-design/`、交接包 zip、`dist/`、`sources/` 原文。

## 2026-09-25：每日提醒＋分享到脆／LINE
- 跟空鏡日曆一起做，細節見 `動畫語錄日曆\進度備忘.md` 的同名段落，以及 `日曆推播\README.md`。
- sw.js VERSION 已改成 `ink-calendar-v8`；2026-09-25 已 push（dc7f380）並上線。
- 家裡電腦沒有 opencc，`tools/validate.py` 跑不起來（`pip install opencc` 後才能跑）。這次沒改 data/，已用 git diff 確認。
- Artifact 版沒有同步；提醒功能在 Artifact 裡會顯示「這個預覽環境不能開啟推播」。

## 2026-09-25：分享介面改版＋每天的分享縮圖
- 「存圖」改成「分享」，面板是圖示列（分享圖片、Threads、LINE、儲存圖片）。
- `tools/build_share.py` 產生 `d/` 分享頁和 `og/` 預覽圖（465 天）。**改過內容後要重跑，再用 `--check` 檢查。**
- 補上 hashchange 監聽（以前點通知換 `#日期` 不會換頁）。
- sw.js VERSION 改成 `ink-calendar-v10`。

## ★ 目前狀態（2026-09-25 收工）
- 最新提交 7154c73，sw ink-calendar-v10，已上線並用 curl 比對過。
- 改內容流程：改 data → validate（需要 opencc）→ `python tools/build_share.py` → `--check` → sw VERSION 加一 → push。
- 推播與分享的細節見 `動畫語錄日曆\進度備忘.md` 最後的「目前狀態總覽」。

## 2026-10-23 審稿
- 子代理逐則看完 465 則，找到 6 處，我逐一核對文庫後修正：金剛經 2027-06-29 篇章（第十三分→一合理相分第三十）、
  2027-11-03「忠」解錯、2026-10-09 國慶補假、2027-02-15 春節收假、2027-06-15 改標第六十三章（三十四章該句只見於河上公本）、
  2026-10-23 白駒過隙是《知北遊》裡老聃說的。
- validate.py 漏洞：原文用字和文庫分段不同（例如金剛經 即／則）時，篇章檢查會默默跳過。
  現在這種情況要列在 `tools/篇章人工核對.txt`（日期|出處）才放行；已人工核對 7 則。守衛已注入測試：刪一行、改回錯篇章都會 exit 1。
- validate 需要的 opencc：`pip install opencc-python-reimplemented` 可用。
- 2026-10-24 依人事總處《116年政府行政機關辦公日曆表》核對 2027 全年：平日放假日、節氣、農曆節日（臘八 1/15、元宵 2/20、端午 6/9、
  七夕與立秋與父親節同在 8/8、中元 8/16、中秋 9/15、重陽與寒露同在 10/8）都與短文一致。只改了 2027-02-11（開工日卻寫「珍惜這幾天團聚」）。

## ★ 目前狀態（2026-10-24 收工；取代上面 09-25 那段）
- 最新提交 b78c9a8，sw ink-calendar-v13，已上線並用 curl 確認。
- 465 則已完成審稿；2027 全年已對照 116 年辦公日曆表。
- 改內容流程：改 data → `python tools/validate.py`（需要 `pip install opencc-python-reimplemented`）→ `python tools/build_share.py 日期…` → `--check` → sw VERSION 加一 → push。
  validate 若報「無法自動核對篇章」，人工核對後加進 `tools/篇章人工核對.txt`。
- 推播與分享的細節見 `動畫語錄日曆\進度備忘.md` 最後的「★★ 目前狀態總覽」。

## 2026-12-24 圖卡美編改版（文字與山水契合；隨這次提交上線，sw v22）
- 版面由上到下：日期＋直書原文 → 山水 → 白話短文。原來是短文夾在中間，把原文和山水隔開。
- `card.js` 的 `measure()` 先量題字和短文，山水上緣跟著題字長短走（770～890），下緣到短文第一行；短文從底端 1812 往上排。
- 出處改成直書落款：接在原文最後一行左邊，下面蓋名章。「水墨日曆」＋細線放在短文上方。
- `ink.js` 新增 `fog()`：山腳化成霧，短文寫在霧裡。`scene.js` 的 `draw(ctx, prep, top, bottom, clear)`：景物依山水區高度等比例放大，日月會往下讓開題字。
- 換行沿用空鏡的 `compose()`（以詞為單位、優先斷在標點），並讓「的」盡量不落在行首。
- 深色主題的節氣節日字改用亮一點的紅（原本對比 3.26）。
- 量測 465 天 × 淺色、深色：文字互相重疊 0、對比低於 4.5 的字 0（最低 4.68／5.64）；原文字級中位 77 → 82.9。
- 465 張 og 全部重做。以後改版面：`python tools/build_share.py` → `--check` → 提交、推送。⛔ `--check` 看不出圖是舊版面。
- `build_share.py` 新增守衛：素材、字型、資料載入失敗就中止、不存圖（以前會默默存成備援山水）。已拿掉一個素材實測，exit 1 且沒有存圖。
- `dev_server.py` 的連線排隊上限 5 → 128：同時跑好幾組時會拒絕連線，就是上面載入失敗的原因。
- 短文仍有 4 天共 5 行以「的」開頭（2027-08-07、08-09、11-24、12-16），再調會讓各行長短差太多，保留。
- 只在電腦上模擬手機畫面看過，沒有用真的手機看。
