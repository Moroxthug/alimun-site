// Third design (docs/BLOG_PLAN.md). Facts checked 16 Dec 2026 on canada.ca: Express Entry language test page (modified
// 16 Oct 2026; approved tests, "You must take the PTE Core option", PTE Core to CLB table read from the page's own
// level checker for the three programs: CLB 10+ 89+/89+/88+/90+, 9 84-88/82-88/78-87/88-89, 8 76-83/71-81/69-77/79-87,
// 7 68-75/60-70/60-68/69-78, 6 59-67/50-59/51-59/60-68, 5 51-58/39-49/42-50/51-59, 4 42-50/28-38/33-41/41-50, columns
// speaking, listening, reading, writing; FSW grid 4/5/6 points per ability at CLB 7/8/9+; results under 2 years old),
// CRS criteria page (modified 3 Nov 2026: first official language, single applicant, 17/23/31/34 points per ability at
// CLB 7/8/9/10+). celpip.ca test results page (opened in a browser 16 Dec 2026): CELPIP level = CLB level from 4 to 12,
// level 2 = CLB 1-2. Pearson PTE Core FAQs: 10-90 scale, IRCC does not use the overall score. The PTE Core to CELPIP
// tables are derived by reading the two IRCC conversions side by side; no direct table by Pearson or Paragon is used.
// Alimun is not affiliated with Pearson, Paragon (CELPIP) or IRCC.
export default {
  key: 'pte-core-to-celpip',
  site: 'en',
  slug: 'pte-core-to-celpip-score-conversion',
  section: 'exams',
  course: 'English',
  published: '2026-12-16',
  updated: '2026-12-16',
  title: 'PTE Core to CELPIP score conversion: the chart for every CLB level',
  metaTitle: 'PTE Core to CELPIP score conversion chart, skill by skill – Alimun',
  desc: 'Convert PTE Core scores to CELPIP levels through the official IRCC tables: PTE 50, 59, 65, 79 and 84 in CELPIP, CLB 9 in PTE Core, and the writing trap.',
  lead: "PTE Core and CELPIP use completely different scales: 10 to 90 for PTE Core, levels 1 to 12 for CELPIP. For Canadian immigration, though, both end up on the same **Canadian Language Benchmark (CLB)** scale, one skill at a time. Read IRCC's two tables side by side and you can turn any PTE Core score into the CELPIP level that counts the same.",
  photo: 'pte-core-to-celpip-mountain-lake',
  sticker: { draw: 'suitcase', say: 'PTE 79 is not CELPIP 9. Check your writing.' },
  facts: [
    { label: 'PTE Core 79', text: 'in every skill equals CELPIP 8 in speaking, listening and writing, and CELPIP 9 in reading' },
    { label: '84, 82, 78, 88', text: 'the PTE Core scores for CLB 9, the same as CELPIP 9, in speaking, listening, reading and writing' },
    { n: 90, text: 'the PTE Core writing score IRCC needs for CLB 10, the same as CELPIP 10' },
    { label: 'Overall score', text: 'not used by IRCC: only the four PTE Core skill scores are converted' },
  ],
  blocks: [
    { take: { title: 'The short answer', text: "Convert one skill at a time. Find your PTE Core score in IRCC's table to get a CLB level, and **that CLB level is your CELPIP level**, because CELPIP levels 4 to 12 match the CLB number for number. So PTE Core 84 in speaking is CELPIP 9 in speaking. The ranges are different for each skill: CELPIP 9 needs 84 in speaking, 82 in listening, 78 in reading and **88 in writing**. This conversion is exact for Express Entry and the other programs that use IRCC's tables, and an estimate anywhere else.", draw: 'owl' } },

    { h: 'How a PTE Core score becomes a CELPIP level' },
    { p: "IRCC accepts three English tests for Express Entry: CELPIP-General, IELTS General Training and PTE Core. It never compares them directly. Instead, on its Express Entry language test page, it gives **a conversion table for each test**, and every table ends on the Canadian Language Benchmarks. Two results that reach the same CLB level in the same skill are worth exactly the same to IRCC: same eligibility, same points." },
    { p: "For CELPIP-General, the table is the simplest of the three. From level 4 upward, **a CELPIP level equals the CLB level with the same number**: CELPIP 7 is CLB 7, CELPIP 9 is CLB 9. Paragon's own results page shows the same match, from CELPIP 4 up to CELPIP 12. For PTE Core, each skill has its own range of scores for each CLB level, so you need the table." },
    { p: "Put the two together and the conversion takes two steps. First, read your PTE Core score for one skill in IRCC's PTE Core table and note the CLB level. Second, write that level as a CELPIP level. Repeat for each of the four skills. **Nothing is averaged**, and your PTE Core overall score plays no part: Pearson's own FAQ says IRCC does not use it." },

    { h: 'PTE Core to CELPIP conversion chart' },
    { p: "Here is the full chart. Each row is one CELPIP level, which is also the CLB level, with the range of PTE Core scores that reaches it in each skill. Read down the column for your skill until you find your score." },
    { table: {
      head: ['CELPIP level (= CLB)', 'PTE Core Speaking', 'PTE Core Listening', 'PTE Core Reading', 'PTE Core Writing'],
      rows: [
        ['CELPIP 10 and above', '89–90', '89–90', '88–90', '90'],
        ['CELPIP 9', '84–88', '82–88', '78–87', '88–89'],
        ['CELPIP 8', '76–83', '71–81', '69–77', '79–87'],
        ['CELPIP 7', '68–75', '60–70', '60–68', '69–78'],
        ['CELPIP 6', '59–67', '50–59', '51–59', '60–68'],
        ['CELPIP 5', '51–58', '39–49', '42–50', '51–59'],
        ['CELPIP 4', '42–50', '28–38', '33–41', '41–50'],
      ],
      note: 'PTE Core ranges from the IRCC Express Entry language test page (modified 16 October 2026, read 16 December 2026), shown with the CELPIP level of the same CLB number. Not a table published by Pearson or Paragon.',
    } },
    { p: "Look at how uneven the columns are. **CELPIP 7 starts at 60** in PTE Core listening and reading, but at 68 in speaking and 69 in writing. At the top, PTE Core reading reaches CELPIP 10 at 88, while writing needs a perfect 90. Even the same number lands differently: 59 is the top of CELPIP 6 in listening, the very first score of CELPIP 6 in speaking and only CELPIP 5 in writing. **A single number means different things in different skills.**" },
    { p: "The chart stops at CELPIP 4, because IRCC's PTE Core table starts at CLB 4. Below that, there is no PTE Core equivalent for immigration purposes. At the other end, IRCC does not separate CLB 10, 11 and 12, so CELPIP 10, 11 and 12 all sit in the same row: **for Express Entry they count the same**." },

    { h: 'CELPIP to PTE Core: the minimum score for each level' },
    { p: "If you already know the CELPIP level you need, for example because a program asks for CLB 7 or because you are aiming for CLB 9 points, you can read the chart the other way. This table gives **the lowest PTE Core score** that reaches each level in each skill." },
    { table: {
      head: ['CELPIP level', 'Speaking', 'Listening', 'Reading', 'Writing'],
      rows: [
        ['10', '89', '89', '88', '90'],
        ['9', '84', '82', '78', '88'],
        ['8', '76', '71', '69', '79'],
        ['7', '68', '60', '60', '69'],
        ['5', '51', '39', '42', '51'],
      ],
      note: 'Lowest PTE Core score for each CELPIP level, which is also the CLB level, read from the IRCC table above.',
    } },
    { p: "This is the table to keep next to you while you prepare. If you are aiming for CLB 9 in all four skills, the most valuable profile in Express Entry, your targets are **84, 82, 78 and 88**. Many PTE Core candidates find reading the easiest of the four to push up, and writing the hardest, because 88 sits so close to the top of the scale." },

    { figure: { photo: 'pte-core-to-celpip-notebook-calculator', alt: 'Pens and a pencil on an orange folder next to a calculator on a wooden desk', caption: 'Convert each skill on its own line. Four scores in, four levels out, and nothing averaged.' } },

    { h: 'Worked examples for the most searched scores' },
    { p: "People rarely search for a table. They search for their own number: “PTE 79 to CELPIP”, “PTE 65 in CELPIP”. Here are the common ones, assuming the same score in all four skills. **Real score reports are rarely flat**, so use the chart above for your own mix." },
    { table: {
      head: ['PTE Core score in each skill', 'CELPIP Speaking', 'CELPIP Listening', 'CELPIP Reading', 'CELPIP Writing'],
      rows: [
        ['90', '10+', '10+', '10+', '10+'],
        ['84', '9', '9', '9', '8'],
        ['79', '8', '8', '9', '8'],
        ['70', '7', '7', '8', '7'],
        ['65', '6', '7', '7', '6'],
        ['59', '6', '6', '6', '5'],
        ['50', '4', '6', '5', '4'],
      ],
      note: 'Each cell is the CLB level the IRCC table gives that PTE Core score, written as the CELPIP level with the same number.',
    } },
    { h3: 'PTE 79 to CELPIP' },
    { p: "79 is the score many people know from other countries, so it is the one searched most. In PTE Core it gives **CELPIP 8 in speaking, listening and writing, and CELPIP 9 in reading**. It is a strong result, but it is not CLB 9 across the board: speaking needs 84, listening 82 and writing 88 for that. If you score 79 everywhere and want CLB 9, the gap is widest in writing." },
    { h3: 'PTE 84 to CELPIP' },
    { p: "84 in every skill is CELPIP 9 in speaking, listening and reading, and **still CELPIP 8 in writing**, where CLB 9 starts at 88. This is the most common reason a candidate misses the top tier of skill transferability points by a single skill." },
    { h3: 'PTE 65 and PTE 59 to CELPIP' },
    { p: "65 in all four skills gives CELPIP 7 in listening and reading but only **CELPIP 6 in speaking and writing**, which is below the CLB 7 minimum of the Federal Skilled Worker Program. 59 in all four gives CELPIP 6 in three skills and CELPIP 5 in writing. Both profiles meet the CLB 5 minimum of the Canadian Experience Class for TEER 2 or 3 jobs, but not the CLB 7 one." },
    { h3: 'PTE 50 to CELPIP' },
    { p: "50 shows how far apart the columns can be. It is CELPIP 6 in listening, CELPIP 5 in reading and only **CELPIP 4 in speaking and writing**. For citizenship, IRCC asks for CLB 4 in speaking and listening, and its citizenship page lists PTE Core at 42 in speaking and 28 in listening, so a 50 in both is enough there." },

    { cta: true },

    { h: 'What the conversion means in Express Entry points' },
    { p: "Because both tests end on the CLB, a PTE Core result and a CELPIP result with the same levels earn **exactly the same points**. In the Comprehensive Ranking System, each skill in your first official language is scored on its own. For a single applicant, IRCC gives 17 points per skill at CLB 7, 23 at CLB 8, 31 at CLB 9 and 34 at CLB 10 or above." },
    { table: {
      head: ['Profile', 'CLB per skill (S / L / R / W)', 'CRS language points, single applicant'],
      rows: [
        ['PTE Core 79 in each skill', '8 / 8 / 9 / 8', '100'],
        ['PTE Core 84 in each skill', '9 / 9 / 9 / 8', '116'],
        ['CELPIP 9 in each skill', '9 / 9 / 9 / 9', '124'],
        ['PTE Core 84 / 82 / 78 / 88', '9 / 9 / 9 / 9', '124'],
      ],
      note: 'First official language, without a spouse or partner. Source: IRCC, Comprehensive Ranking System criteria (modified 3 November 2026). Skill transferability points come on top.',
    } },
    { p: "The last two rows are the point of the whole conversion: **PTE Core 84, 82, 78 and 88 is worth the same as CELPIP 9 everywhere**. The gap between 116 and 124 points also grows in skill transferability, where the highest tier needs CLB 9 or more in all four skills. For the Federal Skilled Worker selection grid, the language factor gives 4 points per ability at CLB 7, 5 at CLB 8 and 6 at CLB 9 or higher." },
    { quote: 'Same CLB, same points. The test you took does not matter to IRCC; the level does.' },

    { h: 'Common mistakes with PTE and CELPIP scores' },
    { mistakes: [
      ['Using the overall PTE Core score', 'IRCC converts the four skill scores. Pearson says the overall score is not used and cannot be converted to a CLB level, so “PTE 79 overall” tells IRCC nothing.'],
      ['Mixing up PTE Core and PTE Academic', 'IRCC asks for the PTE Core option for Express Entry. A PTE Academic result cannot be entered in your profile, whatever the score.'],
      ['Reading one column for all skills', 'Each skill has its own ranges. 50 is CELPIP 6 in listening, CELPIP 5 in reading and CELPIP 4 in speaking and writing.'],
      ['Treating the chart as a prediction', 'The chart says what IRCC counts as equal. It does not mean you would score that level on CELPIP if you sat it, because the tasks are very different.'],
    ] },

    { h: 'Should you switch from PTE Core to CELPIP?' },
    { p: "The conversion answers what your score is worth, not which test suits you. PTE Core is about two hours of many short tasks, scored automatically, where **one task can count toward two skills**. CELPIP takes about three hours, with longer tasks set in everyday Canadian life and a speaking part made of eight recorded answers. If PTE Core writing is stuck below 88 because of short summaries, CELPIP's longer email and survey answers may show your writing better. If you type fast and like short timed items, staying with PTE Core may be the safer bet." },
    { p: "Before you switch, check what is really holding you back. If the weak skill is weak in any format, a new test will not fix it, and two years of validity on your old result give you time to train. Our comparison of **PTE Core and CELPIP** covers formats, results times, retakes and rescoring in detail." },
    { p: "Whatever the test, the language underneath is the same: following natural speech, writing clear and accurate texts, and answering out loud without long pauses. An Alimun level test shows where you stand now, and our **live classes with a teacher in a small group** give you speaking practice and written work your teacher corrects." },

    { figure: { photo: 'pte-core-to-celpip-snowy-road', alt: 'A mountainside of snow-dusted pine forest under a cloudy sky', caption: 'Whichever test you take, the road to Canada runs through the same CLB levels.' } },

    { note: { title: 'Check the table before you apply', text: "IRCC can update its conversion tables. Before you book or submit, open the Express Entry language test page on canada.ca, choose your program in the level checker and **compare your scores with the current PTE Core table**.", draw: 'mug' } },
  ],
  quiz: [
    { q: 'What CELPIP level is PTE Core 84 in speaking?', options: ['CELPIP 7', 'CELPIP 8', 'CELPIP 9', 'CELPIP 10'], a: 2, why: 'IRCC puts 84 to 88 in PTE Core speaking at CLB 9, which is CELPIP 9.' },
    { q: 'Which PTE Core writing score do you need for CLB 9?', options: ['79', '84', '88', '90'], a: 2, why: 'CLB 9 in writing is 88 to 89; 90 is CLB 10.' },
    { q: 'PTE Core 79 in every skill converts to:', options: ['CELPIP 9 in every skill', 'CELPIP 8 in every skill', 'CELPIP 8, 8, 9 and 8 (speaking, listening, reading, writing)', 'CELPIP 7 in every skill'], a: 2, why: '79 is CLB 8 in speaking, listening and writing and CLB 9 in reading.' },
    { q: 'What role does the PTE Core overall score play in Express Entry?', options: ['It sets your CLB level', 'None: only the four skill scores count', 'It replaces your weakest skill', 'It counts for second-language points'], a: 1, why: 'IRCC converts each skill separately; Pearson says the overall score is not used.' },
    { q: 'Which PTE Core reading score is the lowest for CLB 7?', options: ['60', '65', '68', '69'], a: 0, why: 'CLB 7 in reading covers 60 to 68.' },
    { q: 'Why does a CELPIP level convert to CLB so easily?', options: ['CELPIP uses bands like IELTS', 'From level 4 up, the CELPIP level equals the CLB level', 'CELPIP gives an overall CLB', 'IRCC averages CELPIP scores'], a: 1, why: 'CELPIP 4 to 12 match CLB 4 to 12 number for number.' },
    { q: 'Can you enter a PTE Academic result in an Express Entry profile?', options: ['Yes, it converts like PTE Core', 'Yes, with a lower score', 'No, IRCC asks for the PTE Core option', 'Only for citizenship'], a: 2, why: 'IRCC says you must take the PTE Core option.' },
  ],
  faq: [
    ['How do I convert PTE Core to CELPIP?', 'Find each PTE Core skill score in IRCC’s PTE Core table to get its CLB level, then use the CELPIP level with the same number. Do it separately for speaking, listening, reading and writing; the overall score is not used.'],
    ['What is PTE 79 in CELPIP?', 'In PTE Core, 79 in every skill converts to CELPIP 8 in speaking, listening and writing, and CELPIP 9 in reading, through IRCC’s CLB tables.'],
    ['What PTE Core score equals CLB 9?', 'At least 84 in speaking, 82 in listening, 78 in reading and 88 in writing. CLB 10 starts at 89, 89, 88 and 90.'],
    ['Is there an official PTE to CELPIP conversion chart?', 'IRCC publishes a CLB table for each test, and reading them side by side gives the conversion in this article. It is exact for Canadian immigration programs that use those tables. Outside immigration, treat it as an estimate.'],
    ['Do PTE Core and CELPIP give the same Express Entry points?', 'Yes, if they reach the same CLB level in each skill. IRCC awards points by CLB level, not by test.'],
  ],
  related: ['pte-core-canada', 'celpip-to-ielts', 'clb-levels', 'express-entry-language', 'celpip-or-ielts'],
  sources: [
    ['IRCC: Express Entry language test results and CLB conversion', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html'],
    ['IRCC: Comprehensive Ranking System criteria', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html'],
    ['IRCC: Citizenship language proof (tests accepted)', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-citizenship/become-canadian-citizen/eligibility/language-proof/step-5.html'],
    ['Pearson: PTE Core FAQs', 'https://www.pearsonpte.com/help-center/general-faqs/pte-core/'],
    ['CELPIP test results and levels', 'https://www.celpip.ca/take-celpip/test-results/'],
  ],
};
