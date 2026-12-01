/* Scoring and routing.
   OFFICIAL (ETS): raw score = number correct across both sections of a measure; equating converts it
   to 130-170 (1-pt steps) and accounts for which second section was given; all questions in a section
   count equally; Section 1 is average difficulty and Section 2 depends on Section 1 performance.
   ESTIMATED (ETS publishes no tier count, cutoffs or conversion table): three second-section tiers,
   routing cutoffs and score ranges follow Magoosh's June 2026 estimates:
     Quant: easy < 4/12, medium 4-7, hard 8+   -> ranges easy 130-151, medium 136-158, hard 146-170
     Verbal: easy < 5/12, medium 5-8, hard 9+  -> ranges easy 130-155, medium 141-164, hard 149-170 */
(function () {
  const DEFAULTS = { qMid: 4, qHard: 8, vMid: 5, vHard: 9 };
  const RANGE = {
    Q: { easy: [130, 151], mid: [136, 158], hard: [146, 170] },
    V: { easy: [130, 155], mid: [141, 164], hard: [149, 170] },
  };
  const TIER_NAME = { easy: "Easier", mid: "Medium", hard: "Harder", base: "Base (average)" };

  // ETS percentile table (all test takers July 2022 - June 2025), % scoring lower
  const PCT_V = { 170: 99, 169: 99, 168: 98, 167: 97, 166: 96, 165: 95, 164: 93, 163: 90, 162: 88, 161: 85, 160: 82, 159: 79, 158: 76, 157: 72, 156: 68, 155: 64, 154: 59, 153: 54, 152: 48, 151: 43, 150: 39, 149: 34, 148: 30, 147: 27, 146: 24, 145: 21, 144: 18, 143: 16, 142: 14, 141: 11, 140: 10, 139: 8, 138: 6, 137: 5, 136: 4, 135: 3, 134: 2, 133: 2, 132: 1, 131: 1, 130: 0 };
  const PCT_Q = { 170: 89, 169: 85, 168: 80, 167: 75, 166: 72, 165: 67, 164: 63, 163: 60, 162: 57, 161: 53, 160: 50, 159: 47, 158: 45, 157: 42, 156: 39, 155: 37, 154: 34, 153: 31, 152: 29, 151: 26, 150: 23, 149: 21, 148: 19, 147: 16, 146: 14, 145: 12, 144: 10, 143: 9, 142: 7, 141: 6, 140: 5, 139: 4, 138: 3, 137: 2, 136: 2, 135: 1, 134: 1, 133: 1, 132: 0, 131: 0, 130: 0 };
  const PCT_AWA = { "6": 99, "5.5": 98, "5": 93, "4.5": 85, "4": 63, "3.5": 40, "3": 16, "2.5": 7, "2": 3, "1.5": 1, "1": 1, "0.5": 0, "0": 0 };

  function settings() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem("gre_route") || "{}") || {}; } catch (e) { s = {}; }
    return Object.assign({}, DEFAULTS, s);
  }
  function cut(measure) {
    const st = settings();
    return measure === "V" ? { mid: st.vMid, hard: st.vHard } : { mid: st.qMid, hard: st.qHard };
  }
  function route(measure, s1correct) {
    const c = cut(measure);
    return s1correct >= c.hard ? "hard" : s1correct >= c.mid ? "mid" : "easy";
  }
  // raw = S1 correct + S2 correct (0..27); tier = difficulty tier of the S2 actually taken
  function scaled(measure, tier, raw, answeredAny) {
    if (!answeredAny) return null; // ETS reports NS when no question of a measure is answered
    const c = cut(measure);
    const [lo, hi] = RANGE[measure][tier] || RANGE[measure].mid;
    let rMin, rMax;
    if (tier === "hard") { rMin = c.hard; rMax = 27; }
    else if (tier === "mid") { rMin = c.mid; rMax = c.hard - 1 + 15; }
    else { rMin = 0; rMax = c.mid - 1 + 15; }
    if (rMax <= rMin) rMax = rMin + 1;
    const r = Math.max(rMin, Math.min(rMax, raw));
    const s = lo + (r - rMin) / (rMax - rMin) * (hi - lo);
    return Math.max(130, Math.min(170, Math.round(s)));
  }
  function percentile(measure, s) {
    if (s == null) return null;
    return (measure === "V" ? PCT_V : PCT_Q)[s];
  }
  function awaPct(x) { return PCT_AWA[String(x)]; }

  window.GREScore = { DEFAULTS, RANGE, TIER_NAME, settings, cut, route, scaled, percentile, awaPct, PCT_V, PCT_Q };
})();
