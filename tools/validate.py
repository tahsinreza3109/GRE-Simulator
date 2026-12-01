"""Validate a transcribed GRE set JSON. Usage: python -I validate.py <sNN.json>"""
import json, os, re, sys

FIG_ROOT = r"D:\Fall 2027\IELTS & GRE\GRE\GRE Simulator"
errs, warns = [], []
p = sys.argv[1]
try:
    d = json.load(open(p, encoding="utf-8"))
except Exception as e:
    print("JSON PARSE ERROR:", e); sys.exit(1)

L = "ABCDEFGHIJ"
VERBAL = {"tc1", "tc2", "tc3", "se", "rc1", "rcm", "rcs"}
QUANT = {"qc", "mc1", "mcm", "ne", "nef"}
need = {"V1": 12, "Q1": 12, "V2": 15, "Q2": 15}

if not isinstance(d.get("set"), int): errs.append("set must be int")
a = d.get("awa")
if a is not None and not (a.get("prompt") and a.get("instruction")): errs.append("awa needs prompt+instruction or null")
so = d.get("sectionOrder")
if sorted(so or []) != sorted(need): errs.append("sectionOrder must contain V1,Q1,V2,Q2")
stim = d.get("stimuli") or {}
for sid, s in stim.items():
    if not re.match(r"^[VQ][12]-g\d+$", sid): errs.append(f"stimulus id {sid} bad")
    if not (s.get("html") or s.get("figure") or s.get("sentences")): errs.append(f"{sid} empty")
    if s.get("figure") and not os.path.exists(os.path.join(FIG_ROOT, s["figure"])): errs.append(f"{sid} figure missing {s['figure']}")
used = set()
secs = d.get("sections") or {}
for k, cnt in need.items():
    qs = secs.get(k)
    if not isinstance(qs, list): errs.append(f"missing section {k}"); continue
    if len(qs) != cnt: errs.append(f"{k} has {len(qs)} questions, need {cnt}")
    for i, q in enumerate(qs):
        tag = f"{k}#{i+1}"
        t = q.get("type")
        if q.get("n") != i + 1: errs.append(f"{tag} n={q.get('n')}")
        if k[0] == "V" and t not in VERBAL: errs.append(f"{tag} type {t} not verbal")
        if k[0] == "Q" and t not in QUANT: errs.append(f"{tag} type {t} not quant")
        if q.get("stim"):
            if q["stim"] not in stim: errs.append(f"{tag} stim {q['stim']} undefined")
            used.add(q["stim"])
        if q.get("figure") and not os.path.exists(os.path.join(FIG_ROOT, q["figure"])): errs.append(f"{tag} figure missing {q['figure']}")
        if not isinstance(q.get("difficulty"), int) or not 1 <= q["difficulty"] <= 5: errs.append(f"{tag} difficulty")
        if not q.get("explanation"): errs.append(f"{tag} explanation empty")
        if q.get("stem") is None: errs.append(f"{tag} stem null (use \"\")")
        ans, ch, bl = q.get("answer"), q.get("choices"), q.get("blanks")
        try:
            if t in ("tc1", "rc1", "mc1"):
                assert isinstance(ch, list) and len(ch) >= 2, "choices"
                if t == "tc1": assert len(ch) == 5, "tc1 needs 5 choices"
                assert isinstance(ans, str) and ans in L[:len(ch)], "answer letter"
            elif t == "qc":
                assert q.get("qa") is not None and q.get("qb") is not None, "qa/qb"
                assert ans in ("A", "B", "C", "D"), "qc answer"
            elif t in ("se", "rcm", "mcm"):
                assert isinstance(ch, list), "choices"
                if t == "se": assert len(ch) == 6 and len(ans) == 2, "se needs 6 choices, 2 answers"
                if t == "rcm": assert len(ch) == 3, "rcm needs 3 choices"
                assert isinstance(ans, list) and ans and all(x in L[:len(ch)] for x in ans), "answer letters"
                assert len(set(ans)) == len(ans), "dup answers"
            elif t in ("tc2", "tc3"):
                nb = int(t[2])
                assert isinstance(bl, list) and len(bl) == nb and all(len(c) == 3 for c in bl), "blanks"
                assert isinstance(ans, list) and len(ans) == nb and all(x in "ABC" for x in ans), "answer per blank"
            elif t == "ne":
                assert isinstance(ans, str) and re.match(r"^-?\d*\.?\d+$", ans), "ne answer numeric string"
            elif t == "nef":
                assert isinstance(ans, str) and re.match(r"^-?\d+/\d+$", ans), "nef answer a/b"
            elif t == "rcs":
                s = stim.get(q.get("stim") or "", {})
                sen = s.get("sentences")
                assert isinstance(sen, list) and sen, "rcs stimulus needs sentences"
                assert isinstance(ans, int) and 0 <= ans < len(sen), "rcs answer index"
            if t in ("rc1", "rcm", "rcs") and not q.get("stim"): errs.append(f"{tag} RC without stim")
        except AssertionError as e:
            errs.append(f"{tag} ({t}): {e}")
        if q.get("keyNote"): warns.append(f"{tag} keyNote: {q['keyNote'][:120]}")
for sid in stim:
    if sid not in used: warns.append(f"stimulus {sid} unused")
for e in errs: print("ERROR", e)
for w in warns: print("note ", w)
print("OK" if not errs else f"{len(errs)} errors")
sys.exit(1 if errs else 0)
