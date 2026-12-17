// Third design (docs/BLOG_PLAN.md). Verificato il 16 dic 2026 su cambridgeenglish.org, pagina del formato B1 Preliminary:
// Reading 45 minuti, 6 parti, 32 domande (Part 5 multiple-choice cloze, 6 spazi, scelta del vocabolo giusto; Part 6
// open cloze, 6 spazi, una parola per spazio); Writing 45 minuti, 2 parti, circa 100 parole ciascuna (email; articolo o
// storia a scelta), 20 punti per parte; Listening 30 minuti compresi 6 di trascrizione, 4 parti, 25 domande, ogni
// registrazione ascoltata due volte; Speaking 10-12 minuti per coppia, 15-17 per gruppo di tre; ogni prova vale il 25%.
// Punteggi (verificati il 18 nov 2026 per es/nivel-b1-ingles-examen.js): 140-159 sulla Cambridge English Scale = B1,
// 160-170 grado A = B2, 120-139 certificato A2. Risorse Alimun controllate nei file site/src/data/resources/it (quiz B1
// di dieci domande, esercizio B1 present perfect o past simple di dodici domande). Tutti gli esercizi sono originali,
// scritti per questo articolo; nessun item preso dai materiali Cambridge. Alimun non è affiliata a Cambridge.
export default {
  key: 'english-b1-exercises',
  site: 'it',
  slug: 'esercizi-inglese-b1-con-soluzioni',
  section: 'levels',
  course: 'English',
  published: '2026-12-16',
  updated: '2026-12-16',
  title: 'Esercizi di inglese B1 con soluzioni: 42 frasi in stile B1 Preliminary',
  metaTitle: 'Esercizi inglese B1 con soluzioni, in stile PET – Alimun',
  desc: "Esercizi di inglese B1 con soluzioni in italiano: cloze in stile B1 Preliminary (PET), tempi del passato, futuro, comparativi ed errori tipici.",
  lead: "Qui trovi 42 frasi di inglese di livello B1 da completare, costruite sulle due parti di grammatica e lessico del **B1 Preliminary** (l'ex PET) e sugli errori che noi italiani facciamo più spesso. Le soluzioni sono in fondo, ognuna con una spiegazione in italiano, così puoi correggerti da solo.",
  photo: 'english-b1-exercises-it-open-notebook',
  sticker: { draw: 'parrot', say: 'Scrivi, poi controlla. Mai il contrario.' },
  facts: [
    { n: 32, unit: 'domande', text: 'nella prova di Reading del B1 Preliminary, divise in sei parti in 45 minuti' },
    { n: 6, unit: 'spazi', text: 'in ciascuno dei due cloze della prova, uno a scelta multipla e uno aperto' },
    { label: '140-159', text: 'il punteggio sulla Cambridge English Scale che corrisponde al B1' },
    { n: 42, unit: 'frasi', text: 'negli esercizi di questa pagina, divise in sette serie con soluzioni' },
  ],
  blocks: [
    { take: { title: 'La risposta breve', text: "Le prime due serie imitano le due parti del Reading del B1 Preliminary che misurano grammatica e lessico: un **cloze a scelta multipla** e un cloze aperto, sei spazi ciascuno. Le altre cinque allenano i punti del B1 dove gli italiani sbagliano di più: past simple e past continuous, il futuro, comparativi, verbi seguiti da -ing o da to, e gli errori che nascono dalla traduzione parola per parola. Sono esercizi di pratica: ti dicono su cosa lavorare, **non che voto prenderesti** all'esame.", draw: 'owl' } },

    { h: 'Come sono fatti questi esercizi' },
    { p: "Il B1 Preliminary di Cambridge English ha quattro prove: Reading e Writing da 45 minuti ciascuna, Listening da 30 minuti e Speaking, che si fa in coppia e dura dai 10 ai 12 minuti. Ogni prova vale un quarto del risultato. Il Reading ha **sei parti e 32 domande**, e due di queste parti sono esercizi su un testo breve con spazi: nella Part 5 scegli la parola giusta fra quattro, nella Part 6 scrivi tu una sola parola per spazio." },
    { p: "Le serie 1 e 2 seguono queste due parti, con lo stesso numero di spazi, ma **tutte le frasi sono originali**: le abbiamo scritte per questa pagina, non le abbiamo prese dai materiali Cambridge. Le serie dalla 3 alla 7 non copiano una parte dell'esame: allenano le strutture che servono ovunque, nel Reading come nella Writing, dove scrivi un'email e poi un articolo o una storia, sempre di circa 100 parole." },
    { p: "Il metodo è semplice. Scrivi le risposte su un foglio, senza dizionario e senza guardare le soluzioni, e correggi solo quando hai finito tutta la serie. Se una risposta ti è venuta “a sensazione”, segnala con un punto interrogativo: **anche se è giusta**, è una cosa da ripassare." },

    { h: 'Serie 1: cloze a scelta multipla' },
    { p: "Nella Part 5 del B1 Preliminary leggi un testo breve e scegli fra quattro parole quella che completa ogni spazio. Spesso tutte e quattro hanno un significato simile: a decidere è **la parola che viene subito dopo**, o l'espressione fissa in cui lo spazio si trova. Le sei frasi qui sotto raccontano il primo giorno di Marco in un nuovo lavoro." },
    { table: {
      head: ['Frase', 'Opzioni'],
      rows: [
        ['On his first day, Marco ___ the bus to work for the first time.', 'took / did / made / went'],
        ['He was nervous, but his new boss ___ him feel welcome.', 'let / made / did / gave'],
        ['She showed him where to ___ his coat and bag.', 'stay / put / set / lay'],
        ['At lunch, Marco ___ to a colleague about football.', 'said / told / talked / spoke about'],
        ['In the afternoon he ___ a mistake with a customer’s order.', 'did / had / made / got'],
        ['Luckily, nobody was angry and he went home in a good ___.', 'mood / smile / feeling / mind'],
      ],
      note: 'Scegli una sola opzione per frase. Soluzioni nella sezione finale.',
    } },

    { h: 'Serie 2: cloze aperto' },
    { p: "Nella Part 6 non ci sono opzioni: completi ogni spazio con **una sola parola**. Quasi sempre è una parola piccola, come una preposizione, un pronome, un articolo, un ausiliare o un connettivo. Leggi tutta la frase prima di scrivere, perché la parola giusta dipende spesso da quello che viene dopo." },
    { table: {
      head: ['Frase', 'Spazio'],
      rows: [
        ['I’m not very good ___ cooking, but I like trying new recipes.', 'Una parola'],
        ['There ___ a lot of people at the concert last night.', 'Una parola'],
        ['My sister is two years older ___ me.', 'Una parola'],
        ['Have you finished your homework ___?', 'Una parola'],
        ['We waited ___ the bus for almost half an hour.', 'Una parola'],
        ['This is the restaurant ___ we had dinner on my birthday.', 'Una parola'],
      ],
      note: 'Una sola parola per spazio.',
    } },

    { figure: { photo: 'english-b1-exercises-it-pencil-paper', alt: 'Una penna su un blocchetto azzurro, accanto a una tazza di caffè e a un tablet', caption: 'Al B1 la differenza la fanno le parole piccole: preposizioni, ausiliari, connettivi.' } },

    { h: 'Serie 3: past simple o past continuous' },
    { p: "In italiano distinguiamo “ho mangiato” da “stavo mangiando”, e in inglese succede la stessa cosa con past simple e past continuous. Il past continuous descrive **un'azione in corso** in un momento del passato, spesso interrotta da un'altra azione al past simple. Metti il verbo tra parentesi nella forma giusta." },
    { table: {
      head: ['Frase', 'Verbo'],
      rows: [
        ['I ___ a shower when the doorbell rang.', 'have'],
        ['We ___ in Turin from 2015 to 2018.', 'live'],
        ['What ___ you ___ at ten o’clock last night?', 'do'],
        ['She ___ her phone while she was running for the train.', 'drop'],
        ['It ___ when we left the cinema, so we took a taxi.', 'rain'],
        ['Yesterday I ___ up at seven and ___ to work.', 'get / walk'],
      ],
      note: 'Il past continuous si forma con was o were + verbo in -ing.',
    } },

    { h: 'Serie 4: il futuro' },
    { p: "Per parlare del futuro l'italiano usa spesso il presente: “domani vado al mare”. L'inglese ha più scelte. **Going to** si usa per un'intenzione già decisa o una previsione basata su quello che vedi, il present continuous per un appuntamento fissato, e will per una decisione presa in quel momento, una promessa o una previsione generica. Completa con la forma più naturale." },
    { table: {
      head: ['Frase', 'Verbo'],
      rows: [
        ['Look at those dark clouds! It ___.', 'rain'],
        ['I ___ the dentist at 4 pm tomorrow. It’s in my diary.', 'see'],
        ['The phone is ringing. Don’t worry, I ___ it.', 'answer'],
        ['We ___ a new car next year. We’ve already started saving.', 'buy'],
        ['I promise I ___ anyone your secret.', 'not tell'],
        ['Our train ___ at 8.15, so we need to leave early.', 'leave'],
      ],
      note: 'In qualche frase sono possibili due forme: nelle soluzioni trovi quella più naturale.',
    } },

    { h: 'Come darti un punteggio onesto' },
    { p: "Conta **un punto per ogni risposta giusta**. Le prime due serie valgono 12 punti in tutto, come le due parti dell'esame da cui nascono, e l'intera pagina ne vale 42. Un errore di ortografia vale zero, perché nella Part 6 dell'esame la parola deve essere scritta correttamente; due parole in uno spazio dove ne serve una valgono zero anche se il senso è giusto." },
    { p: "Più del totale, guarda **dove si concentrano gli errori**. Se sbagli la serie 1, ti mancano le collocazioni, cioè le parole che stanno insieme, come make a mistake o take the bus: impara le parole a coppie, non da sole. Se cadi nella serie 2, ripassa preposizioni e pronomi relativi. Se le serie 3 e 4 ti sembrano un indovinello, il problema è la scelta del tempo verbale, ed è lì che conviene lavorare per primo." },

    { cta: true },

    { h: 'Serie 5: comparativi e superlativi' },
    { p: "Gli aggettivi corti formano il comparativo con -er e il superlativo con the -est, quelli lunghi con more e the most. Gli errori più comuni sono **mettere tutte e due le forme insieme**, come more bigger, e dimenticare gli irregolari. Completa con la forma giusta dell'aggettivo tra parentesi." },
    { table: {
      head: ['Frase', 'Aggettivo'],
      rows: [
        ['Milan is ___ than Bologna.', 'big'],
        ['This is the ___ day of the year.', 'hot'],
        ['My new job is ___ than my old one.', 'interesting'],
        ['The weather today is ___ than yesterday.', 'bad'],
        ['She is the ___ student in the class.', 'good'],
        ['The test was ___ than I expected.', 'easy'],
      ],
      note: 'Attenzione alle consonanti doppie e alla y che diventa i.',
    } },

    { h: 'Serie 6: verbo + -ing o verbo + to' },
    { p: "Dopo alcuni verbi inglesi il secondo verbo va in -ing, dopo altri va con to, e l'italiano non aiuta, perché usa sempre l'infinito. Non c'è una regola che li copra tutti: **vanno imparati a coppie**, verbo più forma. Completa con la forma giusta del verbo tra parentesi." },
    { table: {
      head: ['Frase', 'Verbo'],
      rows: [
        ['I enjoy ___ in the mountains at the weekend.', 'walk'],
        ['We decided ___ the train instead of the car.', 'take'],
        ['Would you mind ___ the window? It’s cold.', 'close'],
        ['He promised ___ me with my homework.', 'help'],
        ['I’ve finished ___ the report, so I can go home.', 'write'],
        ['They want ___ a house near the sea.', 'buy'],
      ],
      note: 'Enjoy, mind e finish vogliono -ing; decide, promise e want vogliono to.',
    } },

    { figure: { photo: 'english-b1-exercises-it-coffee-cup', alt: 'Una tazza bianca su un tavolo chiaro, con una penna rosa accanto', caption: 'Dieci minuti al giorno valgono più di due ore la domenica.' } },

    { h: 'Serie 7: gli errori tipici degli italiani' },
    { p: "Queste frasi sono tutte sbagliate, e sbagliate in un modo molto italiano: **traducono parola per parola**. Trova l'errore e riscrivi la frase corretta. Se ti sembrano giuste, è proprio per questo che vale la pena farle." },
    { table: {
      head: ['Frase sbagliata', 'Cosa cambiare'],
      rows: [
        ['I have 25 years.', 'Il verbo'],
        ['Can you explain me the rules?', 'L’ordine o una preposizione'],
        ['The people is very friendly here.', 'Il verbo'],
        ['I need some informations about the course.', 'Il nome'],
        ['We made a lot of photos on holiday.', 'Il verbo'],
        ['I am agree with you.', 'Il verbo'],
      ],
      note: 'In ogni frase c’è un solo errore.',
    } },

    { h: 'Esercizi di pratica e certificato ufficiale' },
    { p: "Andare bene in questi esercizi è un buon segnale, ma **non equivale a un certificato**. Il B1 Preliminary dà un punteggio sulla Cambridge English Scale: da 140 a 159 corrisponde al B1, da 160 a 170 vale il grado A e un certificato di livello B2, da 120 a 139 un certificato A2. È quel risultato, rilasciato da un ente riconosciuto, che scuole, università e bandi accettano." },
    { p: "Una pagina di esercizi allena grammatica e lessico. Il Reading del B1 Preliminary ha altre quattro parti di comprensione, e Listening, Writing e Speaking chiedono abilità che non si misurano completando frasi. Per una **simulazione vera**, la pagina di preparazione di Cambridge English offre sample test gratuiti: falli rispettando i tempi, 45 minuti per il Reading, e vedrai subito se il ritmo ti basta." },
    { p: "Per continuare a esercitarti, nelle risorse gratuite di Alimun trovi il **quiz di inglese B1**, con dieci domande su tempi verbali, preposizioni e vocabolario, e un esercizio di dodici frasi su present perfect e past simple, il passo successivo dopo la serie 3. E se vuoi qualcuno che ti corregga, nei corsi di Alimun studi in piccoli gruppi con un insegnante dal vivo, dopo un test di livello iniziale." },

    { h: 'Soluzioni' },
    { p: "Ecco tutte le risposte, serie per serie, con una frase di spiegazione. In ogni frase **la risposta è evidenziata**; dove ne sono accettabili altre, lo trovi scritto nella spiegazione." },

    { h3: 'Soluzioni della serie 1' },
    { table: {
      head: ['Frase completa', 'Perché'],
      rows: [
        ['Marco **took** the bus to work for the first time.', 'I mezzi di trasporto si “prendono” con take: take the bus, take the train.'],
        ['His new boss **made** him feel welcome.', 'Make + persona + verbo senza to significa far sentire o far fare qualcosa; let vuol dire permettere.'],
        ['She showed him where to **put** his coat and bag.', 'Put è il verbo generico per mettere qualcosa in un posto.'],
        ['Marco **talked** to a colleague about football.', 'Talk to someone about something; say e tell non reggono to + about in questo modo.'],
        ['He **made** a mistake with a customer’s order.', 'Gli errori si “fanno” con make: make a mistake, mai do a mistake.'],
        ['He went home in a good **mood**.', 'Essere di buon umore si dice be in a good mood; smile, feeling e mind non formano questa espressione.'],
      ],
    } },

    { h3: 'Soluzioni della serie 2' },
    { table: {
      head: ['Frase completa', 'Perché'],
      rows: [
        ['I’m not very good **at** cooking.', 'Si dice good at something, e dopo una preposizione il verbo va in -ing.'],
        ['There **were** a lot of people at the concert.', 'People è plurale e la frase è al passato: there were.'],
        ['My sister is two years older **than** me.', 'Il secondo termine di paragone si introduce con than.'],
        ['Have you finished your homework **yet**?', 'Yet va alla fine delle domande e delle frasi negative con il present perfect.'],
        ['We waited **for** the bus for almost half an hour.', 'Wait regge for: wait for someone o something.'],
        ['This is the restaurant **where** we had dinner.', 'Where è il relativo di luogo: the restaurant where we had dinner, il ristorante dove abbiamo cenato.'],
      ],
    } },

    { h3: 'Soluzioni della serie 3' },
    { table: {
      head: ['Frase completa', 'Perché'],
      rows: [
        ['I **was having** a shower when the doorbell rang.', 'Azione in corso interrotta da un’altra: past continuous, poi past simple.'],
        ['We **lived** in Turin from 2015 to 2018.', 'Un periodo chiuso con un inizio e una fine vuole il past simple.'],
        ['What **were** you **doing** at ten o’clock last night?', 'Si chiede cosa era in corso in un momento preciso: past continuous.'],
        ['She **dropped** her phone while she was running for the train.', 'L’azione breve che interrompe va al past simple.'],
        ['It **was raining** when we left the cinema.', 'La pioggia era lo sfondo in corso quando siamo usciti.'],
        ['Yesterday I **got** up at seven and **walked** to work.', 'Azioni in sequenza, una dopo l’altra: past simple. Get è irregolare: got.'],
      ],
    } },

    { h3: 'Soluzioni della serie 4' },
    { table: {
      head: ['Frase completa', 'Perché'],
      rows: [
        ['Look at those dark clouds! It**’s going to rain**.', 'Previsione basata su quello che vedi adesso: going to.'],
        ['I**’m seeing** the dentist at 4 pm tomorrow.', 'Appuntamento fissato: present continuous; accettabile anche I’m going to see.'],
        ['Don’t worry, I**’ll answer** it.', 'Decisione presa nel momento in cui parli: will.'],
        ['We**’re going to buy** a new car next year.', 'Intenzione già decisa, con i risparmi già cominciati: going to.'],
        ['I promise I **won’t tell** anyone your secret.', 'Le promesse vogliono will; won’t è la forma negativa.'],
        ['Our train **leaves** at 8.15.', 'Per orari e programmi fissi si usa il present simple.'],
      ],
    } },

    { h3: 'Soluzioni della serie 5' },
    { table: {
      head: ['Frase completa', 'Perché'],
      rows: [
        ['Milan is **bigger** than Bologna.', 'Big è corto e finisce con consonante-vocale-consonante, quindi la g raddoppia.'],
        ['This is the **hottest** day of the year.', 'Superlativo di hot, con la t doppia.'],
        ['My new job is **more interesting** than my old one.', 'Gli aggettivi lunghi vogliono more, senza -er.'],
        ['The weather today is **worse** than yesterday.', 'Bad è irregolare: bad, worse, the worst.'],
        ['She is the **best** student in the class.', 'Good è irregolare: good, better, the best.'],
        ['The test was **easier** than I expected.', 'Negli aggettivi in -y la y diventa i: easy, easier.'],
      ],
    } },

    { h3: 'Soluzioni della serie 6' },
    { table: {
      head: ['Frase completa', 'Perché'],
      rows: [
        ['I enjoy **walking** in the mountains.', 'Enjoy vuole sempre il verbo in -ing.'],
        ['We decided **to take** the train.', 'Decide vuole to + verbo.'],
        ['Would you mind **closing** the window?', 'Mind vuole -ing: è il modo cortese di chiedere un favore.'],
        ['He promised **to help** me with my homework.', 'Promise vuole to + verbo.'],
        ['I’ve finished **writing** the report.', 'Finish vuole -ing.'],
        ['They want **to buy** a house near the sea.', 'Want vuole to + verbo, mai want buying.'],
      ],
    } },

    { h3: 'Soluzioni della serie 7' },
    { table: {
      head: ['Frase corretta', 'Perché'],
      rows: [
        ['I **am** 25 years old.', 'L’età si dice con be, non con have: I am 25, oppure I am 25 years old.'],
        ['Can you explain the rules **to me**?', 'Explain non regge la persona direttamente: explain something to someone.'],
        ['The people **are** very friendly here.', 'People è plurale e vuole are.'],
        ['I need some **information** about the course.', 'Information non ha plurale: some information, a piece of information.'],
        ['We **took** a lot of photos on holiday.', 'Le foto si “prendono”: take a photo, non make.'],
        ['I **agree** with you.', 'Agree è un verbo, non un aggettivo: niente am davanti.'],
      ],
    } },

    { note: { title: 'E adesso?', text: "Rifai gli esercizi fra una settimana senza guardare le soluzioni. Le frasi che sbagli due volte sono **la tua lista di ripasso** più utile.", draw: 'snail' } },
  ],
  quiz: [
    { q: 'Quante domande ha la prova di Reading del B1 Preliminary?', options: ['25', '32', '42', '52'], a: 1, why: 'Il Reading ha sei parti e 32 domande in 45 minuti.' },
    { q: 'Nella Part 6 del Reading quante parole scrivi in ogni spazio?', options: ['Una', 'Da una a tre', 'Da due a cinque', 'Quante ne servono'], a: 0, why: 'La Part 6 è un cloze aperto con una parola per spazio.' },
    { q: 'Quale frase è corretta?', options: ['I have 25 years.', 'I am 25 years.', 'I am 25 years old.', 'I have 25 years old.'], a: 2, why: 'L’età si dice con be: I am 25 years old, oppure I am 25.' },
    { q: 'Look at those clouds! It ___.', options: ['will rain', 'is going to rain', 'rains', 'is raining tomorrow'], a: 1, why: 'Per una previsione basata su quello che vedi si usa going to.' },
    { q: 'Quale verbo vuole il verbo successivo in -ing?', options: ['want', 'decide', 'enjoy', 'promise'], a: 2, why: 'Enjoy vuole -ing; want, decide e promise vogliono to.' },
    { q: 'Qual è il comparativo di bad?', options: ['badder', 'more bad', 'worse', 'worst'], a: 2, why: 'Bad è irregolare: bad, worse, the worst.' },
    { q: 'Che punteggio sulla Cambridge English Scale corrisponde al B1 nel B1 Preliminary?', options: ['100-119', '120-139', '140-159', '160-170'], a: 2, why: 'Da 140 a 159 è B1; da 160 a 170 si ottiene il grado A con certificato B2.' },
  ],
  faq: [
    ['Questi esercizi sono uguali a quelli del B1 Preliminary?', "Le serie 1 e 2 seguono la struttura delle parti 5 e 6 del Reading, con sei spazi ciascuna, ma le frasi sono originali. Per gli esercizi ufficiali usa i sample test gratuiti che Cambridge English pubblica nella pagina di preparazione all'esame."],
    ['Il PET e il B1 Preliminary sono la stessa cosa?', "Sì. PET è il vecchio nome dell'esame, Preliminary English Test; oggi Cambridge lo chiama B1 Preliminary."],
    ['Quanti punti devo fare per essere sicuro di avere il B1?', "Questi esercizi non hanno una soglia ufficiale, quindi non possono dirti se supereresti l'esame. Usali per capire su cosa lavorare; il livello certificato te lo dà solo un esame ufficiale, dove il B1 corrisponde a 140-159 sulla Cambridge English Scale."],
    ['Ci sono altri esercizi di inglese B1 gratuiti su Alimun?', "Sì. Nelle risorse gratuite trovi il quiz di inglese B1, con dieci domande, e un esercizio di dodici frasi su present perfect e past simple. Ogni risposta ha una spiegazione in italiano."],
  ],
  related: ['english-b2-exercises', 'present-perfect', 'cefr-english', 'english-false-friends', 'in-on-at', 'english-b2-level'],
  sources: [
    ["Cambridge English, formato dell'esame B1 Preliminary", 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/preliminary/format/'],
    ['Cambridge English, preparazione e sample test gratuiti del B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/preliminary/preparation/'],
    ['Cambridge English, risultati del B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/preliminary/results/'],
    ['Alimun: quiz di inglese B1 gratuito', 'https://alimun.com/it/risorse/quiz-inglese-b1'],
    ['Alimun: esercizio di inglese B1, present perfect o past simple', 'https://alimun.com/it/risorse/esercizio-inglese-b1-present-perfect-past-simple'],
  ],
};
