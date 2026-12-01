/* Help screens and the GRE Guide tab. Directions strings follow the ETS shorter-GRE sample-question
   document; facts follow the research report in ..\reports\Shorter GRE test structure.md */
(function () {
  const tc = "<p>For each blank select one entry from the corresponding column of choices. Fill all blanks in the way that best completes the text.</p><p>Click an entry to place it in the blank; click it again to clear it. Questions with two or three blanks give no credit unless every blank is correct.</p>";
  window.GRE_HELP = {
    types: {
      tc1: "<p>Select one entry for the blank. Fill the blank in the way that best completes the text.</p><p>Click an entry in the column to place it in the blank.</p>",
      tc2: tc, tc3: tc,
      se: "<p>Select the two answer choices that, when used to complete the sentence, fit the meaning of the sentence as a whole and produce completed sentences that are alike in meaning.</p><p>Exactly two choices must be selected; no credit for one correct choice. Selecting one or three marks the question Incomplete.</p>",
      rc1: "<p>Select one answer choice. Questions are based on the passage on the left; scroll the passage if needed.</p>",
      rcm: "<p>Consider each of the answer choices separately and select all that apply. One, two or all three choices may be correct; no credit unless you select all the correct choices and no others.</p>",
      rcs: "<p>Select the sentence in the passage that meets the description in the question. To select a sentence, click any word in it. Click another sentence to change your selection.</p>",
      qc: "<p>Compare Quantity A and Quantity B, using additional information centered above the two quantities if such information is given, and select one of the following four answer choices.</p><ol type='A'><li>Quantity A is greater.</li><li>Quantity B is greater.</li><li>The two quantities are equal.</li><li>The relationship cannot be determined from the information given.</li></ol><p>A symbol that appears more than once in a question has the same meaning throughout the question.</p>",
      mc1: "<p>Select a single answer choice.</p>",
      mcm: "<p>Select one or more answer choices according to the specific question directions. If the question does not specify how many answer choices to select, select all that apply. The correct answer may be just one of the choices or as many as all of the choices. No credit is given unless you select all of the correct choices and no others. If the question specifies how many answer choices to select, select exactly that number.</p>",
      ne: "<p>Enter your answer as an integer or a decimal in the single answer box. Equivalent forms of the correct answer, such as 2.5 and 2.50, are all correct. Enter the exact answer unless the question asks you to round. The calculator's Transfer Display button copies the calculator display into this box.</p>",
      nef: "<p>Enter your answer as a fraction, with the numerator and denominator in their respective boxes. Fractions do not need to be reduced to lowest terms. Transfer Display is not available for fraction answers.</p>",
    },
    verbalSection: "<p><b>Verbal Reasoning.</b> Section 1: 12 questions, 18 minutes. Section 2: 15 questions, 23 minutes.</p><p>For each question, indicate the best answer, using the directions given. Question types: Text Completion (1 to 3 blanks), Sentence Equivalence (pick two) and Reading Comprehension (select one, select one or more, select-in-passage).</p>",
    quantSection: "<p><b>Quantitative Reasoning.</b> Section 1: 12 questions, 21 minutes. Section 2: 15 questions, 26 minutes.</p><p>All numbers used are real numbers. All figures lie in a plane unless otherwise indicated. Geometric figures are not necessarily drawn to scale; coordinate systems and graphical data presentations are drawn to scale.</p>",
    awa: "<p><b>Analyze an Issue</b> (30 minutes). Plan and write a response to the issue according to the specific instructions. A response to any other issue scores zero. Use Cut, Paste, Undo and Redo; there is no spell or grammar check.</p>",
    general: "<p>About 1 hour 58 minutes: Analytical Writing first (30 min), then two Verbal and two Quant sections in either order, with no scheduled break. You may move freely within a section, skip and return, and change answers until time expires. You cannot return to a section once you leave it. There is no penalty for wrong answers.</p>",
    tools: "<ul><li><b>Exit Section</b>: leave the section now (no return).</li><li><b>Quit w/Save</b>: save and resume later (practice feature).</li><li><b>Pause</b>: stop the clock and hide the screen (practice feature; the real test has none).</li><li><b>Calc</b>: show or hide the calculator (Quant only).</li><li><b>Mark</b>: flag the question for review; marking does not affect the answer.</li><li><b>Review</b>: list all questions with status and marks; go to any question.</li><li><b>Help</b>: these directions. The section clock keeps running.</li><li><b>Back / Next</b>: previous / next question.</li><li><b>Hide Time</b>: hide the clock; it returns automatically in the last 5 minutes.</li></ul><p>Shortcuts: Alt+N, Alt+B, Alt+M, Alt+R, Alt+H, Alt+C.</p>",
    calc: "<ul><li>Basic calculator with memory (MR recall, MC clear, M+ add display to memory; an M shows while memory holds a value) and one level of parentheses.</li><li>It follows the order of operations: 1 + 2 × 4 = gives 9.</li><li>√ and ± act on the number in the display: enter the number, then press √ or ±. Use ± for negative numbers (− is subtraction).</li><li>Displays up to 8 digits. Results above 99,999,999 show ERROR; positive results below 0.0000001 show 0. Division by 0 or √ of a negative shows ERROR; press C to clear.</li><li>C clears the calculation; CE clears the current entry only.</li><li>Transfer Display copies the display into a single-box Numeric Entry answer; adjust for rounding or percent form yourself.</li><li>Drag the title bar to move it. Click the calculator, then you can type digits, + − * / ( ) and Enter.</li></ul>",
  };

  window.GRE_GUIDE_HTML = `
  <div class="panel"><h2>Quick start</h2><ol>
    <li>On the <b>Dashboard</b>, click <b>Start new test</b>.</li>
    <li>Read each directions screen and click <b>Continue</b>; the clock starts then.</li>
    <li>Use <b>Next</b>, <b>Back</b>, <b>Mark</b> and <b>Review</b> inside a section. <b>Calc</b> opens the calculator in Quant.</li>
    <li>Need a break? <b>Quit w/Save</b>, then <b>Resume test</b> later (or <b>Pause</b>, if turned on).</li>
    <li>At the end choose <b>Report Scores</b>, then click any question in the report to see the explanation.</li></ol>
    <p class="small">Full guide: MANUAL.md in the simulator folder. Back up your record with Settings → Export profile.</p></div>
  <div class="panel"><h2>Structure of the shorter GRE General Test (since September 22, 2023)</h2>
    <table class="info"><tr><th>Order</th><th>Section</th><th>Questions</th><th>Time</th></tr>
    <tr><td>1</td><td>Analytical Writing: Analyze an Issue</td><td>1 task</td><td>30 min</td></tr>
    <tr><td rowspan="2">2-5, either measure first</td><td>Verbal Reasoning: Section 1 / Section 2</td><td>12 / 15</td><td>18 / 23 min</td></tr>
    <tr><td>Quantitative Reasoning: Section 1 / Section 2</td><td>12 / 15</td><td>21 / 26 min</td></tr>
    <tr><td colspan="2"><b>Total</b></td><td>54 + essay</td><td>1 h 58 min</td></tr></table>
    <p>No unscored section and no scheduled break (official ETS). Pace: 1.5 min per Verbal question, about 1.75 min per Quant question.</p></div>
  <div class="panel"><h2>Section-level adaptivity: how this simulator nests the sections</h2>
    <p><b>Official (ETS):</b> the first section of each measure is of average difficulty; the computer picks the second section of that measure from your number correct on the first. Questions do not adapt within a section, and every question in a section counts equally.</p>
    <div class="flow"><div class="st"><b>Base section</b>12 questions<br>average difficulty</div><span class="ar">→ number correct →</span>
      <div class="st"><b>Harder</b>Q 8+ / V 9+</div><div class="st"><b>Medium</b>Q 4-7 / V 5-8</div><div class="st"><b>Easier</b>Q 0-3 / V 0-4</div></div>
    <p><b>Estimated:</b> ETS publishes neither the number of tiers nor the cutoffs. The three tiers and cutoffs above follow Magoosh's 2026 estimates (you can change them in Settings).</p>
    <p><b>The pool.</b> Every recalled test form supplies one base Verbal, one base Quant, one second Verbal and one second Quant section. All first sections are base sections. Second sections are ranked by measured item difficulty and split into easier, medium and harder thirds for each measure. A new test draws an unused base Verbal and base Quant for <i>your</i> profile. After each base section, routing picks an unused second section from the matching tier. If that tier is used up for you, the nearest tier is used and the report says so. Sections you have opened are never served to you again; other profiles still get them.</p></div>
  <div class="panel"><h2>Question types</h2><table class="info">
    <tr><th>Measure</th><th>Type</th><th>Format</th></tr>
    <tr><td>Verbal</td><td>Text Completion</td><td>1 blank (5 choices) or 2-3 blanks (3 choices each); all blanks must be right</td></tr>
    <tr><td>Verbal</td><td>Sentence Equivalence</td><td>6 choices, pick exactly 2 that give sentences alike in meaning</td></tr>
    <tr><td>Verbal</td><td>Reading Comprehension</td><td>Select one (5 choices); select one or more (3 checkboxes, no partial credit); select-in-passage</td></tr>
    <tr><td>Quant</td><td>Quantitative Comparison</td><td>Fixed choices A-D</td></tr>
    <tr><td>Quant</td><td>Multiple Choice</td><td>Select one (5 ovals) or select one or more (checkboxes)</td></tr>
    <tr><td>Quant</td><td>Numeric Entry</td><td>Integer/decimal box, or numerator/denominator boxes</td></tr>
    <tr><td>Quant</td><td>Data Interpretation</td><td>Several questions sharing one table or graph</td></tr></table></div>
  <div class="panel"><h2>Scoring</h2>
    <p><b>Official:</b> Verbal and Quant 130-170 in 1-point steps; Analytical Writing 0-6 in half points. Raw score = number correct over both sections of a measure, converted by equating that accounts for which second section you received. No questions answered gives NS. At the end you choose to report (view) or cancel; reported tests show unofficial Verbal and Quant scores only. Official scores arrive in 8-10 days and are valid for 5 years. Retakes: once every 21 days, up to 5 times in 12 months.</p>
    <p><b>Simulator estimate:</b> ETS publishes no conversion table. Raw score is mapped linearly within the estimated range of the tier you received: Quant easier 130-151, medium 136-158, harder 146-170; Verbal easier 130-155, medium 141-164, harder 149-170 (Magoosh 2026). Treat results as ±2 to 3 points. Percentiles use the ETS table for test takers from July 2022 to June 2025 (Quant 170 is the 89th percentile; Verbal 170 is the 99th).</p></div>
  <div class="panel"><h2>Test-day habits worth practicing here</h2><ul>
    <li>Answer every question; there is no penalty for guessing. Use Mark and Review rather than stalling.</li>
    <li>Section 1 decides your Section 2 tier, so accuracy on the 12-question sections matters most for reaching the top range.</li>
    <li>Use the calculator for arithmetic, not for reasoning; remember it follows the order of operations.</li>
    <li>Keep Pause off when you want a true simulation.</li></ul></div>
  <div class="panel"><h2>About this question bank</h2><p>Questions are transcriptions of recalled shorter-GRE test forms (your Q Sets folder), each checked against its answer key. Where the key looked wrong, the answer used here is explained in an "answer-key note" on the review screen. Difficulty ratings (1-5) are the transcriber's judgment and drive the tier pools.</p></div>`;
})();
