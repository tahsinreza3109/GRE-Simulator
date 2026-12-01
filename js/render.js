/* Question rendering and answer logic for every shorter-GRE item type. */
(function () {
  const L = "ABCDEFGHIJ";
  const ROMAN = ["i", "ii", "iii"];
  const QC_CHOICES = ["Quantity A is greater.", "Quantity B is greater.", "The two quantities are equal.", "The relationship cannot be determined from the information given."];

  const TYPE_LABEL = {
    tc1: "Text Completion (1 blank)", tc2: "Text Completion (2 blanks)", tc3: "Text Completion (3 blanks)",
    se: "Sentence Equivalence", rc1: "Reading Comp: select one", rcm: "Reading Comp: select one or more",
    rcs: "Reading Comp: select-in-passage", qc: "Quantitative Comparison", mc1: "Multiple Choice: one answer",
    mcm: "Multiple Choice: one or more", ne: "Numeric Entry", nef: "Numeric Entry (fraction)",
  };
  const SHORT = { tc1: "TC1", tc2: "TC2", tc3: "TC3", se: "SE", rc1: "RC", rcm: "RC-multi", rcs: "RC-select", qc: "QC", mc1: "MC", mcm: "MC-multi", ne: "NE", nef: "NE-frac" };

  const TOP_DIR = {
    tc1: "Select one entry for the blank. Fill the blank in the way that best completes the text.",
    tc2: "For each blank select one entry from the corresponding column of choices. Fill all blanks in the way that best completes the text.",
    tc3: "For each blank select one entry from the corresponding column of choices. Fill all blanks in the way that best completes the text.",
    se: "Select the <b>two</b> answer choices that, when used to complete the sentence, fit the meaning of the sentence as a whole <b>and</b> produce completed sentences that are alike in meaning.",
    rcm: "Consider each of the answer choices separately and select all that apply.",
  };
  const PROMPT = {
    tc1: "Select one answer choice.", tc2: "Select one entry from each column.", tc3: "Select one entry from each column.",
    se: "Select exactly two answer choices.", rc1: "Select one answer choice.", rcm: "Select one or more answer choices.",
    rcs: "Click on a sentence in the passage.", qc: "Select one answer choice.", mc1: "Select one answer choice.",
    mcm: "Select one or more answer choices.", ne: "", nef: "",
  };

  function isMulti(t) { return t === "se" || t === "rcm" || t === "mcm"; }
  function isSingle(t) { return t === "tc1" || t === "rc1" || t === "mc1" || t === "qc"; }

  function emptyAnswer(q) {
    if (isMulti(q.type)) return [];
    if (q.type === "tc2" || q.type === "tc3") return new Array(+q.type[2]).fill(null);
    if (q.type === "nef") return ["", ""];
    if (q.type === "ne") return "";
    return null;
  }
  function hasAnswer(q, a) {
    if (a == null) return false;
    if (Array.isArray(a)) {
      if (q.type === "nef") return a[0] !== "" || a[1] !== "";
      return a.some(x => x != null && x !== "");
    }
    return a !== "";
  }
  // Answered | Incomplete | Not Answered
  function status(q, a) {
    if (!hasAnswer(q, a)) return "Not Answered";
    if (q.type === "se" && a.length !== 2) return "Incomplete";
    if ((q.type === "tc2" || q.type === "tc3") && a.some(x => x == null)) return "Incomplete";
    if (q.type === "nef" && (a[0] === "" || a[1] === "")) return "Incomplete";
    return "Answered";
  }
  function num(s) {
    if (s == null) return NaN;
    s = String(s).replace(/,/g, "").trim();
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function isCorrect(q, a) {
    const k = q.answer;
    if (!hasAnswer(q, a)) return false;
    switch (q.type) {
      case "tc1": case "rc1": case "mc1": case "qc": return a === k;
      case "se": case "rcm": case "mcm": return a.length === k.length && k.every(x => a.includes(x));
      case "tc2": case "tc3": return k.every((x, i) => a[i] === x);
      case "rcs": return a === k;
      case "ne": { const u = num(a), v = num(k); return !isNaN(u) && Math.abs(u - v) < 1e-9 * Math.max(1, Math.abs(v)); }
      case "nef": {
        const [kn, kd] = k.split("/").map(Number);
        const n = num(a[0]), d = num(a[1]);
        if (isNaN(n) || isNaN(d) || d === 0) return false;
        return Math.abs(n / d - kn / kd) < 1e-9;
      }
    }
    return false;
  }
  function answerText(q, a, stim) {
    if (!hasAnswer(q, a)) return "—";
    switch (q.type) {
      case "tc1": return strip(q.choices[L.indexOf(a)] || a);
      case "tc2": case "tc3": return a.map((x, i) => x == null ? "—" : strip(q.blanks[i][L.indexOf(x)])).join(" / ");
      case "se": return a.slice().sort().map(x => strip(q.choices[L.indexOf(x)])).join(", ");
      case "rcm": case "mcm": return a.slice().sort().join(", ");
      case "rcs": return "Sentence " + (a + 1);
      case "nef": return a[0] + "/" + a[1];
      default: return String(a);
    }
  }
  function keyText(q) { return answerText(q, q.answer); }
  function strip(h) { const d = document.createElement("div"); d.innerHTML = h || ""; return d.textContent.trim(); }

  function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function figure(src) {
    const f = h("div", "figure"); const img = new Image(); img.src = src; img.alt = "Figure"; f.appendChild(img); return f;
  }

  /* Render a question into `stage`.
     ctx: { q, stim, ans, onChange(newAns), review: bool, range: "Questions 6 to 8" (unused) } */
  function render(stage, ctx) {
    const { q, stim } = ctx;
    let ans = ctx.ans == null ? emptyAnswer(q) : JSON.parse(JSON.stringify(ctx.ans));
    const RO = !!ctx.review;
    const set = v => { ans = v; if (!RO) ctx.onChange(JSON.parse(JSON.stringify(v))); };
    stage.innerHTML = "";
    let main, leftInner = null;

    if (stim) {
      const wrap = h("div", "pane-wrap");
      const left = h("div", "pane left");
      const banner = h("div", "banner", q.dir && /based on/i.test(q.dir) ? q.dir : (q.type.startsWith("rc") ? "Question is based on this passage." : "Questions are based on the following data."));
      left.appendChild(banner);
      leftInner = h("div", "inner stim");
      if (stim.figure) leftInner.appendChild(figure(stim.figure));
      if (q.type === "rcs" || (stim.sentences && stim.sentences.length)) {
        renderSentences(leftInner, stim, q, ans, RO, v => { set(v); });
      } else if (stim.html) {
        leftInner.insertAdjacentHTML("beforeend", stim.html);
      }
      left.appendChild(leftInner);
      const right = h("div", "pane");
      main = h("div", "inner");
      right.appendChild(main);
      wrap.append(left, right);
      stage.appendChild(wrap);
      if (PROMPT[q.type]) right.appendChild(h("div", "prompt-box", PROMPT[q.type]));
    } else {
      const single = h("div", "single");
      main = h("div", "inner");
      single.appendChild(main);
      stage.appendChild(single);
      if (PROMPT[q.type]) single.appendChild(h("div", "prompt-box", PROMPT[q.type]));
    }

    // directions line
    const extraDir = q.dir && !/based on/i.test(q.dir) ? q.dir : null;
    if (TOP_DIR[q.type] && !(q.type === "rcm" && extraDir)) main.appendChild(h("p", "dir" + (q.type.startsWith("tc") || q.type === "se" ? "" : ""), TOP_DIR[q.type]));
    if (extraDir) main.appendChild(h("p", "dir", extraDir));

    const t = q.type;
    if (t === "qc") {
      if (q.stem) main.appendChild(h("div", "qc-given", q.stem));
      if (q.figure) main.appendChild(figure(q.figure));
      const tb = h("table", "qc-table");
      tb.innerHTML = "<tr><th>Quantity A</th><th>Quantity B</th></tr><tr><td></td><td></td></tr>";
      tb.rows[1].cells[0].innerHTML = q.qa; tb.rows[1].cells[1].innerHTML = q.qb;
      main.appendChild(tb);
      main.appendChild(choiceList(QC_CHOICES, "oval", q, ans, RO, set, true));
    } else if (t === "tc1" || t === "tc2" || t === "tc3") {
      const stem = h("div", "stem");
      main.appendChild(stem);
      const cols = h("div", "tc-cols");
      const colsData = t === "tc1" ? [q.choices] : q.blanks;
      const draw = () => {
        let html = q.stem;
        if (t === "tc1") {
          const w = ans ? strip(q.choices[L.indexOf(ans)]) : "";
          html = html.replace(/_{3,}/, `<span class="blank${w ? " filled" : ""}">${w || "&nbsp;"}</span>`);
        } else {
          ROMAN.forEach((r, i) => {
            const w = ans[i] ? strip(q.blanks[i][L.indexOf(ans[i])]) : "";
            const re = new RegExp("\\(" + r + "\\)\\s*_{3,}");
            html = html.replace(re, `<span class="blank${w ? " filled" : ""}">${w || "(" + r + ")"}</span>`);
          });
        }
        stem.innerHTML = html;
      };
      colsData.forEach((col, ci) => {
        const c = h("div", "tc-col");
        if (t !== "tc1") c.appendChild(h("div", "hd", "Blank (" + ROMAN[ci] + ")"));
        const box = h("div", "tc-opts");
        col.forEach((txt, oi) => {
          const o = h("div", "opt", txt);
          const letter = L[oi];
          const isSel = t === "tc1" ? ans === letter : ans[ci] === letter;
          if (isSel) o.classList.add("sel");
          if (RO) {
            const keyL = t === "tc1" ? q.answer : q.answer[ci];
            if (letter === keyL) o.classList.add("rev-key");
            if (isSel && letter !== keyL) o.classList.add("rev-wrong");
          } else {
            o.addEventListener("click", () => {
              if (t === "tc1") { set(ans === letter ? null : letter); }
              else { const a = ans.slice(); a[ci] = a[ci] === letter ? null : letter; set(a); }
              box.querySelectorAll(".opt").forEach((x, xi) => x.classList.toggle("sel", (t === "tc1" ? ans : ans[ci]) === L[xi]));
              draw();
            });
          }
          box.appendChild(o);
        });
        c.appendChild(box);
        cols.appendChild(c);
      });
      draw();
      main.appendChild(cols);
    } else {
      if (q.stem) main.appendChild(h("div", "stem", q.stem));
      if (q.figure) main.appendChild(figure(q.figure));
      if (t === "se" || t === "rcm" || t === "mcm") {
        main.appendChild(choiceList(q.choices, "box", q, ans, RO, set, false, t === "se" ? 2 : 0));
      } else if (t === "rc1" || t === "mc1") {
        main.appendChild(choiceList(q.choices, "oval", q, ans, RO, set, true));
      } else if (t === "ne") {
        const w = h("div", "ne");
        const inp = h("input"); inp.type = "text"; inp.value = ans || ""; inp.maxLength = 10; inp.autocomplete = "off"; inp.spellcheck = false;
        inp.setAttribute("aria-label", "Answer");
        if (RO) inp.disabled = true;
        inp.addEventListener("input", () => {
          let v = inp.value.replace(/[^0-9.\-]/g, "");
          v = v.replace(/(?!^)-/g, "");
          const p = v.indexOf("."); if (p >= 0) v = v.slice(0, p + 1) + v.slice(p + 1).replace(/\./g, "");
          if (v !== inp.value) inp.value = v;
          set(v);
        });
        w.appendChild(inp); main.appendChild(w);
        ctx.transferTarget = val => { inp.value = String(val).replace(/,/g, ""); set(inp.value); };
        if (RO) markNE(main, q, ans);
      } else if (t === "nef") {
        const w = h("div", "ne");
        const a = h("input"), b = h("input");
        [a, b].forEach((inp, i) => {
          inp.type = "text"; inp.value = ans[i] || ""; inp.maxLength = 8; inp.autocomplete = "off"; inp.spellcheck = false;
          if (RO) inp.disabled = true;
          inp.addEventListener("input", () => {
            let v = inp.value.replace(/[^0-9\-]/g, "").replace(/(?!^)-/g, "");
            if (v !== inp.value) inp.value = v;
            const n = ans.slice(); n[i] = v; set(n);
          });
        });
        a.setAttribute("aria-label", "Numerator"); b.setAttribute("aria-label", "Denominator");
        w.append(a, h("div", "bar"), b); main.appendChild(w);
        main.appendChild(h("p", "ne-note", "Enter your answer as a fraction, with the numerator and denominator in their respective answer boxes. Backspace to erase."));
        if (RO) markNE(main, q, ans);
      } else if (t === "rcs") {
        // sentence picking happens in the left pane
      }
    }
    return ctx;
  }

  function markNE(main, q, ans) {
    const ok = isCorrect(q, ans);
    main.querySelectorAll(".ne input").forEach(i => i.style.outline = "3px solid " + (ok ? "#1e7a3c" : "#b3261e"));
  }

  function choiceList(items, mark, q, ans, RO, set, single, exact) {
    const ul = h("ul", "choices");
    items.forEach((txt, i) => {
      const letter = L[i];
      const li = h("li");
      li.appendChild(h("span", mark));
      li.appendChild(h("span", "ct", txt));
      const isSel = () => single ? ans === letter : (ans || []).includes(letter);
      if (isSel()) li.classList.add("sel");
      if (RO) {
        const key = q.answer;
        const inKey = Array.isArray(key) ? key.includes(letter) : key === letter;
        if (inKey) li.classList.add("rev-correct");
        else if (isSel()) li.classList.add("rev-wrong");
      } else {
        li.addEventListener("click", () => {
          // keep this list's own copy of the answer in step with what is saved
          if (single) ans = ans === letter ? null : letter;
          else {
            const a = (ans || []).slice(); const k = a.indexOf(letter);
            if (k >= 0) a.splice(k, 1); else a.push(letter);
            ans = a;
          }
          set(ans);
          ul.querySelectorAll("li").forEach((x, xi) => x.classList.toggle("sel", single ? ans === L[xi] : ans.includes(L[xi])));
        });
      }
      ul.appendChild(li);
    });
    return ul;
  }

  function renderSentences(container, stim, q, ans, RO, set) {
    const wrap = h("div", "sip");
    let p = h("p");
    stim.sentences.forEach((s, i) => {
      let txt = s;
      if (txt.startsWith("\n")) { if (p.childNodes.length) { wrap.appendChild(p); p = h("p"); } txt = txt.replace(/^\n+/, ""); }
      const sp = h("span", "snt", txt);
      if (q.type === "rcs") {
        if (ans === i) sp.classList.add("sel");
        if (RO) {
          if (q.answer === i) sp.classList.add("rev-key");
        } else {
          sp.addEventListener("click", () => {
            ans = ans === i ? null : i;
            set(ans);
            wrap.querySelectorAll(".snt").forEach((x, xi) => x.classList.toggle("sel", ans === xi));
          });
        }
      } else sp.classList.remove("snt");
      p.appendChild(sp); p.appendChild(document.createTextNode(" "));
    });
    if (p.childNodes.length) wrap.appendChild(p);
    container.appendChild(wrap);
  }

  window.GRERender = { render, status, isCorrect, hasAnswer, emptyAnswer, answerText, keyText, TYPE_LABEL, SHORT, QC_CHOICES, strip };
})();
