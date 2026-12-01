/* GRE Simulator: profiles, test assembly from the section pool, test runner, results. */
(function () {
  "use strict";
  const BANK = window.GRE_BANK;
  const R = window.GRERender, SC = window.GREScore;
  const TIME = { AWA: 1800, V1: 1080, V2: 1380, Q1: 1260, Q2: 1560 }; // official (ETS) section times, seconds
  const COUNT = { V1: 12, V2: 15, Q1: 12, Q2: 15 };
  const MEAS = { V: "Verbal Reasoning", Q: "Quantitative Reasoning" };
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtClock = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return `${String(h).padStart(2, "0")} : ${String(m).padStart(2, "0")} : ${String(x).padStart(2, "0")}`; };
  const fmtMS = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const fmtDate = t => new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

  /* ---------------- storage ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.error(e); toastErr("Could not save to browser storage: " + e.message); return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };
  function toastErr(m) { const d = document.createElement("div"); d.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#b3261e;color:#fff;padding:10px 16px;border-radius:6px;z-index:99"; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 6000); }

  /* ---------------- users ---------------- */
  const Users = {
    list() { return store.get("gre_users", []); },
    save(l) { store.set("gre_users", l); },
    current() { const id = store.get("gre_current", null); return this.list().find(u => u.id === id) || null; },
    use(id) { store.set("gre_current", id); },
    data(id) { const d = store.get("gre_u_" + id, null) || {}; return Object.assign({ used: {}, usedAwa: {}, attempts: [], run: null }, d); },
    put(id, d) { return store.set("gre_u_" + id, d); },
    create(name, pin) {
      const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const l = this.list(); l.push({ id, name: name.trim(), pin: pin ? hash(pin) : null, created: Date.now() }); this.save(l);
      this.put(id, { used: {}, usedAwa: {}, attempts: [], run: null }); return id;
    },
    remove(id) { this.save(this.list().filter(u => u.id !== id)); store.del("gre_u_" + id); if (store.get("gre_current") === id) store.del("gre_current"); },
  };
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

  /* ---------------- bank access ---------------- */
  window.GRE_SETS = window.GRE_SETS || {};
  function loadSet(n) {
    return new Promise((res, rej) => {
      if (GRE_SETS[n]) return res(GRE_SETS[n]);
      const meta = BANK.sets[n]; if (!meta) return rej(new Error("Unknown set " + n));
      const s = document.createElement("script"); s.src = meta.file;
      s.onload = () => GRE_SETS[n] ? res(GRE_SETS[n]) : rej(new Error("Set " + n + " did not register"));
      s.onerror = () => rej(new Error("Could not load " + meta.file)); document.head.appendChild(s);
    });
  }
  const secById = id => BANK.sections.find(s => s.id === id);
  async function sectionItems(sid) {
    const s = secById(sid); const set = await loadSet(s.set);
    return set.sections[s.key].map(q => ({ q, stim: q.stim ? set.stimuli[q.stim] : null }));
  }
  function awaById(id) { return BANK.awa.find(a => a.id === id); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function poolStatus(ud) {
    const out = {};
    for (const m of ["V", "Q"]) for (const role of ["base", "easy", "mid", "hard"]) {
      const all = BANK.sections.filter(s => s.measure === m && s.role === role);
      out[m + role] = { total: all.length, left: all.filter(s => !ud.used[s.id]).length };
    }
    out.awa = { total: BANK.awa.length, left: BANK.awa.filter(a => !ud.usedAwa[a.id]).length };
    out.tests = Math.min(out.Vbase.left, out.Qbase.left);
    return out;
  }

  /* ---------------- views ---------------- */
  const home = $("#home"), test = $("#test"), stage = $("#stage");
  let user = null, view = "dash";

  function boot() {
    if (!BANK || !BANK.sections || !BANK.sections.length) { home.innerHTML = '<div class="wrap"><div class="panel"><h2>Question bank missing</h2><p>data/bank.js was not found or is empty. Run tools/build_bank.py.</p></div></div>'; return; }
    user = Users.current();
    if (!user) return showLogin();
    const ud = Users.data(user.id);
    if (ud.run && ud.run.state === "live") { ud.run.state = "saved"; Users.put(user.id, ud); }
    showHome(location.hash.replace("#", "") || "dash");
  }

  function showLogin() {
    test.classList.add("hidden"); home.classList.remove("hidden");
    const list = Users.list();
    home.innerHTML = `
      <div class="hero"><div class="w"><h1>GRE General Test Simulator</h1>
      <p>Shorter GRE (since September 22, 2023): Analytical Writing, then section-adaptive Verbal and Quantitative Reasoning on official timing. Each user has a personal key: sections you have seen are never repeated for you.</p></div></div>
      <div class="wrap">
        <div class="panel"><h2>Choose your profile</h2>
          ${list.length ? `<div class="grid">${list.map(u => `<div class="card"><h3>${esc(u.name)}</h3><div class="meta">Created ${fmtDate(u.created)}${u.pin ? " · PIN protected" : ""}<br>${Users.data(u.id).attempts.length} test(s) on record</div><div class="row"><button class="btn primary" data-login="${u.id}">Continue as ${esc(u.name)}</button></div></div>`).join("")}</div>` : `<p class="small">No profiles yet on this browser. Create one below.</p>`}
        </div>
        <div class="panel"><h2>New profile</h2>
          <div class="opts"><label>Name <input id="nu-name" maxlength="40" style="padding:6px 8px;font-size:15px"></label>
          <label>PIN (optional) <input id="nu-pin" type="password" maxlength="12" style="padding:6px 8px;font-size:15px;width:110px"></label>
          <button class="btn primary" id="nu-go">Create profile</button></div>
          <p class="small">Profiles live in this browser's storage. Use Settings → Export to move a profile (with its record of used sections, scores and answers) to another browser or computer, and Import there.</p>
          <div class="opts"><label class="btn">Import a profile file <input type="file" id="imp" accept=".json" class="hidden"></label></div>
        </div>
      </div>`;
    home.querySelectorAll("[data-login]").forEach(b => b.onclick = () => {
      const u = Users.list().find(x => x.id === b.dataset.login);
      if (u.pin) { const p = prompt("PIN for " + u.name); if (p == null) return; if (hash(p) !== u.pin) return alert("Wrong PIN."); }
      Users.use(u.id); boot();
    });
    $("#nu-go").onclick = () => {
      const n = $("#nu-name").value.trim(); if (!n) return alert("Enter a name.");
      if (Users.list().some(u => u.name.toLowerCase() === n.toLowerCase())) return alert("A profile with that name exists.");
      Users.use(Users.create(n, $("#nu-pin").value)); boot();
    };
    $("#imp").onchange = e => importProfile(e.target.files[0]);
  }

  function importProfile(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const o = JSON.parse(fr.result);
        if (!o || o.kind !== "gre-sim-profile" || !o.user || !o.data) throw new Error("Not a simulator profile file.");
        const l = Users.list();
        const ex = l.find(u => u.id === o.user.id);
        if (ex && !confirm(`Profile "${ex.name}" already exists here. Replace it with the imported copy?`)) return;
        Users.save(l.filter(u => u.id !== o.user.id).concat([o.user]));
        Users.put(o.user.id, o.data); Users.use(o.user.id); boot();
      } catch (err) { alert("Import failed: " + err.message); }
    };
    fr.readAsText(file);
  }
  function exportProfile() {
    const o = { kind: "gre-sim-profile", version: 1, exported: Date.now(), user, data: Users.data(user.id) };
    const blob = new Blob([JSON.stringify(o)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "GRE-profile-" + user.name.replace(/[^\w-]+/g, "_") + "-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function showHome(tab) {
    view = tab || "dash";
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
    GRECalc.hide(); test.classList.add("hidden"); home.classList.remove("hidden");
    const tabs = [["dash", "Dashboard"], ["history", "History"], ["guide", "GRE Guide"], ["settings", "Settings"]];
    home.innerHTML = `
      <div class="hero"><div class="w">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h1 style="margin-right:auto">GRE General Test Simulator</h1>
        <span>Signed in as <b>${esc(user.name)}</b></span><button class="btn" id="switch">Switch user</button></div>
        <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === view ? "on" : ""}">${l}</button>`).join("")}</div>
      </div></div>
      <div class="wrap" id="tabbody"></div>`;
    home.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => showHome(b.dataset.tab));
    $("#switch").onclick = () => { store.del("gre_current"); user = null; showLogin(); };
    const body = $("#tabbody");
    if (view === "dash") dash(body);
    else if (view === "history") historyTab(body);
    else if (view === "guide") body.innerHTML = window.GRE_GUIDE_HTML || "";
    else if (view === "settings") settingsTab(body);
    window.scrollTo(0, 0);
  }

  function dash(body) {
    const ud = Users.data(user.id), ps = poolStatus(ud);
    const last = ud.attempts.filter(a => !a.canceled).slice(-1)[0];
    const best = (m) => Math.max(...ud.attempts.filter(a => !a.canceled && a.result[m].scaled).map(a => a.result[m].scaled), 0) || "—";
    const opts = store.get("gre_opts", { pause: true, skipAwa: false, showRoute: false });
    const runCard = ud.run ? `<div class="panel" style="border-color:#3f74b8"><h2>Test in progress</h2>
        <p>${esc(ud.run.title)} · started ${fmtDate(ud.run.created)} · now in ${esc(planLabel(ud.run))}</p>
        <div class="row" style="display:flex;gap:10px"><button class="btn primary" id="resume">Resume test</button><button class="btn" id="abandon">Abandon test</button></div>
        <p class="small">Abandoning deletes this unfinished test and puts its questions back into your pool.</p></div>` : "";
    body.innerHTML = `
      ${runCard}
      <div class="panel"><h2>Start a new adaptive test</h2>
        <p>Each test is assembled for you from the section pool: Analytical Writing (30 min), a <b>base</b> Verbal and a <b>base</b> Quant section of average difficulty, then a second Verbal and a second Quant section chosen from the <b>easier, medium or harder</b> pool according to how you did on the first section of that measure. Every section you open is retired from your pool.</p>
        <div class="flow">
          <div class="st"><b>Section 1</b>Analytical Writing<br>Issue task · 30:00</div><span class="ar">→</span>
          <div class="st"><b>Sections 2-3</b>Verbal 1 (12 q · 18:00)<br>Quant 1 (12 q · 21:00)</div><span class="ar">→ routing →</span>
          <div class="st"><b>Sections 4-5</b>Verbal 2 (15 q · 23:00)<br>Quant 2 (15 q · 26:00)<br><span class="small">easier / medium / harder</span></div>
        </div>
        <table class="info" style="max-width:720px"><tr><th>Your pool</th><th>Base (Section 1)</th><th>Easier S2</th><th>Medium S2</th><th>Harder S2</th></tr>
          <tr><td>Verbal</td><td>${ps.Vbase.left} / ${ps.Vbase.total}</td><td>${ps.Veasy.left} / ${ps.Veasy.total}</td><td>${ps.Vmid.left} / ${ps.Vmid.total}</td><td>${ps.Vhard.left} / ${ps.Vhard.total}</td></tr>
          <tr><td>Quant</td><td>${ps.Qbase.left} / ${ps.Qbase.total}</td><td>${ps.Qeasy.left} / ${ps.Qeasy.total}</td><td>${ps.Qmid.left} / ${ps.Qmid.total}</td><td>${ps.Qhard.left} / ${ps.Qhard.total}</td></tr>
          <tr><td>Issue prompts</td><td colspan="4">${ps.awa.left} / ${ps.awa.total} unused</td></tr></table>
        <p><b>${ps.tests}</b> fresh test(s) available for ${esc(user.name)}.</p>
        <div class="opts">
          <label><input type="checkbox" id="o-pause" ${opts.pause ? "checked" : ""}> Allow Pause (the real test has none)</label>
          <label><input type="checkbox" id="o-skip" ${opts.skipAwa ? "checked" : ""}> Skip Analytical Writing</label>
          <label><input type="checkbox" id="o-route" ${opts.showRoute ? "checked" : ""}> Tell me my routing after Section 1</label>
        </div>
        <div style="margin-top:10px"><button class="btn primary" id="newtest" ${ps.tests && !ud.run ? "" : "disabled"}>Start new test</button>
        ${ud.run ? '<span class="small"> Finish or abandon the test in progress first.</span>' : ""}${!ps.tests ? '<span class="small"> No unused base sections left for this profile (Settings → reset pool to allow repeats).</span>' : ""}</div>
      </div>
      <div class="panel"><h2>Your record</h2>
        <div class="score-row">
          <div class="score"><div class="lbl">Tests completed</div><div class="val">${ud.attempts.length}</div><div class="sub">${ud.attempts.filter(a => a.canceled).length} canceled</div></div>
          <div class="score"><div class="lbl">Latest V / Q</div><div class="val">${last ? (last.result.V.scaled || "NS") + " / " + (last.result.Q.scaled || "NS") : "—"}</div><div class="sub">${last ? fmtDate(last.finished) : "no tests yet"}</div></div>
          <div class="score"><div class="lbl">Best Verbal</div><div class="val">${best("V")}</div><div class="sub">estimated scale</div></div>
          <div class="score"><div class="lbl">Best Quant</div><div class="val">${best("Q")}</div><div class="sub">estimated scale</div></div>
        </div>
        ${ud.attempts.length ? '<button class="btn" id="tohist">Open history</button>' : ""}
      </div>`;
    const saveOpts = () => store.set("gre_opts", { pause: $("#o-pause").checked, skipAwa: $("#o-skip").checked, showRoute: $("#o-route").checked });
    ["#o-pause", "#o-skip", "#o-route"].forEach(s => $(s).onchange = saveOpts);
    $("#newtest").onclick = () => { saveOpts(); startNew(); };
    if ($("#resume")) $("#resume").onclick = () => resumeRun();
    if ($("#abandon")) $("#abandon").onclick = () => { if (confirm("Abandon this test? It is deleted without a score, and its questions go back into your pool.")) { const d = Users.data(user.id); const r = d.run; d.run = null; releaseSections(d, r); Users.put(user.id, d); showHome("dash"); } };
    if ($("#tohist")) $("#tohist").onclick = () => showHome("history");
  }

  function historyTab(body) {
    const ud = Users.data(user.id);
    if (!ud.attempts.length) { body.innerHTML = '<div class="panel"><h2>History</h2><p>No completed tests yet.</p></div>'; return; }
    const rows = ud.attempts.slice().reverse().map(a => {
      const r = a.result;
      const sc = m => a.canceled ? "canceled" : (r[m].scaled || "NS");
      return `<tr class="click" data-att="${a.id}"><td>${esc(a.title)}</td><td>${fmtDate(a.finished)}</td>
        <td>${sc("V")}</td><td>${sc("Q")}</td><td>${a.awaSelf != null ? a.awaSelf : "—"}</td>
        <td>${r.V.raw}/27 · ${SC.TIER_NAME[r.V.tier] || "—"}</td><td>${r.Q.raw}/27 · ${SC.TIER_NAME[r.Q.tier] || "—"}</td>
        <td><button class="btn" data-del="${a.id}" style="padding:3px 10px;color:#b3261e">Delete</button></td></tr>`;
    }).join("");
    body.innerHTML = `<div class="panel"><h2>History (${ud.attempts.length})</h2>
      <p class="small">Every attempt keeps your answers, time per question, routing and scores. Click a row to open its full report and question review.</p>
      <div style="overflow:auto"><table class="qlist"><tr><th>Test</th><th>Finished</th><th>Verbal</th><th>Quant</th><th>AWA (self)</th><th>Verbal raw · S2</th><th>Quant raw · S2</th><th></th></tr>${rows}</table></div></div>`;
    body.querySelectorAll("[data-att]").forEach(tr => tr.onclick = () => showResults(tr.dataset.att));
    body.querySelectorAll("[data-del]").forEach(b => b.onclick = e => { e.stopPropagation(); deleteAttempt(b.dataset.del, () => showHome("history")); });
  }

  // Return a test's sections and essay prompt to the user's pool, unless another record still uses them.
  function releaseSections(d, rec) {
    if (!rec || !rec.secs) return;
    const stillUsed = new Set(), awaUsed = new Set();
    for (const o of d.attempts.concat(d.run ? [d.run] : [])) {
      if (o === rec || !o.secs) continue;
      for (const k of ["V1", "Q1", "V2", "Q2"]) if (o.secs[k] && o.secs[k].sid) stillUsed.add(o.secs[k].sid);
      if (o.secs.AWA) awaUsed.add(o.secs.AWA.awa);
    }
    for (const k of ["V1", "Q1", "V2", "Q2"]) { const s = rec.secs[k]; if (s && s.sid && !stillUsed.has(s.sid)) delete d.used[s.sid]; }
    if (rec.secs.AWA && !awaUsed.has(rec.secs.AWA.awa)) delete d.usedAwa[rec.secs.AWA.awa];
  }
  function deleteAttempt(id, after) {
    const d = Users.data(user.id);
    const a = d.attempts.find(x => x.id === id); if (!a) return after();
    if (!confirm(`Delete "${a.title}" (${fmtDate(a.finished)}) permanently?\n\nIts answers and scores are removed, and its questions go back into your pool so you can take them again.`)) return;
    d.attempts = d.attempts.filter(x => x.id !== id);
    releaseSections(d, a);
    Users.put(user.id, d); after();
  }

  function settingsTab(body) {
    const st = SC.settings();
    const ud = Users.data(user.id);
    body.innerHTML = `
      <div class="panel"><h2>Profile</h2>
        <p>Profile <b>${esc(user.name)}</b> · ${ud.attempts.length} attempts · ${Object.keys(ud.used).length} sections used.</p>
        <div class="opts"><button class="btn" id="exp">Export profile (.json)</button>
        <label class="btn">Import profile <input type="file" id="imp2" accept=".json" class="hidden"></label>
        <button class="btn" id="resetpool">Reset my used-section pool</button>
        <button class="btn" id="delprof" style="color:#b3261e">Delete this profile</button></div>
        <p class="small">Resetting the pool lets sections repeat for you; your scores and answers are kept.</p>
      </div>
      <div class="panel"><h2>Routing cutoffs (Section 1 correct out of 12)</h2>
        <p class="small">ETS does not publish its cutoffs. Defaults follow Magoosh's 2026 estimates: Quant medium 4+, harder 8+; Verbal medium 5+, harder 9+.</p>
        <div class="opts">
          <label>Verbal → medium at <input type="number" id="vMid" min="1" max="12" value="${st.vMid}" style="width:60px"></label>
          <label>Verbal → harder at <input type="number" id="vHard" min="1" max="12" value="${st.vHard}" style="width:60px"></label>
          <label>Quant → medium at <input type="number" id="qMid" min="1" max="12" value="${st.qMid}" style="width:60px"></label>
          <label>Quant → harder at <input type="number" id="qHard" min="1" max="12" value="${st.qHard}" style="width:60px"></label>
          <button class="btn primary" id="saveRoute">Save</button><button class="btn" id="defRoute">Defaults</button>
        </div>
      </div>
      <div class="panel"><h2>About the question bank</h2>
        <p>${BANK.sections.length} sections from ${Object.keys(BANK.sets).length} recalled shorter-GRE test forms (bank built ${esc(BANK.built)}). Second sections are sorted into easier / medium / harder pools by their measured item difficulty. See the GRE Guide tab for how routing and scoring work.</p>
      </div>`;
    $("#exp").onclick = exportProfile;
    $("#imp2").onchange = e => importProfile(e.target.files[0]);
    $("#resetpool").onclick = () => { if (confirm("Allow all sections to repeat for you?")) { const d = Users.data(user.id); d.used = {}; d.usedAwa = {}; Users.put(user.id, d); showHome("settings"); } };
    $("#delprof").onclick = () => { if (confirm(`Delete profile "${user.name}" with all its records? Export it first if you want a backup.`)) { Users.remove(user.id); user = null; showLogin(); } };
    $("#saveRoute").onclick = () => {
      const v = k => Math.max(0, Math.min(12, parseInt($("#" + k).value, 10) || 0));
      const o = { vMid: v("vMid"), vHard: v("vHard"), qMid: v("qMid"), qHard: v("qHard") };
      if (o.vMid >= o.vHard || o.qMid >= o.qHard) return alert("The medium cutoff must be lower than the harder cutoff.");
      store.set("gre_route", o); alert("Saved.");
    };
    $("#defRoute").onclick = () => { store.del("gre_route"); showHome("settings"); };
  }

  /* ---------------- run (test in progress) ---------------- */
  let run = null, items = null, tick = null, lastT = 0, paused = false, timeHidden = false, modalOpen = null;
  const cur = () => run.secs[run.plan[run.pi]];
  const curKey = () => run.plan[run.pi];
  function planLabel(r) { const k = r.plan[r.pi]; return k ? (k === "AWA" ? "Analytical Writing" : MEAS[k[0]] + " " + k[1]) : "score report"; }
  function save() { if (!run) return; const d = Users.data(user.id); d.run = run; Users.put(user.id, d); }
  function markUsed(sid) { const d = Users.data(user.id); d.used[sid] = Date.now(); d.run = run; Users.put(user.id, d); }

  function startNew() {
    const ud = Users.data(user.id);
    const free = (m, role) => BANK.sections.filter(s => s.measure === m && s.role === role && !ud.used[s.id]);
    const bV = pick(free("V", "base")), bQ = pick(free("Q", "base"));
    if (!bV || !bQ) return alert("No unused base sections left for this profile.");
    const opts = store.get("gre_opts", { pause: true, skipAwa: false, showRoute: false });
    const awaFree = BANK.awa.filter(a => !ud.usedAwa[a.id]);
    const awa = pick(awaFree.length ? awaFree : BANK.awa);
    const first = Math.random() < 0.5 ? "V" : "Q", second = first === "V" ? "Q" : "V";
    const plan = (opts.skipAwa ? [] : ["AWA"]).concat([first + "1", second + "1", first + "2", second + "2"]);
    const mk = (key, sid, tier) => ({ key, sid, tier, answers: [], marked: [], seen: [], times: [], remaining: TIME[key], qi: 0, done: false, started: false });
    run = {
      v: 1, id: "t" + Date.now().toString(36), created: Date.now(), state: "live",
      title: "Test " + (ud.attempts.length + 1), opts, plan, pi: 0, phase: "gdir",
      secs: { V1: mk("V1", bV.id, "base"), Q1: mk("Q1", bQ.id, "base"), V2: null, Q2: null, AWA: opts.skipAwa ? null : { key: "AWA", awa: awa.id, essay: "", remaining: TIME.AWA, done: false, started: false } },
      routing: {},
    };
    ud.run = run; Users.put(user.id, ud);
    enterTest();
  }
  function resumeRun() {
    const d = Users.data(user.id); if (!d.run) return;
    run = d.run; run.state = "live"; save(); enterTest();
  }

  async function enterTest() {
    home.classList.add("hidden"); test.classList.remove("hidden");
    paused = false; timeHidden = false;
    await prepareSection();
    draw();
    clearInterval(tick); lastT = performance.now(); tick = setInterval(onTick, 250);
  }
  async function prepareSection() {
    items = null;
    const k = curKey();
    if (k && k !== "AWA") {
      try { items = await sectionItems(cur().sid); }
      catch (e) { alert("Could not load section data: " + e.message); }
    }
  }

  function onTick() {
    const now = performance.now(), dt = (now - lastT) / 1000; lastT = now;
    if (!run || paused || !["q", "review", "awa"].includes(run.phase)) return;
    const s = cur(); if (!s) return;
    s.remaining -= dt;
    if (run.phase === "q") s.times[s.qi] = (s.times[s.qi] || 0) + dt;
    updateClock();
    if (s.remaining <= 0) { s.remaining = 0; timeUp(); }
    if (Math.floor(now / 5000) !== Math.floor((now - dt * 1000) / 5000)) save();
  }
  function updateClock() {
    const el = $("#clock"); if (!el) return;
    const s = cur(); const rem = s ? s.remaining : 0;
    const forced = rem <= 300;
    el.textContent = (timeHidden && !forced) ? "" : fmtClock(rem);
    const b = $("#hidetime"); if (b) { b.textContent = timeHidden && !forced ? "Show Time" : "Hide Time"; b.disabled = forced; }
  }

  function timeUp() {
    closeModal();
    finishSection("time");
    modal("Section Time Expired", "<p>The time for this section has expired. Your answers have been saved.</p><p>Select <b>Continue</b> to proceed.</p>", [{ label: "Continue", primary: true }]);
  }

  /* toolbar / chrome */
  function chrome(buttons) {
    const k = curKey();
    const total = run.plan.length, n = run.pi + 1;
    let left = k ? `<b>Section ${n} of ${total}</b>` : "<b>Score Reporting</b>";
    if (run.phase === "q" || run.phase === "review") left += ` | Question ${cur().qi + 1} of ${items.length}`;
    if (run.phase === "awa") left += " | Question 1 of 1";
    const timed = ["q", "review", "awa"].includes(run.phase);
    const bar = `<div class="topbar"><div class="brand">GRE<sup>®</sup> General Test<small>Practice Simulator</small></div>${buttons}</div>
      <div class="subbar"><span>${left}</span><span class="timer">${timed ? '<button class="linkbtn" id="hidetime">Hide Time</button><span class="t" id="clock"></span>' : ""}</span></div>`;
    test.querySelector(".chrome").innerHTML = bar;
    if (timed) { $("#hidetime").onclick = () => { timeHidden = !timeHidden; updateClock(); }; updateClock(); }
  }
  const tb = (id, label, icon, extra) => `<button class="tb ${extra || ""}" id="${id}"><span>${label}</span>${icon ? `<span class="ic">${icon}</span>` : ""}</button>`;

  function draw() {
    closeModal(true);
    stage.innerHTML = "";
    const k = curKey(); const s = k ? cur() : null;
    const isQ = k && k[0] === "Q";
    if (!(isQ && (run.phase === "q" || run.phase === "review"))) GRECalc.hide();
    if (run.phase === "gdir") return drawGeneral();
    if (run.phase === "sdir") return drawSectionDir();
    if (run.phase === "report") return drawReport();
    if (run.phase === "awa") return drawAwa();
    if (run.phase === "review") return drawReview();
    // question
    const showPause = run.opts.pause;
    chrome(tb("exit", "Exit Section", "⏏") + tb("quit", "Quit w/Save", "💾") + (showPause ? tb("pause", "Pause", "⏸") : "") +
      (isQ ? tb("calc", "Calc", "▦", GRECalc.isOpen() ? "on" : "") : "") +
      tb("mark", "Mark", s.marked[s.qi] ? "☑" : "☐", s.marked[s.qi] ? "on" : "") + tb("review", "Review", "🔖") + tb("help", "Help", "?") +
      tb("back", "Back", "⬅", "nav gap") + tb("next", "Next", "➡", "nav"));
    const it = items[s.qi];
    s.seen[s.qi] = true;
    // one-click flag right beside "Question N of M"
    const flag = document.createElement("button");
    flag.className = "qflag" + (s.marked[s.qi] ? " on" : ""); flag.id = "qflag";
    flag.title = "Mark this question for review (same as the Mark button)";
    flag.textContent = s.marked[s.qi] ? "⚑ Marked" : "⚐ Mark for review";
    flag.onclick = () => $("#mark").click();
    test.querySelector(".subbar > span").appendChild(flag);
    const ctx = R.render(stage, { q: it.q, stim: it.stim, ans: s.answers[s.qi], onChange: v => { s.answers[s.qi] = v; save(); } });
    GRECalc.setTransfer(isQ && it.q.type === "ne" ? (val => ctx.transferTarget && ctx.transferTarget(val)) : null);
    $("#back").disabled = s.qi === 0;
    $("#back").onclick = () => go(s.qi - 1);
    $("#next").onclick = () => s.qi < items.length - 1 ? go(s.qi + 1) : endOfSectionPrompt();
    $("#mark").onclick = () => { s.marked[s.qi] = !s.marked[s.qi]; save(); draw(); };
    $("#review").onclick = () => { run.phase = "review"; save(); draw(); };
    $("#help").onclick = () => help(it.q);
    $("#exit").onclick = exitPrompt;
    $("#quit").onclick = quitPrompt;
    if ($("#pause")) $("#pause").onclick = pause;
    if ($("#calc")) $("#calc").onclick = () => { GRECalc.isOpen() ? GRECalc.hide() : GRECalc.show(); $("#calc").classList.toggle("on", GRECalc.isOpen()); };
    save();
  }
  function go(i) { cur().qi = Math.max(0, Math.min(items.length - 1, i)); run.phase = "q"; save(); draw(); }

  function drawGeneral() {
    chrome(tb("quit", "Quit w/Save", "💾") + tb("cont", "Continue", "➡", "nav gap"));
    const awa = !!run.secs.AWA;
    stage.innerHTML = `<div class="screen"><div class="inner">
      <h2>GRE General Test: General Directions</h2>
      <p>This test has <b>${run.plan.length} sections</b> and takes about ${awa ? "1 hour 58 minutes" : "1 hour 28 minutes"} of testing time. There is no scheduled break and no unscored section.</p>
      <table class="info"><tr><th>Section</th><th>Questions</th><th>Time</th></tr>
      ${awa ? "<tr><td>Analytical Writing: Analyze an Issue (always first)</td><td>1 task</td><td>30 minutes</td></tr>" : ""}
      <tr><td>Verbal Reasoning, Section 1 / Section 2</td><td>12 / 15</td><td>18 / 23 minutes</td></tr>
      <tr><td>Quantitative Reasoning, Section 1 / Section 2</td><td>12 / 15</td><td>21 / 26 minutes</td></tr></table>
      <p>The Verbal and Quantitative sections may appear in any order. The first section of each measure is of average difficulty; the difficulty of the second section depends on your performance on the first. Within a section all questions count equally and there is no penalty for wrong answers, so answer every question.</p>
      <h3>Testing tools</h3>
      <ul><li><b>Next / Back</b> move between questions in a section. You may skip questions and change answers until section time runs out.</li>
      <li><b>Mark</b> flags a question; <b>Review</b> lists every question with its status (Answered, Not Answered, Incomplete, Not Seen) and marks, and lets you jump to any question.</li>
      <li><b>Calc</b> (Quantitative sections only) opens the on-screen calculator. It follows the order of operations; <b>Transfer Display</b> copies its display into a single-box Numeric Entry answer.</li>
      <li><b>Exit Section</b> ends the section early. You can never return to a section after leaving it.</li>
      <li><b>Hide Time</b> hides the clock; it reappears automatically in the last 5 minutes. When time expires the section ends and the next one begins.</li>
      <li><b>Quit w/Save</b> saves your place and the remaining time so you can resume later from the home page${run.opts.pause ? "; <b>Pause</b> freezes the clock and hides the question (practice feature)" : ""}.</li></ul>
      <p>Keyboard: Alt+N Next, Alt+B Back, Alt+M Mark, Alt+R Review, Alt+H Help, Alt+C Calc.</p>
      <p>Select <b>Continue</b> to begin.</p></div></div>`;
    $("#cont").onclick = () => { run.phase = "sdir"; save(); draw(); };
    $("#quit").onclick = quitPrompt;
  }

  function drawSectionDir() {
    chrome(tb("quit", "Quit w/Save", "💾") + tb("cont", "Continue", "➡", "nav gap"));
    const k = curKey();
    let html;
    if (k === "AWA") {
      html = `<h2>Analytical Writing: Analyze an Issue</h2>
        <p><b>30 minutes</b></p>
        <p>You will be given a brief statement on an issue of general interest and specific instructions on how to respond. You will have 30 minutes to plan and compose a response according to the instructions. A response to any other issue will receive a score of zero.</p>
        <p>Trained GRE readers evaluate responses for the ability to: respond to the specific instructions and address the issue; take a clear position and develop it with relevant reasons and examples; organize ideas logically; and use standard written English precisely.</p>
        <p>The word processor offers Cut, Paste, Undo and Redo. There is no spell checker or grammar checker. Plan your response before writing and leave time to proofread.</p>`;
    } else {
      const m = k[0], n = COUNT[k], min = TIME[k] / 60;
      html = `<h2>${MEAS[m]}</h2><p><b>${n} questions · ${min} minutes</b></p>
        <p>For each question, indicate the best answer, using the directions given.</p>` +
        (m === "Q" ? `<h3>Notes</h3><ul>
          <li>All numbers used are real numbers.</li><li>All figures are assumed to lie in a plane unless otherwise indicated.</li>
          <li>Geometric figures, such as lines, circles, triangles, and quadrilaterals, are not necessarily drawn to scale. That is, you should not assume that quantities such as lengths and angle measures are as they appear in a figure. You should assume, however, that lines shown as straight are actually straight, points on a line are in the order shown, and more generally, all geometric objects are in the relative positions shown. For questions with geometric figures, you should base your answers on geometric reasoning, not on estimating or comparing quantities by sight or by measurement.</li>
          <li>Coordinate systems, such as xy-planes and number lines, are drawn to scale; therefore, you can read, estimate, or compare quantities in such figures by sight or by measurement.</li>
          <li>Graphical data presentations, such as bar graphs, circle graphs, and line graphs, are drawn to scale; therefore, you can read, estimate, or compare data values by sight or by measurement.</li></ul>
          <p>An on-screen calculator is available (Calc).</p>`
          : `<p>Question types: Text Completion, Sentence Equivalence and Reading Comprehension. For questions with more than one blank or more than one correct choice, no credit is given unless the whole answer is correct.</p>`);
    }
    stage.innerHTML = `<div class="screen"><div class="inner">${html}<p>The clock starts when you select <b>Continue</b>.</p></div></div>`;
    $("#cont").onclick = () => {
      const s = cur();
      if (k === "AWA") { if (!s.started) { s.started = true; const d = Users.data(user.id); d.usedAwa[s.awa] = Date.now(); d.run = run; Users.put(user.id, d); } run.phase = "awa"; }
      else { if (!s.started) { s.started = true; markUsed(s.sid); } run.phase = "q"; }
      lastT = performance.now(); save(); draw();
    };
    $("#quit").onclick = quitPrompt;
  }

  /* ---------- AWA ---------- */
  let awaHist = [], awaFuture = [], clip = "";
  function drawAwa() {
    const s = cur(), a = awaById(s.awa);
    chrome(tb("exit", "Exit Section", "⏏") + tb("quit", "Quit w/Save", "💾") + (run.opts.pause ? tb("pause", "Pause", "⏸") : "") + tb("help", "Help", "?") + tb("next", "Next", "➡", "nav gap"));
    stage.innerHTML = `<div class="awa"><div class="pane left"><div class="inner">${a.prompt}<p style="margin-top:18px">${esc(a.instruction)}</p></div></div>
      <div class="pane"><div class="awa-tools"><button id="cut">Cut</button><button id="paste">Paste</button><button id="undo">Undo</button><button id="redo">Redo</button></div>
      <textarea id="essay" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="Response"></textarea></div></div>`;
    const ta = $("#essay"); ta.value = s.essay || ""; awaHist = [ta.value]; awaFuture = [];
    let t = null;
    const snap = () => { if (awaHist[awaHist.length - 1] !== ta.value) { awaHist.push(ta.value); if (awaHist.length > 300) awaHist.shift(); awaFuture = []; } };
    ta.addEventListener("input", () => { s.essay = ta.value; clearTimeout(t); t = setTimeout(() => { snap(); save(); }, 500); });
    ta.addEventListener("contextmenu", e => e.preventDefault());
    const setVal = (v, selStart) => { ta.value = v; s.essay = v; ta.focus(); if (selStart != null) ta.setSelectionRange(selStart, selStart); save(); };
    $("#cut").onclick = () => { snap(); const a0 = ta.selectionStart, b0 = ta.selectionEnd; if (a0 === b0) return ta.focus(); clip = ta.value.slice(a0, b0); setVal(ta.value.slice(0, a0) + ta.value.slice(b0), a0); snap(); };
    $("#paste").onclick = () => { if (!clip) return ta.focus(); snap(); const a0 = ta.selectionStart, b0 = ta.selectionEnd; setVal(ta.value.slice(0, a0) + clip + ta.value.slice(b0), a0 + clip.length); snap(); };
    $("#undo").onclick = () => { snap(); if (awaHist.length > 1) { awaFuture.push(awaHist.pop()); setVal(awaHist[awaHist.length - 1]); } };
    $("#redo").onclick = () => { if (awaFuture.length) { const v = awaFuture.pop(); awaHist.push(v); setVal(v); } };
    ta.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "y")) { e.preventDefault(); (e.key === "z" ? $("#undo") : $("#redo")).click(); } });
    $("#help").onclick = () => help(null);
    $("#exit").onclick = exitPrompt;
    $("#next").onclick = endOfSectionPrompt;
    $("#quit").onclick = quitPrompt;
    if ($("#pause")) $("#pause").onclick = pause;
    ta.focus();
  }

  /* ---------- Review screen ---------- */
  function drawReview() {
    const s = cur();
    chrome(tb("exit", "Exit Section", "⏏") + tb("quit", "Quit w/Save", "💾") + (run.opts.pause ? tb("pause", "Pause", "⏸") : "") + tb("goto", "Go To Question", "↪", "gap") + tb("ret", "Return", "↩", "nav"));
    let sel = s.qi;
    const rows = items.map((it, i) => {
      const st = !s.seen[i] ? "Not Seen" : R.status(it.q, s.answers[i]);
      const cls = st === "Not Answered" ? "na" : st === "Incomplete" ? "inc" : st === "Not Seen" ? "na" : "";
      return `<tr data-i="${i}" class="${i === sel ? "cur" : ""}"><td>${i + 1}</td><td class="${cls}">${st}</td><td class="mk" data-m="${i}" title="Click to mark or unmark">${s.marked[i] ? "✔" : "<span class='mk0'>☐</span>"}</td></tr>`;
    });
    const half = Math.ceil(rows.length / 2);
    const tbl = r => `<table class="rv-table"><tr><th>Question Number</th><th>Status</th><th>Marked</th></tr>${r.join("")}</table>`;
    stage.innerHTML = `<div class="review"><div class="inner"><h2>Review</h2>
      <p class="note">Below is the list of questions in the current section. The question you were on is highlighted. Questions you have seen are labeled Answered, Incomplete, or Not Answered. A question is labeled Incomplete if it requires you to select a certain number of answer choices and you have selected more or fewer than that number. Questions you have marked are indicated with a ✔. To return to the question you were on, select <b>Return</b>. To go to a different question, select it and then select <b>Go To Question</b> (or double-click it).</p>
      <div style="display:flex;gap:18px;flex-wrap:wrap"><div style="flex:1;min-width:260px">${tbl(rows.slice(0, half))}</div><div style="flex:1;min-width:260px">${tbl(rows.slice(half))}</div></div></div></div>`;
    stage.querySelectorAll("tr[data-i]").forEach(tr => {
      tr.onclick = () => { sel = +tr.dataset.i; stage.querySelectorAll("tr[data-i]").forEach(x => x.classList.toggle("cur", +x.dataset.i === sel)); };
      tr.ondblclick = () => go(+tr.dataset.i);
    });
    stage.querySelectorAll("td[data-m]").forEach(td => td.addEventListener("click", e => {
      e.stopPropagation(); const i = +td.dataset.m; s.marked[i] = !s.marked[i]; s.qi = s.qi; save();
      td.innerHTML = s.marked[i] ? "✔" : "<span class='mk0'>☐</span>";
    }));
    $("#goto").onclick = () => go(sel);
    $("#ret").onclick = () => { run.phase = "q"; save(); draw(); };
    $("#exit").onclick = exitPrompt;
    $("#quit").onclick = quitPrompt;
    if ($("#pause")) $("#pause").onclick = pause;
  }

  /* ---------- prompts ---------- */
  function unansweredCount() {
    const s = cur(); if (!items) return 0;
    return items.filter((it, i) => R.status(it.q, s.answers[i]) !== "Answered").length;
  }
  function endOfSectionPrompt() {
    const isAwa = curKey() === "AWA";
    const n = isAwa ? 0 : unansweredCount();
    modal("End of Section", `<p>You have reached the end of this section.${n ? ` <b>${n}</b> question(s) are not answered or incomplete.` : ""}</p><p>You have time remaining to review your work. Once you leave this section you will <b>not</b> be able to return to it.</p>`,
      [{ label: "Return" }].concat(isAwa ? [] : [{ label: "Review", fn: () => { run.phase = "review"; save(); draw(); } }])
        .concat([{ label: "Continue", primary: true, fn: () => { finishSection("next"); } }]));
  }
  function exitPrompt() {
    const n = curKey() === "AWA" ? 0 : unansweredCount();
    modal("Exit Section", `<p>Are you sure you want to exit this section?${n ? ` <b>${n}</b> question(s) are not answered or incomplete.` : ""}</p><p>If you exit, you will <b>NOT</b> be able to return to this section.</p>`,
      [{ label: "Return" }, { label: "Exit Section", primary: true, fn: () => finishSection("exit") }]);
  }
  function quitPrompt() {
    modal("Quit and Save", "<p>Your answers, your place in the test and the remaining section time will be saved. You can resume this test later from the home page.</p><p>(On the real test, quitting ends the test without scores.)</p>",
      [{ label: "Return" }, { label: "Quit w/Save", primary: true, fn: () => { run.state = "saved"; save(); clearInterval(tick); run = null; GRECalc.hide(); showHome("dash"); } }]);
  }
  function pause() {
    paused = true; save();
    const back = document.createElement("div"); back.className = "modal-back"; back.style.background = "#1b1b22";
    back.innerHTML = `<div class="modal"><div class="mh">Test Paused</div><div class="mb"><p>The section clock is stopped and the question is hidden.</p><p>Time remaining in this section: <b>${fmtClock(cur().remaining)}</b></p></div><div class="mf"><button class="btn primary">Resume</button></div></div>`;
    document.body.appendChild(back);
    back.querySelector("button").onclick = () => { back.remove(); paused = false; lastT = performance.now(); };
  }

  async function finishSection(how) {
    closeModal(true);
    const k = curKey(), s = cur();
    s.done = true; s.endedBy = how; s.remaining = Math.max(0, s.remaining);
    if (k !== "AWA" && k[1] === "1") route(k[0]);
    GRECalc.hide();
    run.pi++;
    run.phase = run.pi < run.plan.length ? "sdir" : "report";
    save();
    if (run.phase === "sdir") await prepareSection();
    draw();
    if (k !== "AWA" && k[1] === "1" && run.opts.showRoute) {
      const r = run.routing[k[0]];
      modal("Routing (practice info)", `<p>${MEAS[k[0]]} Section 1: <b>${r.s1correct} / 12</b> correct.</p><p>Your second ${MEAS[k[0]]} section will come from the <b>${SC.TIER_NAME[r.given]}</b> pool${r.fallback ? ` (the ${SC.TIER_NAME[r.wanted]} pool is used up for your profile, so the nearest pool was used)` : ""}.</p>`, [{ label: "Continue", primary: true }]);
    }
  }
  function route(m) {
    const s1 = run.secs[m + "1"];
    const s1correct = items.reduce((n, it, i) => n + (R.isCorrect(it.q, s1.answers[i]) ? 1 : 0), 0);
    const wanted = SC.route(m, s1correct);
    const ud = Users.data(user.id);
    const order = { hard: ["hard", "mid", "easy"], mid: ["mid", "hard", "easy"], easy: ["easy", "mid", "hard"] }[wanted];
    let chosen = null, given = wanted, reused = false;
    for (const t of order) {
      const c = BANK.sections.filter(x => x.measure === m && x.role === t && !ud.used[x.id]);
      if (c.length) { chosen = pick(c); given = t; break; }
    }
    if (!chosen) { chosen = pick(BANK.sections.filter(x => x.measure === m && x.role === wanted)); given = wanted; reused = true; }
    run.secs[m + "2"] = { key: m + "2", sid: chosen.id, tier: given, answers: [], marked: [], seen: [], times: [], remaining: TIME[m + "2"], qi: 0, done: false, started: false };
    run.routing[m] = { s1correct, wanted, given, fallback: given !== wanted, reused };
  }

  function drawReport() {
    chrome("");
    stage.innerHTML = `<div class="screen"><div class="inner">
      <h2>Report or Cancel Your Scores</h2>
      <p>You have completed the test. You may now <b>report</b> your scores or <b>cancel</b> them.</p>
      <ul><li>If you report, your unofficial Verbal Reasoning and Quantitative Reasoning scores are shown now. The Analytical Writing score is not shown on test day (here you can self-rate your essay against the ETS scoring guide).</li>
      <li>If you cancel, no scores are shown and the record is kept as canceled. On the real test, once you view your scores you cannot cancel them, and you cannot cancel one measure alone.</li></ul>
      <div class="continue-row"><button class="btn primary" id="rep">Report Scores</button><button class="btn" id="can">Cancel Scores</button></div></div></div>`;
    $("#rep").onclick = () => finalize(false);
    $("#can").onclick = () => { if (confirm("Cancel scores for this test?")) finalize(true); };
  }

  async function finalize(canceled) {
    const result = {};
    for (const m of ["V", "Q"]) {
      let raw = 0, any = false; const per = {};
      for (const n of ["1", "2"]) {
        const s = run.secs[m + n]; if (!s) continue;
        const its = await sectionItems(s.sid);
        let c = 0;
        its.forEach((it, i) => { if (R.hasAnswer(it.q, s.answers[i])) any = true; if (R.isCorrect(it.q, s.answers[i])) c++; });
        per[n] = c; raw += c;
      }
      const tier = run.secs[m + "2"] ? run.secs[m + "2"].tier : "mid";
      const scaled = SC.scaled(m, tier, raw, any);
      result[m] = { raw, s1: per["1"] || 0, s2: per["2"] || 0, tier, scaled, pct: SC.percentile(m, scaled) };
    }
    const att = Object.assign({}, run, { finished: Date.now(), canceled, result, awaSelf: null, state: "done" });
    const d = Users.data(user.id);
    d.attempts.push(att); d.run = null; Users.put(user.id, d);
    clearInterval(tick); run = null; GRECalc.hide();
    showResults(att.id);
  }

  /* ---------- modal & help ---------- */
  function modal(title, html, buttons) {
    closeModal(true);
    const back = document.createElement("div"); back.className = "modal-back";
    back.innerHTML = `<div class="modal"><div class="mh">${esc(title)}</div><div class="mb">${html}</div><div class="mf"></div></div>`;
    const f = back.querySelector(".mf");
    (buttons || [{ label: "OK", primary: true }]).forEach(b => {
      const el = document.createElement("button"); el.className = "btn" + (b.primary ? " primary" : ""); el.textContent = b.label;
      el.onclick = () => { closeModal(true); b.fn && b.fn(); };
      f.appendChild(el);
    });
    document.body.appendChild(back); modalOpen = back;
    const p = f.querySelector(".primary") || f.lastChild; p && p.focus();
  }
  function closeModal() { if (modalOpen) { modalOpen.remove(); modalOpen = null; } }

  function help(q) {
    const k = curKey(), isQ = k && k[0] === "Q";
    const tabs = [["qd", "Question Directions"], ["sd", "Section Directions"], ["gd", "General Directions"], ["tt", "Testing Tools"]].concat(isQ ? [["calc", "Calculator"]] : []);
    const D = window.GRE_HELP || {};
    const qd = q ? (D.types && D.types[q.type]) || "" : (D.awa || "");
    const content = {
      qd: `<h3>${q ? R.TYPE_LABEL[q.type] : "Analyze an Issue"}</h3>${qd}`,
      sd: k === "AWA" ? D.awa : isQ ? D.quantSection : D.verbalSection,
      gd: D.general, tt: D.tools, calc: D.calc,
    };
    const back = document.createElement("div"); back.className = "modal-back";
    back.innerHTML = `<div class="modal" style="width:min(820px,95vw)"><div class="mh">Help</div>
      <div style="display:flex;gap:4px;padding:8px 10px;border-bottom:1px solid #ddd;flex-wrap:wrap">${tabs.map(([id, l], i) => `<button class="btn${i === 0 ? " primary" : ""}" data-h="${id}">${l}</button>`).join("")}</div>
      <div class="mb" id="hbody" style="max-height:60vh;overflow:auto"></div><div class="mf"><button class="btn primary" id="hret">Return</button></div></div>`;
    document.body.appendChild(back); modalOpen = back;
    const show = id => { back.querySelector("#hbody").innerHTML = content[id] || ""; back.querySelectorAll("[data-h]").forEach(b => b.classList.toggle("primary", b.dataset.h === id)); };
    back.querySelectorAll("[data-h]").forEach(b => b.onclick = () => show(b.dataset.h));
    back.querySelector("#hret").onclick = () => closeModal();
    show("qd");
  }

  /* keyboard shortcuts (Alt+key) */
  addEventListener("keydown", e => {
    if (!run || test.classList.contains("hidden") || !e.altKey) return;
    const map = { n: "#next", b: "#back", m: "#mark", r: "#review", h: "#help", c: "#calc", e: "#exit" };
    const sel = map[e.key.toLowerCase()];
    if (sel && $(sel) && !$(sel).disabled && !modalOpen) { e.preventDefault(); $(sel).click(); }
  });
  addEventListener("beforeunload", () => { if (run) { run.state = "saved"; save(); } });

  /* ---------------- results & review ---------------- */
  async function showResults(attId) {
    const ud = Users.data(user.id);
    const a = ud.attempts.find(x => x.id === attId);
    if (!a) return showHome("history");
    GRECalc.hide(); test.classList.add("hidden"); home.classList.remove("hidden");
    history.replaceState(null, "", "#history");
    const secs = {};
    for (const k of ["V1", "Q1", "V2", "Q2"]) if (a.secs[k]) secs[k] = await sectionItems(a.secs[k].sid);
    const r = a.result;
    const hidden = a.canceled && !a.reinstated;
    const card = (m) => {
      const x = r[m]; const rng = SC.RANGE[m][x.tier] || [130, 170];
      return `<div class="score"><div class="lbl">${MEAS[m]} (estimate)</div><div class="val">${hidden ? "—" : (x.scaled || "NS")}</div>
        <div class="sub">${hidden ? "scores canceled" : `${x.scaled ? `about ${x.pct}th percentile · ±2 band ${Math.max(130, x.scaled - 2)}-${Math.min(170, x.scaled + 2)}` : "No questions answered"}`}<br>Raw ${x.raw}/27 (S1 ${x.s1}/12, S2 ${x.s2}/15)<br>Second section: ${SC.TIER_NAME[x.tier]} (range ${rng[0]}-${rng[1]})</div></div>`;
    };
    const awaCard = a.secs.AWA ? `<div class="score"><div class="lbl">Analytical Writing (self-rated)</div><div class="val">${a.awaSelf != null ? a.awaSelf.toFixed(1) : "—"}</div><div class="sub">${a.awaSelf != null ? `about ${SC.awaPct(a.awaSelf)}th percentile` : "Rate your essay below"}</div></div>` : "";
    const routeLines = ["V", "Q"].map(m => { const x = a.routing[m]; if (!x) return ""; return `<li>${MEAS[m]}: Section 1 <b>${x.s1correct}/12</b> → routed to the <b>${SC.TIER_NAME[x.wanted]}</b> second section${x.fallback ? ` (pool used up; given ${SC.TIER_NAME[x.given]})` : ""}${x.reused ? " (repeat: no unused section left)" : ""}.</li>`; }).join("");
    const types = {};
    const qrows = [];
    for (const k of ["V1", "Q1", "V2", "Q2"]) {
      const s = a.secs[k]; if (!s) continue;
      secs[k].forEach((it, i) => {
        const ok = R.isCorrect(it.q, s.answers[i]), has = R.hasAnswer(it.q, s.answers[i]);
        const t = it.q.type, lab = R.TYPE_LABEL[t] + (it.stim && k[0] === "Q" ? " (data set)" : "");
        types[k[0] + ":" + R.TYPE_LABEL[t]] = types[k[0] + ":" + R.TYPE_LABEL[t]] || { m: k[0], label: R.TYPE_LABEL[t], n: 0, c: 0, time: 0 };
        const ty = types[k[0] + ":" + R.TYPE_LABEL[t]]; ty.n++; ty.c += ok ? 1 : 0; ty.time += s.times[i] || 0;
        qrows.push(`<tr class="click" data-k="${k}" data-i="${i}"><td>${k[0] === "V" ? "Verbal" : "Quant"} ${k[1]}</td><td>${i + 1}</td><td>${esc(lab)}</td>
          <td class="diff">${"●".repeat(it.q.difficulty || 0)}${"○".repeat(5 - (it.q.difficulty || 0))}</td>
          <td>${esc(R.answerText(it.q, s.answers[i]))}</td><td>${esc(R.keyText(it.q))}</td>
          <td class="${ok ? "ok" : has ? "bad" : "skip"}">${ok ? "Correct" : has ? "Wrong" : "Omitted"}</td><td>${fmtMS(s.times[i])}</td><td>${s.marked[i] ? "✔" : ""}</td></tr>`);
      });
    }
    const typeRows = Object.values(types).map(t => `<tr><td>${t.m === "V" ? "Verbal" : "Quant"}</td><td>${esc(t.label)}</td><td>${t.c}/${t.n}</td><td>${Math.round(100 * t.c / t.n)}%</td><td>${fmtMS(t.time / t.n)}</td></tr>`).join("");
    const secRows = ["V1", "Q1", "V2", "Q2"].filter(k => a.secs[k]).map(k => {
      const s = a.secs[k]; const used = TIME[k] - s.remaining; const c = secs[k].filter((it, i) => R.isCorrect(it.q, s.answers[i])).length;
      return `<tr><td>${MEAS[k[0]]} ${k[1]}</td><td>${SC.TIER_NAME[s.tier]}</td><td>${c}/${secs[k].length}</td><td>${fmtMS(used)} of ${fmtMS(TIME[k])}</td><td>${fmtMS(TIME[k] / secs[k].length)} target · ${fmtMS(used / secs[k].length)} actual</td><td>${s.endedBy || ""}</td></tr>`;
    }).join("");
    const awa = a.secs.AWA ? awaById(a.secs.AWA.awa) : null;
    const essay = a.secs.AWA ? a.secs.AWA.essay || "" : "";
    const words = (essay.match(/\b[\w'’-]+\b/g) || []).length;
    home.innerHTML = `<div class="hero"><div class="w"><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h1 style="margin-right:auto">${esc(a.title)}: Score Report</h1><button class="btn" id="back">Back to history</button><button class="btn" id="delatt" style="color:#b3261e">Delete this record</button></div>
      <p>${esc(user.name)} · finished ${fmtDate(a.finished)}${a.canceled ? " · scores canceled" : ""}</p></div></div>
      <div class="wrap">
      ${hidden ? `<div class="panel"><h2>Scores canceled</h2><p>You canceled this test's scores. For practice you can still reinstate them to see your results.</p><button class="btn primary" id="reinst">Reinstate scores</button></div>` : ""}
      <div class="score-row">${card("V")}${card("Q")}${awaCard}</div>
      <div class="panel"><h2>Routing</h2><ul>${routeLines}</ul>
        <p class="small">Scaled scores are estimates: ETS converts raw scores by equating and publishes no conversion table. This simulator maps raw score within the score range of the second-section tier you received (ranges from Magoosh's 2026 estimates); percentiles are from the ETS 2022-2025 table.</p></div>
      <div class="panel"><h2>Sections</h2><table class="info"><tr><th>Section</th><th>Difficulty</th><th>Correct</th><th>Time used</th><th>Pace per question</th><th>Ended by</th></tr>${secRows}</table></div>
      <div class="panel"><h2>By question type</h2><table class="info"><tr><th>Measure</th><th>Type</th><th>Correct</th><th>Accuracy</th><th>Avg time</th></tr>${typeRows}</table></div>
      <div class="panel"><h2>Questions</h2><p class="small">Click any row to review the question with the correct answer and explanation.</p>
        <div style="overflow:auto;max-height:560px"><table class="qlist"><tr><th>Section</th><th>#</th><th>Type</th><th>Difficulty</th><th>Your answer</th><th>Correct</th><th>Result</th><th>Time</th><th>Marked</th></tr>${qrows.join("")}</table></div></div>
      ${awa ? `<div class="panel"><h2>Analytical Writing</h2><div class="stim" style="margin-bottom:8px">${awa.prompt}</div><p class="small">${esc(awa.instruction)}</p>
        <p><b>Your response</b> (${words} words, ${fmtMS(TIME.AWA - a.secs.AWA.remaining)} used)</p><div class="essay-view">${esc(essay) || "<i>No response written.</i>"}</div>
        <h3>Self-rate with the ETS Issue scoring guide</h3><div class="rubric">${[
          [6, "Outstanding: insightful position, compelling reasons/examples, well organized, fluent and precise language"],
          [5, "Strong: thoughtful position, logically sound reasons/examples, well focused, clear language, minor errors"],
          [4, "Adequate: clear position, relevant reasons/examples, adequately organized, reasonable control of English"],
          [3, "Limited: vague or limited position, weak development or organization, some language errors"],
          [2, "Seriously flawed: unclear position, few relevant reasons, serious language errors"],
          [1, "Fundamentally deficient: little evidence of understanding, severe language problems"],
          [0, "Off topic, copies the prompt, foreign language, or indecipherable"]].map(([v, t]) =>
          `<label><input type="radio" name="awa" value="${v}" ${a.awaSelf === v ? "checked" : ""}> <b>${v}</b> ${t}</label>` + (v > 0 ? `<label><input type="radio" name="awa" value="${v - 0.5}" ${a.awaSelf === v - 0.5 ? "checked" : ""}> <b>${v - 0.5}</b> (between ${v - 1} and ${v})</label>` : "")).join("")}</div></div>` : ""}
      </div>`;
    $("#back").onclick = () => showHome("history");
    $("#delatt").onclick = () => deleteAttempt(a.id, () => showHome("history"));
    if ($("#reinst")) $("#reinst").onclick = () => { const d = Users.data(user.id); d.attempts.find(x => x.id === a.id).reinstated = true; Users.put(user.id, d); showResults(a.id); };
    home.querySelectorAll('input[name="awa"]').forEach(inp => inp.onchange = () => { const d = Users.data(user.id); d.attempts.find(x => x.id === a.id).awaSelf = parseFloat(inp.value); Users.put(user.id, d); showResults(a.id); });
    home.querySelectorAll("tr[data-k]").forEach(tr => tr.onclick = () => reviewQ(a, secs, tr.dataset.k, +tr.dataset.i));
    window.scrollTo(0, 0);
  }

  function reviewQ(a, secs, k, i) {
    home.classList.add("hidden"); test.classList.remove("hidden");
    const order = ["V1", "Q1", "V2", "Q2"].filter(x => a.secs[x]);
    const s = a.secs[k], it = secs[k][i];
    test.querySelector(".chrome").innerHTML = `<div class="topbar"><div class="brand">Review: ${esc(a.title)}<small>answers and explanations</small></div>
      ${tb("rb", "Back to Report", "↩")}${tb("calc", "Calc", "▦")}${tb("pv", "Previous", "⬅", "nav gap")}${tb("nx", "Next", "➡", "nav")}</div>
      <div class="subbar"><span><b>${MEAS[k[0]]} Section ${k[1]}</b> (${SC.TIER_NAME[s.tier]}) | Question ${i + 1} of ${secs[k].length}</span><span class="timer">Time spent: ${fmtMS(s.times[i])}</span></div>`;
    R.render(stage, { q: it.q, stim: it.stim, ans: s.answers[i], review: true });
    const ok = R.isCorrect(it.q, s.answers[i]), has = R.hasAnswer(it.q, s.answers[i]);
    const ex = document.createElement("div"); ex.className = "expl";
    ex.innerHTML = `<div><span class="${ok ? "ok" : has ? "bad" : "skip"}">${ok ? "Correct" : has ? "Incorrect" : "Omitted"}</span> · Your answer: <b>${esc(R.answerText(it.q, s.answers[i]))}</b> · Correct answer: <span class="k">${esc(R.keyText(it.q))}</span> · Difficulty ${it.q.difficulty}/5 · ${R.TYPE_LABEL[it.q.type]}</div>
      <p style="margin:8px 0 0">${it.q.explanation || ""}</p>${it.q.keyNote ? `<p class="small" style="margin-top:6px"><b>Answer-key note:</b> ${esc(it.q.keyNote)}</p>` : ""}`;
    const inner = stage.querySelectorAll(".inner"); inner[inner.length - 1].appendChild(ex);
    const flat = []; order.forEach(x => secs[x].forEach((_, j) => flat.push([x, j])));
    const pos = flat.findIndex(([x, j]) => x === k && j === i);
    $("#pv").disabled = pos <= 0; $("#nx").disabled = pos >= flat.length - 1;
    $("#pv").onclick = () => reviewQ(a, secs, ...flat[pos - 1]);
    $("#nx").onclick = () => reviewQ(a, secs, ...flat[pos + 1]);
    $("#rb").onclick = () => { GRECalc.hide(); showResults(a.id); };
    $("#calc").onclick = () => GRECalc.isOpen() ? GRECalc.hide() : GRECalc.show();
    GRECalc.setTransfer(null);
  }

  window.GREApp = { boot, debug: { run: () => run, items: () => items, draw: () => draw(), finish: h => finishSection(h) } };
  document.addEventListener("DOMContentLoaded", boot);
})();
