# Brief: build bagrut geometry questions in the LEANgame teacher editor

You turn real Israeli math Bagrut questions into questions of the LEANgame site. Each one must be solved by you, built in the teacher editor's format, and solved as a claim/reason proof that the editor's checker accepts.

## Paths

- BAGRUT = `C:\Users\Os\Desktop\Claude\LEANgame\bagrut` (the new site's repo). You write only question files under `BAGRUT\questions\`.
- WEBSITE = `C:\Users\Os\Desktop\Claude\LEANgame\website` (LEANgame). Read it; never edit it.
- EXAMS = `C:\Users\Os\Desktop\Claude\LEANgame\high school\מבחני בגרות`, with the original PDFs `<level>\0<code>\<year>-<moed>_<sitting>.pdf` and the Ministry's answer keys `..._answers.pdf`.
- The restated questions, with page links and official answers: `EXAMS\שאלות גיאומטריה מבגרות.md`. Start from its entry for each question, and check every number against the PDF page (Read tool, `pages` = one page or one range).
- SCRATCH = `C:\Users\Os\AppData\Local\Temp\claude\e05cb47ebba975e1\52b28927-0eb1-403a-b764-c65de11f9eca\scratchpad\agents\<your batch id>\`. Put any helper script there, such as one that computes coordinates. Never put helpers in the repo.
- Don't run git. Don't touch other batches' files.

## What to produce: one JSON file per question

`BAGRUT\questions\<level>\<code>\<year>-<moed>\q<number>.json`, for example `questions\5\035571\2025-6\q4.json`. A short item such as 1ב gets `q1ב.json` with `"number": "1ב"`.

Read the two finished examples first and copy their shape exactly:
- `BAGRUT\questions\5\035571\2025-6\q4.json` (proofs, a tangent–chord angle, similarity, area ratios with a parameter S);
- `BAGRUT\questions\5\035571\2025-6\q5.json` (trig with parameters r and α, solving an equation, the law of cosines, areas).

Fields:
- `level`, `code` ("035581"), `curriculum` ("new" for 035571/035471/035371/035172, else "old"), `year`, `moed`, `number`, `page` (the PDF page where the question starts).
- `title`: a short Hebrew title. `type`: גאומטריה | טריגונומטריה | גאומטריה וטריגונומטריה.
- `hasKey`: set it to false when there is no `_answers.pdf`.
- `intro`: the shared givens, restated in Hebrew in your own words. Math goes in `$…$`. If you add point names the original doesn't have (points of tangency, the foot of a height), say so in the intro.
- `figure`: `{ drawing }`, the full drawing for display. Optional `decor: { circles: [{ through: ['O','A','K'] }] }` adds a circle drawn for show only, for a circle whose centre has no name.
- `parts`: one per sub-question (א, ב, ג(1), ג(2) …). Each part has:
  - `label`;
  - `stage` (the LEANgame stage the topic belongs to: L01–L11);
  - `ask`: the sub-question in your own words;
  - `answer`: the official answer, from the Ministry's key when there is one, otherwise your own answer;
  - `explain`: your own solution in a few Hebrew sentences;
  - `editor`: what the teacher editor takes, below;
  - `solution`: the proof rows.

### Copyright: same questions, our words

The papers say "אין להעתיק או לפרסם אלא ברשות משרד החינוך", and the user decided: keep exactly the same questions (same data, numbers, sub-questions and order) but word them yourself. Never copy sentences, and keep stories short.

## The editor part of each part

`editor: { text, drawing, names?, goal?, rounding? }`
- `text`: the givens and the goal in the phrasings the editor's reader (`WEBSITE\assets\js\qparse.js`) understands. See the examples and `WEBSITE\tests\qparse.mjs`, where `CASES` and the phrasings section show what is read. Useful forms:
  - `הנקודות A ו-E על המעגל שמרכזו O.`
  - `KA משיק למעגל בנקודה A.`
  - `הנקודה E על הקטע AM.`
  - `M אמצע OK`, `AD חוצה את זווית BAC`
  - `נתון: AB = AC, ∢ABC = 40°, BC = 10.`
  - `הוכיחו: …` or `חשבו את …`.
  - Givens added by earlier sub-questions, and results proved in earlier parts, are written as givens of the later part.
- `drawing`: `{ pts: [{id, x, y, c: null}], segs: [['A','B'], …], circs: [{ o: 'O', r: 'A' }] }`.
  - Use exact coordinates (9 decimals) that satisfy every given exactly. Compute them with a script in SCRATCH. The build checks that the drawing witnesses every given.
  - Use the question's real numbers when it has them. For general parts (with parameters), pick a generic shape, not a special one such as an equilateral triangle, unless a given forces it.
  - Points are single capital letters. Draw every segment the proof needs. "From the diagram" facts (which point lies between which, which points lie on a circle) are read off the drawing, so draw what the original figure shows.
- `names`: parameters, for example `{ "r": "OX", "α": "∢OCX", "S": "S△MEO" }`. Each name is replaced by its term before a claim is read, so claims and goals may use r, α, S. A name must not be a point name.
- `goal`: set it when the editor can't read the goal from the text, for example "express …" or an area. It is a claim, for example `"S△OKA = 3.6S"` or `"AC = r*cosα/sinα/cos∢ACB"`. The game shows the goal as a claim to prove, so a "חשבו" part has the answer in the goal.
- `rounding`: `{ "min": 2 }` when the answer is a rounded number, for example `AC = 15.32`. The goal is then the rounded value, and an algebra row with a rounded number is accepted within one unit of its last digit of the exact value.

## Claim syntax (what the checker reads)

- Segment `AB`; angle `∢ABC` (always three letters); triangle area `S△ABC`.
- `sin∢ABC`, `cos∢ABC`, `tan∢ABC`; numbers `12`, `2.5`, `√3`, `10√3`, `sin50°`.
- Products with `*`, division with `/` (no parentheses: a/(b·c) is `a/b/c`), squares `AB²`.
- Sums and differences with `+` and `−`; one `=`, `<` or `>` per claim.
- Also: `△ABC ≅ △DEF`, `△ABC ∼ △DEF` (letter order is the correspondence), `AB ∥ CD`, `AB ⊥ CD`, `ABCD מקבילית` (also מלבן, מעוין, ריבוע, דלתון, טרפז, טרפז שווה שוקיים).

## The solution rows

`solution: [{ text, reason, refs }]`. `reason` is a reason id, and `refs` are the 1-based numbers of earlier rows the reason cites. The full list of reasons, with what each one says, is in `SCRATCH\..\..\reasons.md`, that is `C:\Users\Os\AppData\Local\Temp\claude\e05cb47ebba975e1\52b28927-0eb1-403a-b764-c65de11f9eca\scratchpad\reasons.md`. Notes:
- `given` restates a given. `from_diagram` restates a position fact.
- `algebra` ("חשבון") accepts any calculation that follows from the rows it cites: substituting, solving an equation, squaring, trig identities, parameters. Cite every row the calculation uses, and nothing it doesn't need.
- Theorem rows (iso_base, sim_aa, law_cosines …) cite the rows the theorem needs. The examples show the usual patterns. If a theorem row is refused, the message usually says what it gives or what it is missing.
- The new reasons are `tangent_chord`, `tangents_center` (the segment to the centre bisects the angle between tangents; the incentre lies on the bisectors), `chords_product`, `secant_tangent`, `law_sines_2r` (a/sin α = 2R), `area_split`, `same_height`, `sim_area`, and `tri_area` (½·base·height with a perpendicular row cited, or ½ab·sin C).
- An auxiliary construction can be a point in the drawing that you introduce in the text and the intro (for example "H על BC ו-AH ⊥ BC"), or a construction row (see `cons` in `WEBSITE\tests\parity.mjs`).
- Quadrilaterals:
  - `quad_test` (זיהוי מרובע) concludes "ABCD מקבילית/מלבן/מעוין/ריבוע/טרפז/טרפז שווה שוקיים/דלתון" from cited rows:
    - parallelogram: both pairs of opposite sides parallel or equal, one pair equal and parallel, or diagonals bisect each other;
    - rectangle: a parallelogram with a right angle or equal diagonals;
    - rhombus: a parallelogram with adjacent sides equal or perpendicular diagonals, or four equal sides;
    - square: a rectangle with adjacent sides equal, or a rhombus with a right angle;
    - trapezoid: AB ∥ DC cited (the legs not being parallel is read off the drawing);
    - isosceles trapezoid: the trapezoid conditions plus AD = BC, equal base angles or equal diagonals;
    - kite: AB = AD and CB = CD.

    The letter order is the order around the quadrilateral, and for a trapezoid the bases are AB and DC.
  - `quad_props` gives the properties back from a row "ABCD מלבן/מעוין/ריבוע": the right angles, and the equal sides. The older reasons para_sides, para_angles, para_diag, rect_diag, rhombus_diag, kite_diag and trap_iso give the rest.
  - "ABCD בר חסימה" and "ABCD חוסם מעגל" are now read in the editor text too, as givens or as the goal after הוכיחו.
- Two more claim kinds:
    - "ABCD בר חסימה" (cyclic): concluded with `cyclic_test` (opposite angles summing to 180°, two equal angles on the same side looking at one side, or a rectangle/square/isosceles-trapezoid row) and used with `cyclic_props`;
    - "ABCD חוסם מעגל" (has an inscribed circle): concluded with `tangential_test` (AB + CD = AD + BC with a convex drawing, or a rhombus/square/kite row) and used with `tangential_props` (Pitot).
- Analytic geometry. Use the question's real coordinates as the drawing's coordinates, with the origin at (0, 0); draw the axes as segments through points on them if useful. Claims:
  - a point: `C(45, 27)` (also in the editor text: "נתון: A(0, 12), B(9, 0)");
  - a slope: `m_AB = −3`;
  - a line: `AB: y = −3x + 162`, or `AB: x = 5`;
  - a circle: `(x − 22.5)² + (y − 19.5)² = 562.5`.

  Reasons, which work only from the cited rows:
  - `coord_calc`: lengths, areas and angles from the cited points' coordinates, for example "BK = 45" or "S△BKC = 607.5";
  - `coord_mid`: the midpoint, citing the two points' coordinates and the AM = MB row;
  - `coord_slope`: a slope from two points on the line;
  - `slope_perp`: the product of the slopes is −1; it needs a ⊥ row and the other slope, and works in both directions;
  - `slope_par`: equal slopes ↔ ∥;
  - `line_eq`: from a slope and a point on the line, or from two points;
  - `line_point`: a point's coordinates from the line equations it lies on (cited), plus an axis it lies on in the drawing;
  - `circle_eq`: from the centre's coordinates and a point on the circle, or a radius row.

  Givens with coordinates go in the editor text as "נתון: A(0, 12), B(9, 0)."
- A tangency claim: "CL משיק למעגל" (optionally "שמרכזו K" or "בנקודה C"); the touching point is the letter that lies on the circle. Conclude it with `tangent_test`, citing either a row OC ⊥ CL (or ∢OCL = 90°), or the converse of tangent–chord: a row ∢LCX = ∢CYX, with X and Y on the circle and Y on the other side of CX from L.
- Given constants are now kept exactly in the editor text (for example "S△ABC = 2√3*sin80°*S△ODC"). The 3-decimal rounding of givens is fixed.
- The area of a quadrilateral is `S□ABCD` (or `S(ABCD)`), with its vertices in order around it. The reason `quad_area` splits it along a diagonal (S□ABCD = S△ABC + S△ACD, no rows), or gives the formula by type when it cites the row naming the type: square AB², rectangle AB·BC, rhombus/kite AC·BD/2, parallelogram a side times the height, trapezoid half the sum of the bases times the height.
- π can be used in claims (2π, πr²). The editor text still writes a given's numbers with 3 decimals, so put a π-given in the text as 3.142 if needed, and build the drawing to match.

## Pitfalls the first wave found

- A name must stand for one term (a segment, an angle or an area). It is substituted as text, so a sum or a ratio breaks (1/k with k = PO/BC becomes 1/PO/BC). Multiply through instead.
- In the editor text, a comma right before `S△` ("…, S△AED = 12") is read as a list of points. Put area givens first, or avoid that comma.
- `<` followed by a letter is read as an angle (typing <ABC gives ∢ABC). Write "CD > AB", not "AB < CD".
- A tangent at a point that lies on two circles (circles touching at T, with a common tangent) is now given to every circle whose radius it is perpendicular to in the drawing. So tangents_eq and tangent_radius work for both circles. To name one circle, write "PT משיק למעגל שמרכזו O בנקודה T".
- There is no square root of an expression and no parentheses. Square the goal instead (BD² = …), and keep the official form in `answer`.
- Rounding only works on a "term = number" row. Cite only exact rows in later calculations, never a rounded one.
- A part whose question has no claim form ("GH is a midsegment", "M is the centre") gets the checkable claim behind it as its goal. Say so in `explain`.

## Check every file

`node tools\build.mjs --check questions\<level>\<code>\<year>-<moed>\q<n>.json`, run from BAGRUT. It runs each part through the editor (words + drawing → problem → checker on your rows) and prints every row. Iterate until every part says SOLVED.

If a part cannot be solved because the editor or checker lacks something (a theorem, a claim form, a phrasing), do not edit the website. Instead:
- keep your best rows;
- add `"gap": "<what is missing, as specifically as you can: the theorem's statement, or the claim the checker can't read>"` to that part;
- go on to the next part.

Duplicates: if a question is identical to one in another paper of the same sitting, write `{ level, code, curriculum, year, moed, number, page, title, type, "sameAs": "<id of the full one, like 035571-2025-6-q4>" }` with no parts, and build the full one once.

## Reply

When done, reply with one line per file: its path, its parts with SOLVED or gap (and the gap text), plus anything the coordinator should know. Nothing else.

## Fixed during the 5-unit build (you no longer need workarounds for these)

- "חשבון" (the numeric check) handles S□ABCD terms.
- A Latin name such as S may stand next to S□ABCD.
- "ABCD בר חסימה" (also "המרובע ABCD בר חסימה במעגל") and "ABCD חוסם מעגל" are read in the editor text, as givens and as goals.
- `quad_props` gives a rectangle's right angles and a rhombus's equal sides.
- "PT משיק למעגל שמרכזו O בנקודה T" names the circle.
- Givens keep exact constants.
- Two area givens: join them with "ו-" in one נתון sentence ("נתון: S△ADC = 24 ו-S△ADB = 12").

- Analytic geometry (added during the 4-unit build):
  - line_point now finds a point from every cited condition: line equations, an axis it lies on (read off the drawing), a distance row ("OD = 16") from a cited point, a circle equation row, or a midpoint row ("AE = EF" with A and E cited, which gives F). The drawing's point picks the branch.
  - line_eq gives vertical and horizontal lines from a ⊥ or ∥ row to a horizontal or vertical line, plus a cited point.
  - coord_slope reads m off a cited line equation.
  - The editor text reads "m_BC = 1", "AB: y = −2/3x + 4", "AF: x = 4" and "(x − 3)² + (y − 5)² = 25".
- An isosceles trapezoid's equal legs come from quad_props.

- 3-unit story questions (added during the 3-unit build):
  - A price that adds an area and a length (₪30 per m² of cloth plus ₪10 per m of ribbon): set `"mixedUnits": true` in the part's `editor`; then "30π*OB² + 20π*OB = 97.5π" is one claim. Angles never mix with lengths.
  - π can be written in the editor text ("נתון: 2πPB = 16.8π").
  - An inequality may have a division or a number on its left ("AB/40 < 60", "300 > 2AB").

- Arcs and circumferences (added 2026-11-28):
  - In claims, write `⌒AB` for the minor arc and `⌒ACB` for the arc from A to B through C. A half circle is `⌒AB` when AB is a diameter. Write `P(O)` for the circumference of the circle centred at O, or `P(OA)` when several circles share the centre O. In the editor text, "אורך הקשת AB הוא 5" and "היקף המעגל O" work too.
  - Two theorems:
    - arc_length: ⌒AB = π*OA*∢AOB/180. A major arc is 2π*OA − π*OA*∢AOB/180. As a part of the circumference, ⌒AB = P(O)*∢AOB/360.
    - circumference: P(O) = 2π*OA, or π times a diameter.
  - In a claim that holds an arc or a circumference, an angle may multiply a length.
