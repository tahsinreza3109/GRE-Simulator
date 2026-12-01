# GRE Simulator

A browser-based simulator of the **shorter GRE General Test** (the format used since September 22, 2023). It reproduces the official structure, timing, section-level adaptivity and on-screen tools, and keeps a personal record for each user.

No install, no server, no internet: download, unzip, open `index.html`.

**New here? Read the [User Manual](MANUAL.md).**

## Features

- **Official structure and timing:** Analytical Writing (Issue, 30 min) first, then Verbal 12 q / 18 min + 15 q / 23 min and Quant 12 q / 21 min + 15 q / 26 min, in random measure order, with no break.
- **Section-level adaptivity:** a base first section of average difficulty routes you to an easier, medium or harder second section. The cutoffs are configurable.
- **Personal pools:** each profile has its own key. Sections a user has seen are never served to that user again; other users still get them.
- **Saved records:** every attempt stores answers, time per question, routing and scores, with a full review mode and explanations.
- **Real-test interface:** Mark, Review screen (Answered / Not Answered / Incomplete / Not Seen), Help, Exit Section and Hide Time (returns at 5:00).
- **ETS-style calculator:** order of operations, 8-digit display, postfix √ and ±, memory, Transfer Display.
- **Essay editor:** Cut / Paste / Undo / Redo with no spell check.
- **Report or Cancel:** the end-of-test choice works like test day.
- **Practice extras:** Pause, Quit w/Save and resume, optional routing feedback, and profile export / import.
- **Scoring:** estimated 130-170 scaled scores with ETS percentiles (2022-2025 table), plus AWA self-rating against the ETS scoring guide.

## Question bank

| Pool | Verbal | Quant |
|---|---|---|
| Base (first) sections | 27 | 27 |
| Easier second sections | 9 | 9 |
| Medium second sections | 9 | 9 |
| Harder second sections | 9 | 9 |

There are also 20 Issue prompts. That is up to 27 fresh adaptive tests per user.

## Project layout

```
index.html          entry point
css/gre.css         interface styles
js/app.js           profiles, test assembly, runner, results
js/render.js        question types and answer checking
js/calculator.js    on-screen calculator
js/scoring.js       routing cutoffs, score estimate, percentiles
js/help.js          help screens and the GRE Guide tab
data/bank.js        section pool (generated)
data/sets/          question data per test form (generated)
data/src/           source JSON per test form (edit these)
data/fig/           figures
tools/              bank builder, validator, transcription spec
docs/               research report on the official test structure
```

### Rebuilding the bank

Edit or add `data/src/sNN.json` (format: `tools/SPEC.md`), check it with `python tools/validate.py data/src/sNN.json`, then run:

```
python tools/build_bank.py
```

## Accuracy notes

- Structure, timing, question formats, directions, calculator behaviour and score scales follow ETS documentation (see `docs/`).
- ETS does not publish its routing cutoffs or its raw-to-scaled conversion. This project uses published prep-company estimates (Magoosh, 2026), so scores are estimates within about 2 to 3 points.
- Questions are transcriptions of recalled test forms. Where the source answer key appeared wrong, the review screen shows an answer-key note explaining the answer used.

## Contributors

- **Tahsin Reza**: project lead, design and requirements
- **Claude (Anthropic)**: implementation, research and question transcription

## License and disclaimer

The code is released under the [MIT License](LICENSE). The license covers the code only, not the question content in `data/`.

GRE® is a registered trademark of ETS. This project is not affiliated with, endorsed by or approved by ETS. It is an independent practice tool.
