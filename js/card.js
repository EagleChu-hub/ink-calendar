// 以 Canvas 繪製整張 9:16 日曆卡。螢幕顯示與匯出圖卡共用同一份繪製程式，確保兩者一模一樣。
// 基準座標 1080×1920。
(function (global) {
  const W = 1080, H = 1920, M = 88;
  const TITLE_SEAL = 104; // 題字方印（引首章）；比山水角落的篆書落款章大，主次分明
  const DISPLAY = '"LXGW WenKai TC", "Kaiti TC", "BiauKai", "DFKai-SB", serif';
  const BODY = '"Noto Serif TC", "Songti TC", "PMingLiU", serif';
  const NO_LINE_START = '，。、；：！？」』）…—';
  const CN_DIGIT = '〇一二三四五六七八九';

  const cnYear = (y) => String(y).split('').map((d) => CN_DIGIT[d]).join('');

  function fontsFor(entry, info) {
    const all = [entry.title, entry.quote, entry.text, entry.source, info.monthName, info.week,
      info.lunarDate, info.jieqi, info.festivals.join(''), info.ganzhiYear, cnYear(info.year), '農曆0123456789水墨日曆・'].join('');
    return [
      `400 60px ${DISPLAY}`, `700 60px ${DISPLAY}`, `300 60px ${BODY}`, `400 60px ${BODY}`,
    ].map((f) => document.fonts.load(f, all));
  }

  // 把原文切成直書的行：一個子句一行，超過 9 字的子句再均分。
  // 回傳 [{text, stops}]，stops 是行內子句結束處的字序（要畫句讀圈點的位置）。
  function columns(quote) {
    const pieces = []; // {text, end, sentence}：end 表示這段是子句結尾；sentence 是所屬整句（以 。；！？ 為界）的編號
    quote.split(/[。；！？.;!?]+/).filter((x) => x.trim()).forEach((sentence, si) => {
      for (const p of sentence.split(/[，、：,:\s]+/).filter(Boolean)) {
        if (p.length <= 9) { pieces.push({ text: p, end: true, sentence: si }); continue; }
        const n = Math.ceil(p.length / 9), size = Math.ceil(p.length / n);
        for (let i = 0; i < p.length; i += size) {
          pieces.push({ text: p.slice(i, i + size), end: i + size >= p.length, sentence: si });
        }
      }
    });
    if (pieces.length <= 5) return pieces.map((c) => ({ text: c.text, stops: [] }));
    // 行數太多時字會太小：同一句裡相鄰的子句併成一行（每行最多 8 字），不跨句合併
    const merged = [];
    for (const c of pieces) {
      const last = merged[merged.length - 1];
      if (last && last.sentence === c.sentence && last.text.length + c.text.length <= 8) {
        if (last.end) last.stops.push(last.text.length - 1);
        last.text += c.text;
        last.end = c.end;
      } else {
        merged.push({ text: c.text, stops: [], end: c.end, sentence: c.sentence });
      }
    }
    return merged;
  }

  // ---- 換行：以「詞」為單位，不把詞切成兩半 ----
  // Intl.Segmenter 是瀏覽器內建的斷詞；沒有的舊瀏覽器退回逐字換行
  const segmenters = {};
  function words(text, lang) {
    if (!('Segmenter' in Intl)) return Array.from(text);
    const seg = segmenters[lang] || (segmenters[lang] = new Intl.Segmenter(lang, { granularity: 'word' }));
    return Array.from(seg.segment(text), (x) => x.segment);
  }

  const OPEN = '「『（《〈';
  // 斷成不可再分的小段：標點黏在前一個詞後面（避頭點），上引號黏在後一個詞前面（避尾點）
  function tokenize(text, lang, kinsoku) {
    const out = [];
    let glue = false; // 上一段以上引號或數字結尾（13 號、15 分鐘），下一個詞要接在後面
    for (const w of words(text, lang)) {
      const first = Array.from(w)[0];
      if (out.length && (glue || kinsoku.includes(first))) out[out.length - 1] += w;
      else out.push(w);
      glue = OPEN.includes(w[w.length - 1]) || /[0-9\uFF10-\uFF19]$/.test(w);
    }
    return out;
  }

  // 行尾斷在哪裡比較好讀：句末最好，句中停頓其次，斷在句子中間最差
  function breakCost(tok, next) {
    const c = tok.trimEnd().slice(-1);
    if ('。！？」』…～'.includes(c)) return 0;
    if ('，、；：—'.includes(c) || /\s$/.test(tok)) return 0.03;
    return next[0] === '的' ? 0.4 : 0.16; // 「的」跟著前一個詞，不要落在行首
  }

  // 第一行若以上引號開頭，引號會突出到版心外，不佔行寬
  const hangOf = (ctx, line) => (line && '「『'.includes(line[0]) ? ctx.measureText(line[0]).width : 0);

  /**
   * 整段一起考慮的換行：在行數最少的前提下，挑「斷點自然、各行長短接近」的切法
   * @param slack 允許比最少行數多幾行（多出來的行要能換到更自然的斷點才會選用）
   */
  function compose(ctx, text, maxWidth, lang, kinsoku, { slack = 0, maxLines = 9, even = 1 } = {}) {
    let toks = tokenize(text, lang, kinsoku);
    const widthOf = (str) => ctx.measureText(str.trim()).width - hangOf(ctx, str);
    // 單一段就超過行寬（例如很長的外文）時，拆成單字才排得下
    toks = toks.flatMap((t) => (widthOf(t) > maxWidth ? Array.from(t) : [t]));
    const n = toks.length;
    // best[k][i]：前 i 段排成 k 行的最低代價
    const best = [new Array(n + 1).fill(Infinity)], from = [[]];
    best[0][0] = 0;
    let min = 0, pick = null;
    for (let k = 1; k <= Math.min(n, 12); k++) {
      best[k] = new Array(n + 1).fill(Infinity);
      from[k] = [];
      for (let i = 1; i <= n; i++) {
        let line = '';
        for (let j = i - 1; j >= 0; j--) {
          line = toks[j] + line;
          const w = widthOf(line);
          if (w > maxWidth) break;
          if (best[k - 1][j] === Infinity) continue;
          const r = 1 - w / maxWidth;
          const cost = best[k - 1][j] + even * r * r + (i < n ? breakCost(toks[i - 1], toks[i]) : 0);
          if (cost < best[k][i]) { best[k][i] = cost; from[k][i] = j; }
        }
      }
      if (best[k][n] === Infinity) continue;
      if (!min) min = k;
      const total = best[k][n] + (k - min) * 0.1;
      if (!pick || total < pick.total) pick = { k, total };
      if (k >= Math.max(min, Math.min(min + slack, maxLines))) break;
    }
    if (!pick) return [text];
    const lines = [];
    for (let k = pick.k, i = n; k > 0; k--) {
      const j = from[k][i];
      lines.unshift(toks.slice(j, i).join('').trim());
      i = j;
    }
    return lines;
  }

  function seal(ctx, x, y, s, title, c, seed) {
    const rand = global.InkScape.rng(seed * 7 + 3);
    ctx.save();
    ctx.fillStyle = c.seal;
    ctx.globalAlpha = 0.92;
    // 印邊略不規則
    ctx.beginPath();
    const j = () => (rand() - 0.5) * 5;
    ctx.moveTo(x + j(), y + j());
    ctx.lineTo(x + s + j(), y + j());
    ctx.lineTo(x + s + j(), y + s + j());
    ctx.lineTo(x + j(), y + s + j());
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // 印文：配合卡片上的橫書，先由左到右、再由上到下（朱文底、留白字）
    const chars = [...title];
    const fs = s * 0.37;
    ctx.fillStyle = c.sealText;
    ctx.font = `700 ${fs}px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pos = [[0.28, 0.29], [0.72, 0.29], [0.28, 0.72], [0.72, 0.72]];
    chars.slice(0, 4).forEach((ch, i) => ctx.fillText(ch, x + s * pos[i][0], y + s * pos[i][1]));
    // 蓋印時的斑駁留白
    ctx.fillStyle = c.paper;
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.25 + rand() * 0.5;
      ctx.fillRect(x + rand() * s, y + rand() * s, 1 + rand() * 3, 1 + rand() * 2.5);
    }
    ctx.restore();
  }

  function chip(ctx, x, y, label, c) {
    ctx.font = `400 34px ${DISPLAY}`;
    const w = ctx.measureText(label).width + 36;
    ctx.strokeStyle = c.seal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, 54, 4) : ctx.rect(x, y, w, 54);
    ctx.stroke();
    ctx.fillStyle = c.dark ? '#D9776A' : c.seal; // 深色底上印色太暗，字用亮一點的紅
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 18, y + 28);
    return w;
  }

  // 版面（基準 1080×1920）：上方留白題字，中段山水，山腳化成霧，短文寫在霧裡
  const ESSAY = { size: 44, lh: 74, bottom: 1812, maxLines: 5 };
  const QUOTE = { bottom: 960, max: 100, max1: 116, gap: 1.12, col: 1.5 }; // max1：只有一行時的字級上限
  const SOURCE = { size: 38, gap: 1.1, col: 78, seal: 60 }; // 落款：直書出處，下面蓋名章

  // 直書一行字，回傳這行字的底端
  function vertical(ctx, text, x, top, size, gap) {
    [...text].forEach((ch, k) => ctx.fillText(ch, x, top + size * gap * (k + 0.5)));
    return top + size * gap * [...text].length;
  }

  // 先量好題字和短文的位置：山水要從哪裡開始、到哪裡化成霧，都看文字佔了多少
  function measure(ctx, entry, info) {
    ctx.save();
    ctx.font = `300 290px ${BODY}`;
    const dayRight = M - 12 + ctx.measureText(LunarInfo.pad(info.day)).width;

    const cols = columns(entry.quote);
    const areaR = W - M, areaL = dayRight + 44 + (entry.source ? SOURCE.col : 0);
    const top = entry.title ? 222 + TITLE_SEAL + 30 : 240;
    const maxLen = Math.max(...cols.map((col) => col.text.length));
    const size = Math.min(cols.length <= 1 ? QUOTE.max1 : QUOTE.max,
      (areaR - areaL) / (cols.length * QUOTE.col), (QUOTE.bottom - top) / (maxLen * QUOTE.gap));
    const colW = size * QUOTE.col;
    // 行數少時，題字和落款一起置中在日期右邊的空白裡；行數多時自然填滿，仍靠右
    const right = areaR - Math.max(0, (areaR - areaL - cols.length * colW) / 2);
    const bottom = top + size * QUOTE.gap * maxLen;

    ctx.font = `400 ${ESSAY.size}px ${BODY}`;
    const essay = compose(ctx, entry.text, W - M * 2, 'zh-Hant', NO_LINE_START).slice(0, ESSAY.maxLines);
    const essayTop = ESSAY.bottom - essay.length * ESSAY.lh;
    ctx.restore();

    // 山水的上緣跟著題字走：日月和飛鳥落在題字下方；字少的日子，畫就大一點
    const sceneBottom = essayTop + 70;
    const sceneTop = Math.min(890, Math.max(770, (bottom + 70 - sceneBottom * 0.2) / 0.8));
    return { cols, size, colW, right, top, bottom, essay, essayTop, sceneTop, sceneBottom };
  }

  /**
   * @param ctx 已 scale 至 1080×1920 座標的 context
   * @param entry {title, quote, source, text} 或 null（尚無內容）
   * @param info  LunarInfo.info() 的結果
   * @param c     色票 {paper, ink, inkSoft, seal, sealText, sun, dark}
   * @param scene Scene.prepare() 的結果；null 時改畫程序化山水
   */
  function render(ctx, entry, info, c, scene = null) {
    const blank = !entry || !!entry.blank;
    entry = entry || { title: '', quote: '今日留白', source: '', text: '這一天的短文還在研墨中。留一點空白給自己，也是一種功課。' };
    const seed = info.year * 10000 + info.month * 100 + info.day;
    const m = measure(ctx, entry, info);

    const bg = { seed, month: info.month, dark: c.dark, paper: c.paper, ink: c.ink, sun: c.sun, top: m.sceneTop };
    global.InkScape.paper(ctx, W, H, bg);
    if (scene) global.Scene.draw(ctx, scene, m.sceneTop, m.sceneBottom, { left: m.right - m.colW * m.cols.length, bottom: m.bottom });
    else global.InkScape.draw(ctx, W, m.sceneBottom, bg);
    // 山腳化成霧，到山水區底端剛好全白：近景的坡和草才不會露出平切的底邊
    global.InkScape.fog(ctx, W, H, c.paper, m.essayTop - 200, m.sceneBottom - 6);

    ctx.textBaseline = 'alphabetic';

    // 年
    ctx.fillStyle = c.inkSoft;
    ctx.font = `400 38px ${BODY}`;
    ctx.textAlign = 'left';
    ctx.fillText(cnYear(info.year), M, 150);
    ctx.textAlign = 'right';
    ctx.fillText(info.ganzhiYear, W - M, 150);

    // 細線
    const hairline = (x0, x1, y) => {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = c.inkSoft;
      ctx.fillRect(x0, y - 0.75, x1 - x0, 1.5);
      ctx.restore();
    };
    hairline(M, W - M, 184);

    // 左欄：月、日、星期、農曆、節氣節日
    ctx.textAlign = 'left';
    ctx.fillStyle = c.ink;
    ctx.font = `400 50px ${DISPLAY}`;
    ctx.fillText(info.monthName, M, 290);
    ctx.font = `300 290px ${BODY}`;
    ctx.fillText(LunarInfo.pad(info.day), M - 12, 560);
    // 星期、農曆放大：縮成手機畫面時原本只有 11～12px，看不清楚
    ctx.font = `700 52px ${DISPLAY}`;
    ctx.fillText(info.week, M, 654);
    ctx.fillStyle = c.inkSoft;
    ctx.font = `400 42px ${BODY}`;
    ctx.fillText('農曆' + info.lunarDate, M, 718);

    let cx = M;
    for (const label of [info.jieqi, ...info.festivals].filter(Boolean)) {
      cx += chip(ctx, cx, 748, label, c) + 16;
    }

    // 右欄：直書原文，由右至左。
    // 題字方印當作「引首章」蓋在第一行正上方：看完日期後，紅印把視線帶到原文的起點（最右一行）
    if (entry.title) {
      const sx = Math.min(m.right - m.colW / 2 - TITLE_SEAL / 2, W - M - TITLE_SEAL); // 方印對齊第一行
      seal(ctx, sx, 222, TITLE_SEAL, entry.title, c, seed);
    }
    ctx.font = `400 ${m.size}px ${DISPLAY}`;
    ctx.fillStyle = blank ? c.inkSoft : c.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const colX = (i) => m.right - m.colW * (i + 0.5);
    m.cols.forEach((col, i) => vertical(ctx, col.text, colX(i), m.top, m.size, QUOTE.gap));

    // 句讀圈點：合併成一行的句子之間，在前一句末字的右下角畫一個淡墨小圈，像古書的圈點
    ctx.strokeStyle = c.inkSoft;
    ctx.lineWidth = Math.max(1.5, m.size * 0.035);
    m.cols.forEach((col, i) => {
      for (const k of col.stops) {
        ctx.beginPath();
        ctx.arc(colX(i) + m.size * 0.5, m.top + m.size * QUOTE.gap * (k + 0.5) + m.size * 0.4, m.size * 0.08, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // 落款：出處寫成一行小字，接在原文最後一行的左邊、低一個字開始，下面蓋篆書名章，像書畫的題款
    const sx = m.right - m.colW * m.cols.length - SOURCE.col / 2 + (m.colW - m.size) / 4;
    let sy = m.top + m.size * QUOTE.gap;
    if (entry.source) {
      ctx.fillStyle = c.ink; // 小字又可能落在山影上，用深墨才清楚
      ctx.font = `400 ${SOURCE.size}px ${DISPLAY}`;
      // 出處長的時候往上提，整行（含名章）不要伸進山水裡
      const need = [...entry.source].length * SOURCE.size * SOURCE.gap + 18 + SOURCE.seal * 1.3;
      sy = Math.max(m.top, Math.min(sy, QUOTE.bottom - need));
      sy = vertical(ctx, entry.source, sx, sy, SOURCE.size, SOURCE.gap) + 18;
    }
    if (scene && scene.seal && entry.source) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(scene.seal.img, sx - SOURCE.seal / 2, sy, SOURCE.seal, SOURCE.seal * scene.seal.ratio);
      ctx.restore();
    }

    // 日曆名稱和一條細線：把山水和短文分開，也讓存圖、截圖轉傳時看得出出處。
    // 位置在畫面中下段，IG 貼文裁切、限時動態的上下介面都不會蓋到
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = c.inkSoft;
    ctx.font = `400 26px ${BODY}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    const nameY = m.essayTop - 34;
    ctx.fillText('水墨日曆', M, nameY);
    const nameW = ctx.measureText('水墨日曆').width;
    ctx.restore();
    hairline(M + nameW + 18, W - M, nameY);

    // 白話短文
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = c.ink;
    ctx.font = `400 ${ESSAY.size}px ${BODY}`;
    m.essay.forEach((ln, i) => ctx.fillText(ln, M - hangOf(ctx, ln), m.essayTop + ESSAY.lh * (i + 0.5)));
  }

  global.Card = { W, H, render, fontsFor, measure };
})(window);
