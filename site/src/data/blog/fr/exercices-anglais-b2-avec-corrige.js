// Third design (docs/BLOG_PLAN.md). Vérifié le 19 déc. 2026 sur cambridgeenglish.org (format, résultats, préparation du
// B2 First) : Reading and Use of English 1 h 15, 7 parties, 52 questions ; Part 1 multiple-choice cloze (8), Part 2 open
// cloze (8), Part 3 word formation (8), 1 point chacune ; Part 4 key word transformations (6, jusqu'à 2 points).
// Scores : 160-179 = B2, 180-190 grade A = certificat C1, 140-159 = certificat B1. Règles de la Part 4 (deux à cinq mots,
// mot clé inchangé, forme contractée = deux mots) et orthographe exacte : handbook officiel du B2 First, déjà vérifié le
// 31 oct. 2026 pour fr/examen-b2-first-cambridge.js. Ressources Alimun relues dans site/src/data/resources/fr (quiz B2
// de dix questions, exercice B2 conditionnels de douze questions). Tous les exercices sont originaux, écrits pour cet
// article, et différents de ceux des pages it et es. Alimun n'est pas affiliée à Cambridge.
export default {
  key: 'english-b2-exercises',
  site: 'fr',
  slug: 'exercices-anglais-b2-avec-corrige',
  section: 'levels',
  course: 'English',
  published: '2026-12-19',
  updated: '2026-12-19',
  title: "Exercices d'anglais B2 avec corrigé : 48 phrases façon B2 First",
  metaTitle: "Exercices d'anglais B2 avec corrigé, façon B2 First – Alimun",
  desc: "Exercices d'anglais B2 avec corrigé expliqué en français : les quatre parties du Use of English du B2 First (FCE), conditionnels, modaux et erreurs typiques.",
  lead: "Voici 48 phrases d'anglais de niveau B2 à compléter. Les quatre premières séries suivent le format du Use of English du **B2 First** (l'ancien FCE), les trois autres travaillent des points qui piègent souvent les francophones. Le corrigé est à la fin, avec une explication en français pour chaque réponse.",
  photo: 'english-b2-exercises-fr-desk-notebook',
  sticker: { draw: 'owl', say: "Deux à cinq mots, pas six. On compte avant d'écrire." },
  facts: [
    { n: 52, unit: 'questions', text: "dans l'épreuve de Reading and Use of English du B2 First, réparties en sept parties" },
    { label: '1 h 15', text: 'pour toute cette épreuve, grammaire, vocabulaire et lecture comprises' },
    { label: '2 à 5 mots', text: 'par réponse dans les key word transformations, mot clé compris' },
    { n: 48, unit: 'phrases', text: 'dans les exercices de cette page, réparties en sept séries avec corrigé' },
  ],
  blocks: [
    { take: { title: 'La réponse courte', text: "Les séries 1 à 4 reprennent les quatre parties du Use of English du B2 First, avec le même nombre de questions : choisir le bon mot, compléter sans options, **former un mot** à partir d'un autre et reformuler une phrase avec un mot clé. Les séries 5 à 7 portent sur les conditionnels et wish, les modaux au passé et les erreurs nées de la traduction mot à mot. Ces exercices vous montrent quoi travailler, **pas la note que vous auriez** à l'examen.", draw: 'owl' } },

    { h: 'Comment sont construits ces exercices' },
    { p: "Au B2 First de Cambridge English, la grammaire et le vocabulaire se testent dans l'épreuve de **Reading and Use of English** : 1 h 15, sept parties et 52 questions. Les quatre premières parties forment le Use of English, avec 30 questions courtes ; les trois dernières sont de la compréhension écrite sur des textes longs, et nous ne les imitons pas ici." },
    { table: {
      head: ['Partie', 'Ce que vous faites'],
      rows: [
        ['Part 1, multiple-choice cloze', '8 trous, un mot à choisir parmi quatre, 1 point par trou'],
        ['Part 2, open cloze', '8 trous sans options, un seul mot par trou, 1 point par trou'],
        ['Part 3, word formation', '8 trous, un mot donné à transformer, 1 point par trou'],
        ['Part 4, key word transformations', '6 phrases à reformuler avec un mot clé, jusqu’à 2 points par phrase'],
      ],
      note: 'Source : format du B2 First, cambridgeenglish.org.',
    } },
    { p: "Les séries 1 à 4 ont le même nombre de questions que ces parties, mais **toutes les phrases sont originales** : elles ne viennent pas des documents de Cambridge. À l'examen, les trous des trois premières parties se trouvent dans un texte suivi ; ici, chaque série raconte une petite histoire, phrase par phrase." },
    { p: "Écrivez vos réponses sur une feuille, sans dictionnaire, et ne regardez le corrigé qu'une fois la série terminée. Si une réponse vous est venue « au feeling », marquez-la d'un point d'interrogation : **même si elle est juste**, c'est un point à revoir." },

    { h: 'Série 1 : choisir le bon mot' },
    { p: "Comme dans la Part 1, quatre mots vous sont proposés et un seul convient. Au B2, la différence se joue rarement sur le sens général : ce qui tranche, c'est **la préposition qui suit** ou l'expression dont le mot fait partie. L'histoire est celle de Camille, qui change de vie." },
    { table: {
      head: ['Phrase', 'Options'],
      rows: [
        ['When Camille lost her job in Lille, she decided to ___ a fresh start abroad.', 'do / make / give / put'],
        ['She had always ___ of opening her own bakery, so she moved to Edinburgh.', 'wished / hoped / wanted / dreamed'],
        ['At first, very few people were ___ of the shop, because it was in a quiet side street.', 'aware / familiar / informed / interested'],
        ['Then a journalist ___ across the bakery by chance and wrote an article about it.', 'fell / passed / came / went'],
        ['The article had a huge ___ on sales.', 'result / effect / affect / consequence'],
        ['Within a month, Camille could no longer ___ up with the orders.', 'keep / hold / stay / get'],
        ['She had to ___ on two bakers to help her.', 'make / get / carry / take'],
        ['“It was hard work,” she says, “but it was well ___ it.”', 'worthy / worth / valued / deserved'],
      ],
      note: 'Une seule option par phrase. Corrigé dans la dernière section.',
    } },

    { h: 'Série 2 : compléter sans options' },
    { p: "Comme dans la Part 2, vous trouvez vous-même **un seul mot** par trou. C'est le plus souvent un mot grammatical : préposition, pronom relatif, auxiliaire, particule ou connecteur. Lisez la phrase jusqu'au bout avant d'écrire. Cette fois, Hugo se met à courir." },
    { table: {
      head: ['Phrase', 'Trou'],
      rows: [
        ['Hugo had never run further ___ five kilometres before he moved to Manchester.', 'Un mot'],
        ['It was his colleague Priya ___ persuaded him to sign up for a half marathon.', 'Un mot'],
        ['In ___ to avoid injuries, he trained only three times a week.', 'Un mot'],
        ['He also gave ___ smoking, which was the hardest part.', 'Un mot'],
        ['The weather was ___ bad on the day of the race that some runners stayed at home.', 'Un mot'],
        ['___ of stopping when his legs began to hurt, he slowed down and kept going.', 'Un mot'],
        ['He is now looking forward ___ running a full marathon.', 'Un mot'],
        ['If it had not ___ for Priya, he would never have started.', 'Un mot'],
      ],
      note: 'Deux mots dans un trou comptent comme une erreur.',
    } },

    { figure: { photo: 'english-b2-exercises-fr-handwriting', alt: 'Une personne assise écrit à la main dans un carnet ouvert posé sur ses genoux', caption: 'Écrire la réponse à la main oblige à décider, et à soigner l’orthographe.' } },

    { h: 'Série 3 : former le mot' },
    { p: "Comme dans la Part 3, transformez le mot en majuscules pour qu'il entre dans la phrase. Demandez-vous d'abord ce que la phrase attend, **un nom, un adjectif ou un adverbe**, puis si le sens est positif ou négatif. Le français aide souvent, mais il pousse aussi à inventer des mots. L'histoire est celle d'une bibliothèque de quartier." },
    { table: {
      head: ['Phrase', 'Mot à transformer'],
      rows: [
        ['The ___ that the library would close shocked the whole neighbourhood.', 'ANNOUNCE'],
        ['Most residents found the decision completely ___ and started to protest.', 'ACCEPT'],
        ['A retired teacher wrote a very ___ letter, which changed several people’s minds.', 'PERSUADE'],
        ['___, more than two thousand people signed her petition in a week. Nobody had expected that.', 'SURPRISE'],
        ['The council had underestimated the ___ of public feeling.', 'STRONG'],
        ['For decades, the library had played a key role in the ___ of the area.', 'DEVELOP'],
        ['It is highly ___ for such a small campaign to succeed so quickly.', 'USUAL'],
        ['The building is open again, and it is popular with students and ___ alike.', 'PENSION'],
      ],
      note: 'Préfixe, suffixe, ou les deux. Une faute d’orthographe compte comme une erreur.',
    } },

    { h: 'Série 4 : reformuler avec un mot clé' },
    { p: "C'est la Part 4, celle qui demande le plus de précision. Complétez la seconde phrase pour qu'elle ait le même sens que la première, avec le mot en majuscules. Les règles sont celles de l'examen : **deux à cinq mots**, mot clé compris, sans modifier ce mot. Une forme contractée comme didn’t compte pour deux mots." },
    { table: {
      head: ['Phrase de départ et mot clé', 'Phrase à compléter'],
      rows: [
        ['I last saw Julien five years ago. **SEEN**', 'I ___ five years.'],
        ['Somebody stole my bike while I was at work. **HAD**', 'I ___ while I was at work.'],
        ['“Don’t touch the oven,” my father said to us. **NOT**', 'My father told us ___ the oven.'],
        ['I’m sure Léa forgot about the meeting. **MUST**', 'Léa ___ about the meeting.'],
        ['The film was so boring that we left before the end. **SUCH**', 'It was ___ that we left before the end.'],
        ['I would prefer to stay at home tonight. **RATHER**', 'I ___ at home tonight.'],
      ],
      note: 'Comptez vos mots avant de valider chaque réponse.',
    } },

    { h: 'Se noter honnêtement' },
    { p: "Comptez un point par bonne réponse dans les séries 1 à 3 et dans les séries 5 à 7. Dans la série 4, comptez **deux points** si toute la réponse est juste et un seul si la moitié l'est, comme à l'examen. Les séries 1 à 4 valent alors 36 points et la page entière 54." },
    { p: "Plus que le total, regardez **où se concentrent les erreurs**. Des fautes dans la série 1 signalent des collocations et des phrasal verbs à apprendre en bloc, avec leur préposition. Dans la série 2, ce sont les petits mots de grammaire ; dans la série 3, les préfixes et les suffixes. Si c'est la série 4 qui coince, revoyez le passif, le discours indirect et les modaux, car c'est là que ces structures se combinent." },

    { cta: true },

    { h: 'Série 5 : les conditionnels et wish' },
    { p: "Le français dit « si j'avais su, je serais venu », avec deux temps bien distincts, et l'anglais fait de même : **if + past perfect**, puis would have. Le piège est de glisser would juste après if. Wish suit la même logique : past simple pour regretter le présent, past perfect pour regretter le passé. Mettez le verbe à la bonne forme." },
    { table: {
      head: ['Phrase', 'Verbe'],
      rows: [
        ['If we ___ a table, we wouldn’t have waited for an hour.', 'book'],
        ['I ___ that jacket if it were cheaper, but I can’t afford it.', 'buy'],
        ['If you hadn’t stayed up so late, you ___ so tired this morning.', 'not be'],
        ['We’ll miss the start of the film unless we ___ now.', 'leave'],
        ['I wish I ___ more time to read these days.', 'have'],
        ['Paul is annoyed with me. I wish I ___ him the truth yesterday.', 'tell'],
      ],
      note: 'La troisième phrase mélange passé et présent : regardez bien this morning.',
    } },

    { h: 'Série 6 : les modaux au passé' },
    { p: "« Elle a dû partir », « tu aurais dû m'appeler », « il a pu rater son train » : là où le français conjugue devoir et pouvoir, l'anglais garde le modal tel quel et ajoute **have + participe passé**. Complétez avec le modal qui exprime l'idée indiquée et le verbe donné." },
    { table: {
      head: ['Phrase', 'Idée et verbe'],
      rows: [
        ['All the lights are off. They ___ to bed.', 'Presque certain : go'],
        ['You ___ me! I would have picked you up at the station.', 'Reproche : call'],
        ['She ___ my letter: I haven’t posted it yet.', 'Impossible : read'],
        ['I don’t know where Marc is. He ___ his train.', 'Possible : miss'],
        ['We ___ an umbrella: it didn’t rain at all.', 'Fait pour rien : take'],
        ['I ___ there by train, but I decided to drive.', 'Autre choix possible : go'],
      ],
      note: 'Parfois deux modaux conviennent ; le corrigé le précise.',
    } },

    { figure: { photo: 'english-b2-exercises-fr-coffee-desk', alt: 'Une tasse de café noir vue de dessus, à côté de carnets', caption: 'Une série par jour, corrigée avec soin, vaut mieux que la page entière d’un coup.' } },

    { h: 'Série 7 : les erreurs typiques des francophones' },
    { p: "Au B2, les erreurs de base ont disparu, mais certaines **tournures calquées sur le français** résistent, parce qu'on vous comprend quand même. Ces six phrases sont fausses. Trouvez l'erreur et réécrivez la phrase." },
    { table: {
      head: ['Phrase fausse', 'Ce qu’il faut changer'],
      rows: [
        ['I look forward to meet you next week.', 'La forme du verbe'],
        ['I am used to work under pressure.', 'La forme du verbe'],
        ['She suggested me to apply for the job.', 'La construction'],
        ['He asked me where was the station.', 'L’ordre des mots'],
        ['The news are better today.', 'L’accord'],
        ['It depends of the weather.', 'La préposition'],
      ],
      note: 'Une seule erreur par phrase.',
    } },

    { h: "Exercices d'entraînement et certification officielle" },
    { p: "Réussir ces exercices est bon signe, mais **ça ne vaut pas un certificat**. Le B2 First donne un score sur la Cambridge English Scale : de 160 à 179, vous obtenez un certificat de niveau B2 ; de 180 à 190, le grade A et un certificat de niveau C1 ; de 140 à 159, un certificat de niveau B1. Aucun pourcentage officiel ne convertit un exercice de blog en niveau, et nous n'allons pas en inventer un." },
    { p: "Pour un **vrai examen blanc**, la page de préparation de Cambridge English propose des sample tests gratuits du B2 First. Faites l'épreuve de Reading and Use of English en 1 h 15, sans pause : vous verrez tout de suite si le rythme vous convient. Notre guide du B2 First détaille les quatre épreuves et le calcul du score." },
    { p: "Pour continuer sur Alimun, les ressources gratuites proposent le **quiz d'anglais B2**, dix questions sur le passif, le discours indirect, wish, les phrasal verbs et les collocations, et un exercice de douze questions sur les conditionnels, la suite logique de la série 5. Si ces 48 phrases vous ont semblé trop difficiles, commencez par nos exercices d'anglais B1. Et pour être corrigé par quelqu'un, les cours d'Alimun se font en petits groupes avec un professeur en direct, après un test de niveau." },

    { h: 'Corrigé' },
    { p: "Voici toutes les réponses, série par série, avec une explication. Dans chaque phrase, **la réponse est surlignée** ; si d'autres sont acceptées, l'explication le précise." },

    { h3: 'Corrigé de la série 1' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['She decided to **make** a fresh start abroad.', 'Repartir de zéro : make a fresh start, avec make et non do.'],
        ['She had always **dreamed** of opening her own bakery.', 'Seul dream se construit avec of + -ing ; on dit wish for, hope for, want to.'],
        ['Very few people were **aware** of the shop.', 'Aware of ; on dit familiar with, informed about, interested in.'],
        ['Then a journalist **came** across the bakery by chance.', 'Tomber sur quelque chose par hasard : come across, jamais fall.'],
        ['The article had a huge **effect** on sales.', 'Have an effect on. Affect est en général un verbe.'],
        ['Camille could no longer **keep** up with the orders.', 'Keep up with : suivre le rythme.'],
        ['She had to **take** on two bakers to help her.', 'Take someone on : embaucher quelqu’un.'],
        ['“It was well **worth** it.”', 'Ça en valait vraiment la peine : well worth it ; worthy demanderait of.'],
      ],
    } },

    { h3: 'Corrigé de la série 2' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['Hugo had never run further **than** five kilometres.', 'Further est un comparatif : than.'],
        ['It was his colleague Priya **who** persuaded him.', 'C’est Priya qui l’a convaincu : who, ou that.'],
        ['In **order** to avoid injuries, he trained only three times a week.', 'In order to + verbe : afin de.'],
        ['He also gave **up** smoking.', 'Give up + -ing : arrêter de faire quelque chose.'],
        ['The weather was **so** bad that some runners stayed at home.', 'So + adjectif + that : si mauvais que.'],
        ['**Instead** of stopping, he slowed down and kept going.', 'Au lieu de : instead of + -ing.'],
        ['He is now looking forward **to** running a full marathon.', 'Look forward to + -ing : ici, to est une préposition.'],
        ['If it had not **been** for Priya, he would never have started.', 'Sans Priya : expression figée if it had not been for.'],
      ],
    } },

    { h3: 'Corrigé de la série 3' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['The **announcement** that the library would close shocked the whole neighbourhood.', 'Après the, il faut un nom : announcement ; announce est le verbe.'],
        ['Most residents found the decision completely **unacceptable**.', 'Adjectif négatif, avec un- : inacceptable s’écrit unacceptable.'],
        ['A retired teacher wrote a very **persuasive** letter.', 'Adjectif en -ive : persuasive, convaincant.'],
        ['**Surprisingly**, more than two thousand people signed her petition.', 'En tête de phrase, suivi d’une virgule : un adverbe.'],
        ['The council had underestimated the **strength** of public feeling.', 'Nom irrégulier de strong : strength.'],
        ['The library had played a key role in the **development** of the area.', 'Un seul p et pas de e avant -ment, contrairement à développement.'],
        ['It is highly **unusual** for such a small campaign to succeed so quickly.', 'Le sens est négatif : unusual. On dit highly unusual, pas highly usual.'],
        ['It is popular with students and **pensioners** alike.', 'Des personnes, au pluriel comme students : pensioners, les retraités.'],
      ],
    } },

    { h3: 'Corrigé de la série 4' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['I **haven’t seen Julien for** five years.', 'Cinq mots, car haven’t en vaut deux. Present perfect et for + durée.'],
        ['I **had my bike stolen** while I was at work.', 'Je me suis fait voler mon vélo : have + objet + participe passé.'],
        ['My father told us **not to touch** the oven.', 'Ordre négatif au discours indirect : tell someone not to + verbe.'],
        ['Léa **must have forgotten** about the meeting.', 'Déduction presque certaine sur le passé : must have + participe passé.'],
        ['It was **such a boring film** that we left before the end.', 'So + adjectif devient such a + adjectif + nom.'],
        ['I **would rather stay** at home tonight.', 'Would rather + verbe sans to. I’d rather stay est aussi accepté.'],
      ],
    } },

    { h3: 'Corrigé de la série 5' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['If we **had booked** a table, we wouldn’t have waited for an hour.', 'Regret sur le passé : if + past perfect, jamais would après if.'],
        ['I **would buy** that jacket if it were cheaper.', 'Situation irréelle au présent : would + verbe.'],
        ['If you hadn’t stayed up so late, you **wouldn’t be** so tired this morning.', 'Cause passée, conséquence présente : would not + be, et non would not have been.'],
        ['We’ll miss the start of the film unless we **leave** now.', 'Unless veut dire « à moins que » ; il est suivi du présent, pas de will.'],
        ['I wish I **had** more time to read these days.', 'Regret sur le présent : wish + past simple.'],
        ['I wish I **had told** him the truth yesterday.', 'Regret sur le passé : wish + past perfect.'],
      ],
    } },

    { h3: 'Corrigé de la série 6' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['They **must have gone** to bed.', 'Ils ont dû aller se coucher : déduction, must have.'],
        ['You **should have called** me!', 'Tu aurais dû m’appeler. Could have called est aussi accepté.'],
        ['She **can’t have read** my letter: I haven’t posted it yet.', 'Elle n’a pas pu la lire. Couldn’t have read est accepté, mustn’t have read ne l’est pas.'],
        ['He **might have missed** his train.', 'Il a peut-être raté son train. May have et could have sont acceptés.'],
        ['We **needn’t have taken** an umbrella.', 'Ce n’était pas la peine de le prendre, mais on l’a pris : needn’t have.'],
        ['I **could have gone** there by train, but I decided to drive.', 'J’aurais pu y aller en train : could have.'],
      ],
    } },

    { h3: 'Corrigé de la série 7' },
    { table: {
      head: ['Phrase correcte', 'Pourquoi'],
      rows: [
        ['I look forward to **meeting** you next week.', 'To est ici une préposition : elle est suivie de -ing.'],
        ['I am used to **working** under pressure.', 'Avoir l’habitude de : be used to + -ing. À ne pas confondre avec I used to work, « je travaillais autrefois ».'],
        ['She suggested **that I apply** for the job.', 'Suggest ne prend pas la personne directement. She suggested applying est aussi correct.'],
        ['He asked me where **the station was**.', 'Dans une question indirecte, l’ordre est celui d’une affirmation.'],
        ['The news **is** better today.', 'News est indénombrable : verbe au singulier, malgré le -s.'],
        ['It depends **on** the weather.', 'Dépendre de : depend on.'],
      ],
    } },

    { note: { title: 'Et maintenant ?', text: "Notez chaque erreur avec la phrase correcte en entier, pas seulement le mot. Refaites les séries ratées dans une semaine : ce que vous ratez deux fois est **votre vrai programme de révision**.", draw: 'snail' } },
  ],
  quiz: [
    { q: "Combien de questions compte l'épreuve de Reading and Use of English du B2 First ?", options: ['30', '42', '52', '60'], a: 2, why: 'Elle compte sept parties et 52 questions, en 1 h 15.' },
    { q: 'Combien de mots pouvez-vous écrire dans une key word transformation ?', options: ['Un seul', 'De deux à cinq', 'De trois à six', 'Autant que nécessaire'], a: 1, why: 'De deux à cinq mots, mot clé compris, sans modifier ce mot.' },
    { q: 'Quelle phrase est correcte ?', options: ['I look forward to meet you.', 'I look forward to meeting you.', 'I look forward meeting you.', 'I am look forward to meet you.'], a: 1, why: 'To est ici une préposition, suivie de la forme en -ing.' },
    { q: '« Tu aurais dû m’appeler » :', options: ['You must have called me.', 'You should have called me.', 'You should call me.', 'You would have called me.'], a: 1, why: 'Un reproche sur le passé : should have + participe passé.' },
    { q: 'Quelle question indirecte est correcte ?', options: ['He asked me where was the station.', 'He asked me where is the station.', 'He asked me where the station was.', 'He asked me where did the station be.'], a: 2, why: 'L’ordre est celui d’une affirmation : sujet, puis verbe.' },
    { q: 'Complétez : If we ___ a table, we wouldn’t have waited.', options: ['would have booked', 'booked', 'had booked', 'have booked'], a: 2, why: 'If + past perfect, puis would have : jamais would juste après if.' },
    { q: 'Quel score au B2 First donne un certificat de niveau B2 ?', options: ['De 122 à 139', 'De 140 à 159', 'De 160 à 179', 'De 180 à 190'], a: 2, why: 'De 160 à 179, c’est le B2 ; de 180 à 190, le grade A et un certificat C1.' },
  ],
  faq: [
    ['Ces exercices sont-ils identiques à ceux du B2 First ?', "Les séries 1 à 4 reprennent le format et le nombre de questions des quatre premières parties de Reading and Use of English, mais les phrases sont originales. Pour des exercices officiels, utilisez les sample tests gratuits de la page de préparation de Cambridge English."],
    ['Le FCE et le B2 First, c’est la même chose ?', "Oui. FCE, pour First Certificate in English, est l'ancien nom de l'examen ; Cambridge l'appelle aujourd'hui B2 First."],
    ['Combien de bonnes réponses faut-il pour avoir le B2 ?', "Ces exercices n'ont pas de seuil officiel, ils ne peuvent donc pas dire si vous réussiriez l'examen. Servez-vous-en pour savoir quoi travailler ; au B2 First, le B2 correspond à un score de 160 à 179 sur la Cambridge English Scale."],
    ["Y a-t-il d'autres exercices d'anglais B2 gratuits sur Alimun ?", "Oui. Les ressources gratuites proposent le quiz d'anglais B2, avec dix questions, et un exercice de douze questions sur les conditionnels. Chaque réponse est expliquée en français."],
  ],
  related: ['b2-first', 'english-b1-exercises', 'english-conditionals', 'phrasal-verbs', 'english-c1-level', 'english-false-friends'],
  sources: [
    ['Cambridge English, format du B2 First', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/format/'],
    ['Cambridge English, préparation et sample tests gratuits du B2 First', 'https://www.cambridgeenglish.org/exams-and-tests/first/preparation/'],
    ['Cambridge English, résultats du B2 First', 'https://www.cambridgeenglish.org/exams-and-tests/first/results/'],
    ["Alimun : quiz d'anglais B2 gratuit", 'https://alimun.com/fr/ressources/quiz-anglais-b2'],
    ["Alimun : exercice d'anglais B2, les conditionnels", 'https://alimun.com/fr/ressources/exercice-anglais-b2-conditionnels'],
  ],
};
