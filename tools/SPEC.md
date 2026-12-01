# Transcription spec: GRE Question Set -> clean JSON

You are converting ONE recalled shorter-GRE test (a PDF of screenshots of the real test
interface) into clean, structured JSON for a GRE simulator website. Accuracy is the top priority:
the page IMAGE is the source of truth. The OCR text (`ocr.txt`) is only a rough hint; it is often
garbled (math especially) or missing.

## Inputs (for set NN)
- Page images: `WORK/pages/sNN/p01.jpg` ... (one screenshot per page, ~1586x1190)
- OCR hint: `WORK/pages/sNN/ocr.txt`
- The LAST page is the answer key (table: Section | Question | Answer for each of the 4 scored
  sections). Read it from the image first.
- Crop tool: `python -I WORK/crop.py <page.jpg> <x0> <y0> <x1> <y1> <out.png>` (fractions 0..1 of
  width/height). After cropping, Read the PNG to verify the crop is complete and tight
  (whole figure, all labels, no toolbar, no answer choices). Re-crop if needed.
- Validator: `python -I WORK/validate.py WORK/json/sNN.json` (run at the end, fix every error).

WORK = C:\Users\TAHSIN~1\AppData\Local\Temp\claude\c112ce48f587f1f8\41c8c469-49e7-433d-bb22-706760870689\scratchpad\work

## Test layout
Usually: Section 1 = Analytical Writing (1 Issue prompt; may be missing in 55-page sets),
then 4 scored sections: a 12-question Verbal and a 12-question Quant (first sections of each
measure), then a 15-question Verbal and a 15-question Quant (second sections). The order of
Verbal/Quant can vary; detect each section's measure from its content and the header
"Section k of 5 | Question i of n". Map them to keys:
- `V1` = the 12-question Verbal section, `Q1` = the 12-question Quant section,
- `V2` = the 15-question Verbal section, `Q2` = the 15-question Quant section.
Some pages may lack headers or be out of order; use content and the answer key to place them.
Ignore "section directions" pages that contain no question.

## Output: `WORK/json/sNN.json`
```json
{
  "set": 1,
  "awa": { "prompt": "The well-being of a society ...", "instruction": "Write a response in which you discuss the extent to which you agree or disagree ..." },
  "sectionOrder": ["V1","Q1","V2","Q2"],
  "stimuli": {
    "V1-g1": { "html": "<p>passage ...</p>", "sentences": null, "figure": null }
  },
  "sections": {
    "V1": [ {question}, ... 12 ],
    "Q1": [ ... 12 ],
    "V2": [ ... 15 ],
    "Q2": [ ... 15 ]
  },
  "issues": [ "free-text notes about anything uncertain: unreadable text, key disagreements, missing pages" ]
}
```
`awa` is `null` if the set has no AWA page. `sectionOrder` lists the 4 keys in the order they appear in the PDF.

### Question object
```json
{
  "n": 1,
  "type": "tc1",
  "stim": null,
  "dir": null,
  "stem": "One thing both authors have in common is a striking amount of ______: they claim ...",
  "qa": null, "qb": null,
  "choices": ["hubris","propriety","bias","prescience","indolence"],
  "blanks": null,
  "figure": null,
  "answer": "A",
  "difficulty": 3,
  "explanation": "The colon signals that the second clause explains the blank: claiming to know how to reshape vast institutions shows excessive pride, so hubris.",
  "keyNote": null
}
```
Fields:
- `n`: question number within its section (1-based, as on screen).
- `type`, one of:
  - Verbal: `tc1` (one blank, 5 choices), `tc2` / `tc3` (2 or 3 blanks, 3 choices per blank),
    `se` (Sentence Equivalence, 6 choices, pick exactly 2), `rc1` (reading, select one, ovals),
    `rcm` (reading, "Consider each of the answer choices separately and select all that apply", 3 checkboxes),
    `rcs` (select-in-passage: "Select the sentence in the passage that ...").
  - Quant: `qc` (Quantitative Comparison), `mc1` (multiple choice one answer, ovals),
    `mcm` (multiple choice one or more answers, square checkboxes; "Indicate all such ..."),
    `ne` (numeric entry, one box), `nef` (numeric entry fraction: numerator and denominator boxes).
- `stim`: id of a shared stimulus in `stimuli` (RC passage, argument paragraph shared by several
  questions, or a Data Interpretation graph/table set), else null. Ids: `<sectionKey>-g<k>`.
  A single-question RC/argument passage is also a stimulus (so the passage shows in the left pane).
  The stimulus `html` holds the passage/data; the question `stem` holds only the question.
  Include the intro line in `dir` e.g. "Questions 6 to 8 are based on the following data."
- `dir`: any special instruction text shown above the stem other than the standard type
  directions (e.g., "Questions 5 and 6 are based on this passage.", "For the following question,
  consider each of the answer choices separately and select all that apply.", "Indicate all such
  values."). For mcm, put "Indicate all such ..." text exactly as shown, if present, in `dir`.
- `stem`: question text as HTML. Blanks in TC/SE: use `______` for SE/tc1, and `(i)______`,
  `(ii)______`, `(iii)______` for tc2/tc3. For `qc`, the stem is the centered given information
  (may be empty string "").
- `qa` / `qb`: for `qc` only, HTML of Quantity A and Quantity B. Do NOT include the 4 fixed QC
  choices anywhere (the app supplies them).
- `choices`: array of HTML strings in on-screen order (tc1: 5, se: 6, rc1: usually 5, rcm: 3,
  mc1: 5, mcm: as many as shown). null for qc, tc2, tc3, ne, nef, rcs.
- `blanks`: for tc2/tc3 only: array of columns, each an array of 3 choice strings, top to bottom.
- `figure`: path of a cropped figure PNG specific to THIS question (geometry figure, graph), or null.
- `answer` format:
  - tc1, rc1, mc1, qc: one letter "A".."E" (choice position). QC: A = Quantity A greater,
    B = Quantity B greater, C = equal, D = cannot be determined.
  - se, rcm, mcm: array of letters, e.g. ["C","E"].
  - tc2/tc3: array with one letter per blank, letter = position in that column (A top, B, C bottom).
    The key may write "C,B,A" or "CAB" or "BA"; both mean per-blank letters.
  - ne: string of the number, e.g. "20", "2.5", "-3".  nef: string "19/60".
  - rcs: integer = 0-based index into the stimulus `sentences` array.
- `difficulty`: your honest rating 1 (very easy) .. 5 (very hard) relative to real GRE items.
- `explanation`: 1 to 4 sentences, plain and precise, justifying the keyed answer
  (for quant, show the key computation). HTML allowed using the math markup below.
- `keyNote`: null normally. If, after carefully solving, you are CONFIDENT the key is wrong
  (OCR/typo/mismatch), put the corrected answer in `answer` and explain here,
  e.g. "Key lists D; the correct answer is C because ...". If unsure, keep the key's answer and
  add a short note here.

### Stimulus object
- `html`: passage or data presentation as HTML. Paragraphs in `<p>`. Tables as
  `<table class="dt">` with `<th>`/`<td>` (transcribe tables as HTML when cleanly possible;
  this is preferred over an image). Include table/graph titles and footnotes
  (e.g., "Total number of tenured faculty in 1996: 450").
- `sentences`: ONLY when any question using this stimulus is `rcs`: the passage split into its
  sentences, in order, as an array of plain strings (each with its final punctuation).
  Paragraph breaks: start a sentence string with "\n" to mark a new paragraph. In that case `html`
  may be the same passage. Otherwise null.
- `figure`: path to a cropped PNG of a graph/chart shared by the set (e.g., bar graph), or null.

### Figures
Crop every geometry figure, coordinate-plane figure, chart and graph that cannot be expressed
exactly as text/HTML table. Save to:
`D:\Fall 2027\IELTS & GRE\GRE\GRE Simulator\data\fig\sNN\<key>.png` where key is e.g. `Q1-06`
(question figure) or `Q1-g1` (shared stimulus figure). In JSON store the RELATIVE path
`data/fig/sNN/Q1-06.png`. Keep any note like "Note: Figure not drawn to scale." as text in the
stem/stimulus html (not only in the image) when it appears.

### Math / text markup (HTML, no LaTeX)
- Variables in italics: `<i>x</i>`. Exponents `<sup>`, subscripts `<sub>`.
- Fractions: `<span class="fr"><span>3</span><span>4</span></span>` (numerator, denominator;
  may nest HTML). Inline simple ratios like 1/2 inside prose may stay as "1/2" only if shown that way.
- Square root: `√<span class="ol">2<i>x</i></span>` (overline over the radicand).
- Use real symbols: − (minus U+2212), ×, ÷, ≤, ≥, ≠, ≈, π, °, ∠, △, ∥, ⊥, |<i>x</i>|.
- Escape `<` and `>` in text as `&lt;` `&gt;` (or use the ≤ ≥ symbols as shown).
- Italic titles of works in verbal: `<i>`.
- Underlined/bold text: `<u>` / `<b>` (e.g., boldface in argument questions).
- Fix all OCR errors by reading the image. Preserve original wording; do not paraphrase.
  American spelling as shown on screen.

## Process
1. Read the answer key page image. 2. Go page by page (Read each image; consult ocr.txt as
a hint), build the JSON incrementally (write the file every ~10 questions so progress is not
lost). 3. Solve each quant question yourself and check every verbal item against the key.
4. Run the validator and fix every error. 5. Final reply: a 3 to 6 line summary: counts per
section, number of figures, any keyNotes, anything unreadable.

Do not modify anything outside `WORK/json/sNN.json` and `...\GRE Simulator\data\fig\sNN\`.
