// Third design (docs/BLOG_PLAN.md). Vérifié le 16 déc. 2026 sur cambridgeenglish.org, page du format du B1 Preliminary :
// Reading 45 minutes, 6 parties, 32 questions (Part 5 multiple-choice cloze, 6 trous ; Part 6 open cloze, 6 trous, un mot
// par trou) ; Writing 45 minutes, 2 parties d'environ 100 mots (email ; article ou histoire au choix) ; Listening
// 30 minutes dont 6 de report, 4 parties, 25 questions, chaque enregistrement entendu deux fois ; Speaking 10-12 minutes
// par paire ; chaque épreuve compte pour 25 %. Scores (vérifiés le 18 nov. 2026 pour es/nivel-b1-ingles-examen.js) :
// 140-159 sur la Cambridge English Scale = B1, 160-170 grade A = certificat B2, 120-139 certificat A2. Ressources Alimun
// relues dans site/src/data/resources/fr (quiz B1 de dix questions, exercice B1 present perfect ou past simple de douze
// phrases). Tous les exercices sont originaux, écrits pour cet article ; aucun item ne vient des documents Cambridge.
// Alimun n'est pas affiliée à Cambridge.
export default {
  key: 'english-b1-exercises',
  site: 'fr',
  slug: 'exercices-anglais-b1-avec-corrige',
  section: 'levels',
  course: 'English',
  published: '2026-12-16',
  updated: '2026-12-16',
  title: "Exercices d'anglais B1 avec corrigé : 42 phrases façon B1 Preliminary",
  metaTitle: "Exercices d'anglais B1 avec corrigé, façon PET – Alimun",
  desc: "Exercices d'anglais B1 avec corrigé expliqué en français : textes à trous façon B1 Preliminary (PET), for, since et ago, futur, questions et erreurs typiques.",
  lead: "Voici 42 phrases d'anglais de niveau B1 à compléter, construites sur les deux parties de grammaire et de vocabulaire du **B1 Preliminary** (l'ancien PET) et sur les erreurs que les francophones font le plus souvent. Le corrigé est à la fin, avec une explication en français pour chaque réponse, pour vous corriger seul.",
  photo: 'english-b1-exercises-fr-notebook-plant',
  sticker: { draw: 'parrot', say: "D'abord on écrit. Ensuite on regarde le corrigé." },
  facts: [
    { n: 32, unit: 'questions', text: "dans l'épreuve de Reading du B1 Preliminary, réparties en six parties et 45 minutes" },
    { n: 6, unit: 'trous', text: "dans chacun des deux textes à trous de l'épreuve, l'un à choix multiple, l'autre ouvert" },
    { label: '140-159', text: 'le score sur la Cambridge English Scale qui correspond au B1' },
    { n: 42, unit: 'phrases', text: 'dans les exercices de cette page, réparties en sept séries avec corrigé' },
  ],
  blocks: [
    { take: { title: 'La réponse courte', text: "Les deux premières séries reprennent les deux parties du Reading du B1 Preliminary qui testent la grammaire et le vocabulaire : un **texte à trous à choix multiple** et un texte à trous ouvert, six trous chacun. Les cinq autres travaillent les points du B1 où les francophones se trompent le plus : for, since et ago, le futur, la formation des questions, les comparatifs et les erreurs nées de la traduction mot à mot. Ce sont des exercices d'entraînement : ils vous montrent quoi travailler, **pas la note que vous auriez** à l'examen.", draw: 'owl' } },

    { h: 'Comment sont construits ces exercices' },
    { p: "Le B1 Preliminary de Cambridge English comporte quatre épreuves : Reading et Writing de 45 minutes chacune, Listening d'environ 30 minutes et Speaking, qui se passe à deux et dure de 10 à 12 minutes. Chaque épreuve compte pour un quart du résultat. Le Reading a **six parties et 32 questions**, dont deux sont des textes courts à trous : dans la Part 5, vous choisissez le bon mot parmi quatre ; dans la Part 6, vous écrivez vous-même un seul mot par trou." },
    { p: "Les séries 1 et 2 suivent ces deux parties, avec le même nombre de trous, mais **toutes les phrases sont originales** : nous les avons écrites pour cette page, elles ne viennent pas des documents de Cambridge. Les séries 3 à 7 ne copient pas une partie de l'examen ; elles entraînent des structures utiles partout, y compris au Writing, où vous écrivez un email puis un article ou une histoire, d'environ 100 mots chacun." },
    { p: "La méthode est simple. Écrivez vos réponses sur une feuille, sans dictionnaire et sans regarder le corrigé, et ne corrigez qu'une fois la série terminée. Si une réponse vous est venue « au feeling », marquez-la d'un point d'interrogation : **même si elle est juste**, c'est un point à revoir." },

    { h: 'Série 1 : texte à trous à choix multiple' },
    { p: "Dans la Part 5 du B1 Preliminary, vous lisez un texte court et choisissez parmi quatre mots celui qui complète chaque trou. Souvent, les quatre ont un sens proche : ce qui tranche, c'est **le mot qui suit le trou** ou l'expression figée dont il fait partie. Les six phrases racontent le déménagement de Thomas." },
    { table: {
      head: ['Phrase', 'Options'],
      rows: [
        ['Last month, Thomas ___ to a new flat in Lyon.', 'moved / changed / went / removed'],
        ['His friends came to ___ him carry the boxes.', 'help / support / assist to / serve'],
        ['It ___ them the whole day to empty the van.', 'needed / took / spent / lasted'],
        ['The flat is small, but it has a lovely ___ of the river.', 'sight / look / view / scene'],
        ['His new neighbours ___ him to dinner on Sunday.', 'called / proposed / invited / asked for'],
        ['Thomas says he has never ___ so happy in a home.', 'felt / had / got / made'],
      ],
      note: 'Une seule option par phrase. Corrigé dans la dernière section.',
    } },

    { h: 'Série 2 : texte à trous ouvert' },
    { p: "Dans la Part 6, il n'y a pas d'options : vous complétez chaque trou avec **un seul mot**. C'est presque toujours un petit mot, comme une préposition, un pronom, un article, un auxiliaire ou un connecteur. Lisez la phrase entière avant d'écrire, car le bon mot dépend souvent de ce qui suit." },
    { table: {
      head: ['Phrase', 'Trou'],
      rows: [
        ['What ___ you do last weekend?', 'Un mot'],
        ['I usually go to work ___ bike.', 'Un mot'],
        ['There isn’t ___ milk left in the fridge.', 'Un mot'],
        ['She speaks English much better ___ I do.', 'Un mot'],
        ['I’ve lost my keys. Have you seen ___?', 'Un mot'],
        ['___ it was late, we decided to walk home.', 'Un mot'],
      ],
      note: 'Un seul mot par trou.',
    } },

    { figure: { photo: 'english-b1-exercises-fr-pen-sheet', alt: 'Une feuille avec quelques mots écrits à la main, à côté d’un ordinateur portable', caption: 'Au B1, ce sont les petits mots qui font la différence : prépositions, auxiliaires, connecteurs.' } },

    { h: 'Série 3 : for, since ou ago' },
    { p: "Le français dit « depuis » aussi bien pour une durée que pour un point de départ, et « il y a » pour un moment passé. L'anglais sépare les trois : **for** avec une durée, **since** avec un point de départ, **ago** après une durée pour dire « il y a ». Avec for et since, le verbe passe en général au present perfect. Complétez avec for, since ou ago." },
    { table: {
      head: ['Phrase', 'Trou'],
      rows: [
        ['I’ve known Julie ___ we were at school.', 'for / since / ago'],
        ['We moved to Nantes three years ___.', 'for / since / ago'],
        ['He has worked in this shop ___ six months.', 'for / since / ago'],
        ['It hasn’t rained ___ last Tuesday.', 'for / since / ago'],
        ['I saw that film a long time ___.', 'for / since / ago'],
        ['They’ve been married ___ 2010.', 'for / since / ago'],
      ],
      note: 'Ago se place après la durée : two days ago.',
    } },

    { h: 'Série 4 : le futur' },
    { p: "Le français a un futur simple et un futur proche, mais l'anglais découpe autrement. **Going to** sert pour une intention déjà décidée ou une prévision fondée sur ce qu'on voit, le present continuous pour un rendez-vous fixé, will pour une décision prise sur le moment, une promesse ou une prévision générale. Complétez avec la forme la plus naturelle." },
    { table: {
      head: ['Phrase', 'Verbe'],
      rows: [
        ['I’ve bought the paint. I ___ the kitchen this weekend.', 'paint'],
        ['A: “There’s no bread.” B: “Oh, I ___ some.”', 'buy'],
        ['We ___ our grandparents on Sunday. They’re expecting us.', 'visit'],
        ['Don’t worry, I ___ late again.', 'not be'],
        ['Look at the score! Our team ___.', 'win'],
        ['The museum ___ at 6 pm on Fridays.', 'close'],
      ],
      note: 'Parfois deux formes sont possibles ; le corrigé donne la plus naturelle.',
    } },

    { h: 'Se noter honnêtement' },
    { p: "Comptez **un point par bonne réponse**. Les deux premières séries valent 12 points en tout, comme les deux parties de l'examen dont elles s'inspirent, et la page entière en vaut 42. Une faute d'orthographe vaut zéro, car à la Part 6 de l'examen le mot doit être bien écrit ; deux mots là où il en faut un valent zéro, même si le sens est bon." },
    { p: "Plus que le total, regardez **où se concentrent les erreurs**. Si vous ratez la série 1, ce sont les collocations qui manquent, ces mots qui vont ensemble comme take time ou a view of : apprenez-les par paires, pas isolés. Si la série 2 vous pose problème, revoyez les prépositions et les pronoms. Et si les séries 3 et 4 ressemblent à un tirage au sort, c'est le choix du temps qui coince, et c'est par là qu'il faut commencer." },

    { cta: true },

    { h: 'Série 5 : poser une question' },
    { p: "En français, on peut poser une question avec la seule intonation : « Tu aimes le café ? ». En anglais, il faut presque toujours **un auxiliaire avant le sujet** : do, does, did, ou be, have, can quand ils sont déjà là. Remettez la question dans le bon ordre, avec l'auxiliaire qui manque." },
    { table: {
      head: ['Question à corriger', 'Indice'],
      rows: [
        ['You like coffee?', 'Présent, you'],
        ['Where she works?', 'Présent, she'],
        ['What time the film started?', 'Passé'],
        ['Why you are late?', 'Avec be'],
        ['How long you have lived here?', 'Present perfect'],
        ['Who did call you?', 'Question sur le sujet'],
      ],
      note: 'La dernière est un piège : quand on demande qui fait l’action, pas d’auxiliaire.',
    } },

    { h: 'Série 6 : comparatifs et superlatifs' },
    { p: "Les adjectifs courts prennent -er et the -est, les longs more et the most. L'erreur française la plus fréquente est de mettre **more devant un adjectif court**, comme more tall, calqué sur « plus grand ». Complétez avec la forme correcte de l'adjectif entre parenthèses." },
    { table: {
      head: ['Phrase', 'Adjectif'],
      rows: [
        ['My brother is ___ than me.', 'tall'],
        ['This is the ___ restaurant in town.', 'expensive'],
        ['Today is ___ than yesterday.', 'cold'],
        ['His English is ___ than mine.', 'good'],
        ['It was the ___ exam of the year.', 'difficult'],
        ['The train is ___ than the bus.', 'fast'],
      ],
      note: 'Good et bad sont irréguliers.',
    } },

    { figure: { photo: 'english-b1-exercises-fr-morning-coffee', alt: 'Une tasse de café entourée de feuilles d’automne et de baies rouges', caption: 'Dix minutes par jour valent mieux que deux heures le dimanche.' } },

    { h: 'Série 7 : les erreurs typiques des francophones' },
    { p: "Ces phrases sont toutes fausses, et fausses d'une façon très française : elles **traduisent mot à mot**. Trouvez l'erreur et réécrivez la phrase correcte. Si elles vous semblent justes, c'est justement pour ça qu'il faut les faire." },
    { table: {
      head: ['Phrase fausse', 'Ce qu’il faut changer'],
      rows: [
        ['I am agree with you.', 'Le verbe'],
        ['I have 20 years.', 'Le verbe'],
        ['I live here since three years.', 'Le temps et la préposition'],
        ['She explained me the problem.', 'La construction'],
        ['We have a lot of homeworks.', 'Le nom'],
        ['Yesterday I have seen a great film.', 'Le temps'],
      ],
      note: 'Une seule erreur par phrase, sauf la troisième.',
    } },

    { h: "Exercices d'entraînement et certification officielle" },
    { p: "Réussir ces exercices est bon signe, mais **ça ne vaut pas un certificat**. Le B1 Preliminary donne un score sur la Cambridge English Scale : de 140 à 159, c'est le B1 ; de 160 à 170, le grade A et un certificat de niveau B2 ; de 120 à 139, un certificat A2. C'est ce résultat, délivré par un organisme reconnu, que les écoles, les universités et les employeurs acceptent." },
    { p: "Une page d'exercices entraîne la grammaire et le vocabulaire. Le Reading du B1 Preliminary a quatre autres parties de compréhension, et Listening, Writing et Speaking demandent des compétences qu'on ne mesure pas en complétant des phrases. Pour un **vrai examen blanc**, la page de préparation de Cambridge English propose des sample tests gratuits : faites-les en respectant le temps, 45 minutes pour le Reading, et vous verrez tout de suite si le rythme vous suffit." },
    { p: "Pour continuer à vous entraîner, les ressources gratuites d'Alimun proposent le **quiz d'anglais B1**, dix questions sur les temps, les prépositions et le vocabulaire, et un exercice de douze phrases sur le present perfect et le past simple, la suite logique de la série 3. Et si vous voulez être corrigé par quelqu'un, les cours d'Alimun se font en petits groupes avec un professeur en direct, après un test de niveau." },

    { h: 'Corrigé' },
    { p: "Voici toutes les réponses, série par série, avec une phrase d'explication. Dans chaque phrase, **la réponse est surlignée** ; si d'autres sont acceptées, l'explication le précise." },

    { h3: 'Corrigé de la série 1' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['Last month, Thomas **moved** to a new flat in Lyon.', 'Déménager se dit move ; remove veut dire enlever.'],
        ['His friends came to **help** him carry the boxes.', 'Help + personne + verbe, avec ou sans to ; assist ne se construit pas ainsi.'],
        ['It **took** them the whole day to empty the van.', 'It takes + personne + durée + to + verbe : il leur a fallu une journée.'],
        ['It has a lovely **view** of the river.', 'Une vue sur quelque chose se dit a view of.'],
        ['His new neighbours **invited** him to dinner.', 'Invite someone to dinner ; propose ne prend pas la personne directement.'],
        ['He has never **felt** so happy in a home.', 'Se sentir heureux se dit feel happy.'],
      ],
    } },

    { h3: 'Corrigé de la série 2' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['What **did** you do last weekend?', 'Question au passé avec un verbe ordinaire : did + sujet + base verbale.'],
        ['I usually go to work **by** bike.', 'Les moyens de transport se disent avec by : by bike, by car.'],
        ['There isn’t **any** milk left in the fridge.', 'Any dans les phrases négatives et les questions.'],
        ['She speaks English much better **than** I do.', 'Le complément du comparatif s’introduit avec than.'],
        ['Have you seen **them**?', 'Keys est pluriel, donc le pronom complément est them.'],
        ['**Although** it was late, we decided to walk home.', 'Connecteur de concession suivi d’une phrase ; though est aussi accepté.'],
      ],
    } },

    { h3: 'Corrigé de la série 3' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['I’ve known Julie **since** we were at school.', 'Point de départ, ici une période de la vie : since.'],
        ['We moved to Nantes three years **ago**.', 'Il y a trois ans : durée + ago, avec le past simple.'],
        ['He has worked in this shop **for** six months.', 'Une durée : for.'],
        ['It hasn’t rained **since** last Tuesday.', 'Un point de départ précis : since.'],
        ['I saw that film a long time **ago**.', 'Il y a longtemps : a long time ago.'],
        ['They’ve been married **since** 2010.', 'Une date est un point de départ : since.'],
      ],
    } },

    { h3: 'Corrigé de la série 4' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['I**’m going to paint** the kitchen this weekend.', 'Intention déjà décidée, la peinture est achetée : going to.'],
        ['B: “Oh, I**’ll buy** some.”', 'Décision prise au moment où l’on parle : will.'],
        ['We**’re visiting** our grandparents on Sunday.', 'Rendez-vous fixé : present continuous ; going to visit est aussi accepté.'],
        ['Don’t worry, I **won’t be** late again.', 'Une promesse : will, ici à la forme négative won’t.'],
        ['Look at the score! Our team **is going to win**.', 'Prévision fondée sur ce qu’on voit : going to.'],
        ['The museum **closes** at 6 pm on Fridays.', 'Horaires fixes : present simple.'],
      ],
    } },

    { h3: 'Corrigé de la série 5' },
    { table: {
      head: ['Question correcte', 'Pourquoi'],
      rows: [
        ['**Do** you like coffee?', 'Au présent, do avant le sujet, et le verbe reste à la base.'],
        ['Where **does she work**?', 'Avec he, she ou it, does porte le -s ; work reste sans -s.'],
        ['What time **did the film start**?', 'Au passé, did porte le passé ; start reste à la base.'],
        ['Why **are you** late?', 'Avec be, pas de do : on inverse be et le sujet.'],
        ['How long **have you lived** here?', 'Au present perfect, have passe avant le sujet.'],
        ['Who **called** you?', 'Quand who est le sujet, pas d’auxiliaire et l’ordre reste celui d’une affirmation.'],
      ],
    } },

    { h3: 'Corrigé de la série 6' },
    { table: {
      head: ['Phrase complète', 'Pourquoi'],
      rows: [
        ['My brother is **taller** than me.', 'Adjectif court : -er, jamais more tall.'],
        ['This is the **most expensive** restaurant in town.', 'Adjectif long : the most.'],
        ['Today is **colder** than yesterday.', 'Adjectif court : -er.'],
        ['His English is **better** than mine.', 'Good est irrégulier : good, better, the best.'],
        ['It was the **most difficult** exam of the year.', 'Adjectif long : the most.'],
        ['The train is **faster** than the bus.', 'Adjectif court : -er.'],
      ],
    } },

    { h3: 'Corrigé de la série 7' },
    { table: {
      head: ['Phrase correcte', 'Pourquoi'],
      rows: [
        ['I **agree** with you.', 'Agree est un verbe, pas un adjectif : pas de am devant.'],
        ['I **am** 20 years old.', 'L’âge se dit avec be : I am 20, ou I am 20 years old.'],
        ['I **have lived** here **for** three years.', 'Depuis + durée : present perfect et for. Since irait avec un point de départ.'],
        ['She explained the problem **to me**.', 'Explain something to someone ; explain ne prend pas la personne directement.'],
        ['We have a lot of **homework**.', 'Homework est indénombrable : pas de -s.'],
        ['Yesterday I **saw** a great film.', 'Avec yesterday, moment terminé : past simple, pas present perfect.'],
      ],
    } },

    { note: { title: 'Et maintenant ?', text: "Refaites les exercices dans une semaine sans regarder le corrigé. Les phrases ratées deux fois forment **votre liste de révision** la plus utile.", draw: 'snail' } },
  ],
  quiz: [
    { q: "Combien de questions compte l'épreuve de Reading du B1 Preliminary ?", options: ['25', '32', '42', '52'], a: 1, why: 'Le Reading a six parties et 32 questions en 45 minutes.' },
    { q: 'Dans la Part 6 du Reading, combien de mots écrivez-vous par trou ?', options: ['Un', 'De un à trois', 'De deux à cinq', 'Autant que nécessaire'], a: 0, why: 'La Part 6 est un texte à trous ouvert avec un mot par trou.' },
    { q: 'Quelle phrase est correcte ?', options: ['I am agree.', 'I agree.', 'I am agreed.', 'I agreeing.'], a: 1, why: 'Agree est un verbe : I agree.' },
    { q: 'J’habite ici depuis trois ans :', options: ['I live here since three years.', 'I live here for three years.', 'I have lived here for three years.', 'I have lived here since three years.'], a: 2, why: 'Depuis + durée : present perfect et for.' },
    { q: 'Quelle question est correcte ?', options: ['Where she works?', 'Where does she work?', 'Where does she works?', 'Where she does work?'], a: 1, why: 'Does avant le sujet, et le verbe reste à la base.' },
    { q: 'Le comparatif de tall :', options: ['more tall', 'taller', 'more taller', 'tallest'], a: 1, why: 'Adjectif court : -er.' },
    { q: 'Quel score de la Cambridge English Scale correspond au B1 au B1 Preliminary ?', options: ['100-119', '120-139', '140-159', '160-170'], a: 2, why: 'De 140 à 159, c’est le B1 ; de 160 à 170, le grade A et un certificat B2.' },
  ],
  faq: [
    ['Ces exercices sont-ils identiques à ceux du B1 Preliminary ?', "Les séries 1 et 2 reprennent la structure des parties 5 et 6 du Reading, avec six trous chacune, mais les phrases sont originales. Pour des exercices officiels, utilisez les sample tests gratuits de la page de préparation de Cambridge English."],
    ['Le PET et le B1 Preliminary, c’est la même chose ?', "Oui. PET est l'ancien nom de l'examen, Preliminary English Test ; Cambridge l'appelle aujourd'hui B1 Preliminary."],
    ['Combien de bonnes réponses faut-il pour avoir le B1 ?', "Ces exercices n'ont pas de seuil officiel, ils ne peuvent donc pas dire si vous réussiriez l'examen. Servez-vous-en pour savoir quoi travailler ; seul un examen officiel certifie le niveau, et au B1 Preliminary le B1 correspond à 140-159 sur la Cambridge English Scale."],
    ["Y a-t-il d'autres exercices d'anglais B1 gratuits sur Alimun ?", "Oui. Les ressources gratuites proposent le quiz d'anglais B1, avec dix questions, et un exercice de douze phrases sur le present perfect et le past simple. Chaque réponse est expliquée en français."],
  ],
  related: ['english-b2-exercises', 'present-perfect', 'english-false-friends', 'in-on-at', 'cefr-english', 'english-conditionals', 'b2-first'],
  sources: [
    ['Cambridge English, format du B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/preliminary/format/'],
    ['Cambridge English, préparation et sample tests gratuits du B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/preliminary/preparation/'],
    ['Cambridge English, résultats du B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/preliminary/results/'],
    ["Alimun : quiz d'anglais B1 gratuit", 'https://alimun.com/fr/ressources/quiz-anglais-b1'],
    ["Alimun : exercice d'anglais B1, present perfect ou past simple", 'https://alimun.com/fr/ressources/exercice-anglais-b1-present-perfect-ou-past-simple'],
  ],
};
