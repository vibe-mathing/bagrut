# vibe-mathing · בגרות

> English below.

האתר: <https://vibe-mathing.github.io/bagrut/>

[שאלות הבגרות לפי נושא](https://vibe-mathing.github.io/bagrut/#/topics) מרכז את שאלוני הארכיון ובחינות הניסוי. בוחרים נושא, פרק או אשכול, ופותחים את העמוד המקורי עם כל הנתונים והשרטוטים. המפתח נמצא ב־`topics/catalog.json`. הבדיקה `node tests/topic-catalog.mjs` מצליבה אותו עם מאגרי התרגול.

שאלות הגאומטריה והטריגונומטריה מבחינות הבגרות במתמטיקה (3, 4 ו-5 יח"ל, 2017–2026), מנוסחות מחדש ונפתרות בטבלת טענה ונימוק. כל סעיף נבנה בעורך השאלות של [LEANgame](https://vibe-mathing.github.io/LEANgame/) ונפתר בו. הבודק של המשחק מאשר כל שורה, ואפשר לפתור כל סעיף גם באתר עצמו.

## ניסוח

אלה אותן שאלות: אותם נתונים, מספרים וסעיפים, אבל במילים שלנו. על השאלונים המקוריים כתוב "אין להעתיק או לפרסם אלא ברשות משרד החינוך", ולכן הנוסח המקורי והשרטוט המקורי לא נמצאים כאן. בכל שאלה יש קישור לשאלון באתר משרד החינוך.

## איך שאלה נבנית

```text
questions/<רמה>/<שאלון>/<שנה>-<מועד>/q<מספר>.json
   │  לכל סעיף: ניסוח שלנו, תשובה, פתרון במילים,
   │  ומה שהעורך מקבל: מילים בתחביר העורך, שרטוט, פרמטרים (r, α, S), והוכחה
   ▼
node tools/build.mjs      ← מריץ כל סעיף דרך הקוד של העורך עצמו (qparse.js ו-geo.js של LEANgame):
   │                        מילים + שרטוט → בעיה → בדיקת ההוכחה. סעיף שלא נפתר מפיל את הבנייה.
   ▼
data/index.json, data/q/<id>.json, data/theorems.json   ← מה שהאתר קורא
```

- `node tools/build.mjs --check <קובץ או תיקייה>` מדפיס כל שורה בהוכחה ואת התשובה של הבודק.
- התיקייה `website` של LEANgame צריכה להיות ליד התיקייה הזאת (`../website`).
- רשומת סעיף בנתונים היא בדיוק הרשומה של מאגר שאלות המורים: `title`, `stage`, `source`, `data` ו-`solution`.
- שמות המשפטים בעברית מבוססים על [נספח 3 לתוכנית הלימודים של משרד החינוך, עמ׳ 41–44 בקובץ](https://meyda.education.gov.il/files/Mazkirut_Pedagogit/matematika/yod5.pdf#page=41). בטבלת ההוכחה מוצג שם קצר. לחיצה עליו בפתרון פותחת את השם המלא ואת פירושו.
- המשפטים שנוספו לבודק בשביל שאלות הבגרות נמצאים ב-`website/assets/js/geo-more.js`:
  - זווית בין משיק למיתר שווה לזווית ההיקפית הנשענת על מיתר זה מצדו השני;
  - קטע המחבר את מרכז המעגל לנקודה שממנה יוצאים שני משיקים למעגל, חוצה את הזווית שבין המשיקים;
  - מיתרים נחתכים, חותך ומשיק;
  - משפט הסינוסים עם $2R$;
  - חיבור שטחים, גובה משותף ויחס שטחים בדמיון;
  - פרמטרים בטענות;
  - בדיקה מספרית לשורות "חשבון" ותשובות מעוגלות.

## הרצה מקומית

מגישים את התיקייה שמעל (LEANgame), כדי ש-`../website` יהיה זמין. למשל:

```text
python -m http.server 5195 --directory ..
```

ופותחים את <http://localhost:5195/bagrut/>. ב-GitHub Pages האתר טוען את הבודק מ-`/LEANgame/assets/js/`.

---

## English

Site: <https://vibe-mathing.github.io/bagrut/>

The [catalogue by topic](https://vibe-mathing.github.io/bagrut/#/topics) covers the archived and pilot papers. Filter by topic, exam chapter or curriculum cluster to read the original question and its diagrams. The index lives in `topics/catalog.json`. Run `node tests/topic-catalog.mjs` to check its coverage and exercise links.

The geometry and trigonometry questions of the Israeli math Bagrut (3, 4 and 5 units, 2017–2026), reworded and solved as claim/reason proofs. Every part is built in the [LEANgame](https://vibe-mathing.github.io/LEANgame/) question editor and solved there. The game's checker approves every row, and each part can also be solved on the site.

**Wording.** These are the same questions: the same data, numbers and parts, in our own words. The original papers say they may not be copied or published without the Ministry of Education's permission, so their wording and figures are not here. Every question links to the paper on the Ministry's site.

**How a question is built.** Each question is a JSON file under `questions/`. For every part it holds:
- our wording, the answer and a written solution;
- what the editor takes: the words in the editor's phrasing, a drawing, parameters (r, α, S) and a proof.

`node tools/build.mjs` runs every part through the editor's own code (LEANgame's `qparse.js` and `geo.js`). It goes from words and drawing, to a problem, to a check of the proof, and fails if any part is not solved. It writes `data/`, which is what the site reads. `--check <path>` prints every row with the checker's verdict. The LEANgame `website` folder must sit next to this one. The reasons added for these questions are in `website/assets/js/geo-more.js`.

**Locally.** Serve the parent folder (LEANgame), so that `../website` is reachable, and open `/bagrut/`.

Hebrew theorem names follow [appendix 3 of the Ministry of Education curriculum, PDF pages 41–44](https://meyda.education.gov.il/files/Mazkirut_Pedagogit/matematika/yod5.pdf#page=41). Each short reason in a worked proof links to its full name and explanation.
