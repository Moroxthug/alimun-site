// Third design (docs/BLOG_PLAN.md). Comprobado el 16 dic 2026 en cambridgeenglish.org, página del formato del B1
// Preliminary: Reading 45 minutos, 6 partes, 32 preguntas (Part 5 multiple-choice cloze, 6 huecos; Part 6 open cloze,
// 6 huecos, una palabra por hueco); Writing 45 minutos, 2 partes de unas 100 palabras (email; artículo o historia a
// elegir); Listening 30 minutos con 6 de traspaso, 4 partes, 25 preguntas, cada grabación se oye dos veces; Speaking
// 10-12 minutos por pareja; cada prueba vale el 25 %. Puntuaciones (comprobadas el 18 nov 2026 para
// nivel-b1-ingles-examen.js): 140-159 en la Cambridge English Scale = B1, 160-170 grado A = certificado B2, 120-139
// certificado A2. Recursos de Alimun revisados en site/src/data/resources/es (quiz B1 de diez preguntas, ejercicio B1
// de present perfect o past simple de doce frases). Todos los ejercicios son originales, escritos para este artículo;
// ningún ítem sale de materiales de Cambridge. Alimun no está afiliada a Cambridge.
export default {
  key: 'english-b1-exercises',
  site: 'es',
  slug: 'ejercicios-ingles-b1-con-soluciones',
  section: 'levels',
  course: 'English',
  published: '2026-12-16',
  updated: '2026-12-16',
  title: 'Ejercicios de inglés B1 con soluciones: 42 frases tipo B1 Preliminary',
  metaTitle: 'Ejercicios de inglés B1 con soluciones, tipo PET – Alimun',
  desc: 'Ejercicios de inglés B1 con soluciones explicadas en español: huecos tipo B1 Preliminary (PET), pasado, futuro, make o do, preposiciones y errores típicos.',
  lead: "Aquí tienes 42 frases de inglés de nivel B1 para completar, basadas en las dos partes de gramática y vocabulario del **B1 Preliminary** (el antiguo PET) y en los errores que más cometemos los hispanohablantes. Las soluciones están al final, cada una con una explicación en español, para que puedas corregirte tú solo.",
  photo: 'english-b1-exercises-es-desk-window',
  sticker: { draw: 'parrot', say: 'Primero escribe. Luego mira la solución.' },
  facts: [
    { n: 32, unit: 'preguntas', text: 'en el Reading del B1 Preliminary, repartidas en seis partes y 45 minutos' },
    { n: 6, unit: 'huecos', text: 'en cada uno de los dos ejercicios de huecos de la prueba, uno de opción múltiple y otro abierto' },
    { label: '140-159', text: 'la puntuación en la Cambridge English Scale que corresponde al B1' },
    { n: 42, unit: 'frases', text: 'en los ejercicios de esta página, repartidas en siete series con soluciones' },
  ],
  blocks: [
    { take: { title: 'La respuesta corta', text: "Las dos primeras series imitan las dos partes del Reading del B1 Preliminary que miden gramática y vocabulario: un **ejercicio de huecos con opciones** y otro abierto, con seis huecos cada uno. Las otras cinco entrenan los puntos del B1 donde más fallamos los hispanohablantes: pasado simple y continuo, el futuro, make o do, las preposiciones que acompañan a los verbos y los errores que nacen de traducir palabra por palabra. Son ejercicios de práctica: te dicen en qué trabajar, **no qué nota sacarías** en el examen.", draw: 'owl' } },

    { h: 'Cómo están hechos estos ejercicios' },
    { p: "El B1 Preliminary de Cambridge English tiene cuatro pruebas: Reading y Writing de 45 minutos cada una, Listening de unos 30 minutos y Speaking, que se hace en pareja y dura de 10 a 12 minutos. Cada prueba vale una cuarta parte del resultado. El Reading tiene **seis partes y 32 preguntas**, y dos de ellas son textos cortos con huecos: en la Part 5 eliges la palabra correcta entre cuatro y en la Part 6 escribes tú una sola palabra por hueco." },
    { p: "Las series 1 y 2 siguen esas dos partes, con el mismo número de huecos, pero **todas las frases son originales**: las hemos escrito para esta página y no salen de materiales de Cambridge. Las series 3 a 7 no copian una parte del examen; entrenan estructuras que necesitas en todas, también en el Writing, donde escribes un email y luego un artículo o una historia, siempre de unas 100 palabras." },
    { p: "El método es sencillo. Escribe las respuestas en una hoja, sin diccionario y sin mirar las soluciones, y corrige solo cuando termines la serie entera. Si una respuesta te ha salido “por intuición”, márcala con un interrogante: **aunque esté bien**, es algo que conviene repasar." },

    { h: 'Serie 1: huecos con opciones' },
    { p: "En la Part 5 del B1 Preliminary lees un texto corto y eliges entre cuatro palabras la que completa cada hueco. A menudo las cuatro significan algo parecido: lo que decide es **la palabra que va justo después** o la expresión fija en la que está el hueco. Las seis frases cuentan el primer viaje de Lucía a Londres." },
    { table: {
      head: ['Frase', 'Opciones'],
      rows: [
        ['Lucía ___ a flight to London for her summer holiday.', 'booked / reserved for / took out / paid'],
        ['She ___ a lot of time planning what to see.', 'passed / spent / used / lost'],
        ['On the first day, she ___ lost in the underground.', 'got / became / went / turned'],
        ['A kind woman ___ her the way to her hotel.', 'said / explained / showed / told to'],
        ['In the evening, she ___ a walk along the river.', 'made / did / went / took'],
        ['When she got home, she ___ all her friends about the trip.', 'said / told / spoke / explained'],
      ],
      note: 'Elige una sola opción por frase. Soluciones en la sección final.',
    } },

    { h: 'Serie 2: huecos abiertos' },
    { p: "En la Part 6 no hay opciones: completas cada hueco con **una sola palabra**. Casi siempre es una palabra pequeña, como una preposición, un pronombre, un artículo, un auxiliar o un conector. Lee la frase entera antes de escribir, porque la palabra correcta depende muchas veces de lo que viene después." },
    { table: {
      head: ['Frase', 'Hueco'],
      rows: [
        ['___ you ever been to Ireland?', 'Una palabra'],
        ['I can’t go out tonight ___ I have an exam tomorrow.', 'Una palabra'],
        ['She has worked here ___ three years.', 'Una palabra'],
        ['This is the best pizza I’ve ___ eaten.', 'Una palabra'],
        ['My brother is interested ___ photography.', 'Una palabra'],
        ['The man ___ lives next door is a teacher.', 'Una palabra'],
      ],
      note: 'Una sola palabra por hueco.',
    } },

    { figure: { photo: 'english-b1-exercises-es-notes-pen', alt: 'Una libreta de espiral con una lista numerada escrita a mano', caption: 'En el B1 las palabras pequeñas marcan la diferencia: preposiciones, auxiliares y conectores.' } },

    { h: 'Serie 3: past simple o past continuous' },
    { p: "En español distinguimos “comí” de “estaba comiendo”, y en inglés pasa lo mismo con el past simple y el past continuous. El past continuous describe **una acción en curso** en un momento del pasado, muchas veces interrumpida por otra en past simple. Pon el verbo entre paréntesis en la forma correcta." },
    { table: {
      head: ['Frase', 'Verbo'],
      rows: [
        ['While I ___ dinner, I burnt my finger.', 'cook'],
        ['He ___ his first car when he was nineteen.', 'buy'],
        ['They ___ football when it started to snow.', 'play'],
        ['I ___ you at the party. Where were you?', 'not see'],
        ['At midnight we ___ still ___ for the results.', 'wait'],
        ['She ___ the door, ___ in and sat down.', 'open / come'],
      ],
      note: 'El past continuous se forma con was o were + verbo en -ing.',
    } },

    { h: 'Serie 4: el futuro' },
    { p: "En español solemos usar el presente para el futuro: “mañana voy al cine”. El inglés tiene más opciones. **Going to** sirve para un plan ya decidido o una predicción basada en lo que ves, el present continuous para una cita fijada, y will para una decisión tomada en el momento, una promesa o una predicción general. Completa con la forma más natural." },
    { table: {
      head: ['Frase', 'Verbo'],
      rows: [
        ['I’m tired. I think I ___ to bed early tonight.', 'go'],
        ['Be careful! You ___ that glass!', 'drop'],
        ['We ___ dinner with my parents on Saturday. We booked a table.', 'have'],
        ['I ___ you a postcard from Rome, I promise.', 'send'],
        ['She ___ Medicine at university. She’s already chosen.', 'study'],
        ['The film ___ at 9 pm, so we have time for a coffee.', 'start'],
      ],
      note: 'En algunas frases caben dos formas; en las soluciones está la más natural.',
    } },

    { h: 'Cómo puntuarte con honestidad' },
    { p: "Cuenta **un punto por cada respuesta correcta**. Las dos primeras series valen 12 puntos en total, como las dos partes del examen en las que se basan, y la página entera vale 42. Una falta de ortografía vale cero, porque en la Part 6 del examen la palabra tiene que estar bien escrita; dos palabras donde va una valen cero aunque el sentido sea correcto." },
    { p: "Más que el total, fíjate en **dónde se acumulan los errores**. Si fallas la serie 1, te faltan colocaciones, es decir, palabras que van juntas, como spend time o take a walk: apréndelas en parejas, no sueltas. Si fallas la serie 2, repasa preposiciones y pronombres relativos. Y si las series 3 y 4 te parecen una lotería, el problema es elegir el tiempo verbal, y por ahí conviene empezar." },

    { cta: true },

    { h: 'Serie 5: make o do' },
    { p: "En español casi todo se “hace”, pero el inglés reparte ese verbo entre make y do. Como regla general, make se usa para **crear o producir algo** y do para tareas, trabajos y actividades, aunque muchas expresiones simplemente hay que memorizarlas. Completa con la forma correcta de make o do." },
    { table: {
      head: ['Frase', 'Make o do'],
      rows: [
        ['Can you ___ me a favour?', 'make / do'],
        ['I always ___ my bed before breakfast.', 'make / do'],
        ['Have you ___ your homework yet?', 'make / do'],
        ['Please don’t ___ so much noise.', 'make / do'],
        ['He ___ a lot of exercise when he was younger.', 'make / do'],
        ['We need to ___ a decision today.', 'make / do'],
      ],
      note: 'Fíjate en el tiempo verbal: alguna frase pide made o done.',
    } },

    { h: 'Serie 6: verbos con preposición' },
    { p: "Muchos verbos y adjetivos ingleses van siempre con la misma preposición, y casi nunca es la que diríamos traduciendo del español. Por eso decimos **depend of** en vez de depend on, o married with en vez de married to. Completa con la preposición correcta." },
    { table: {
      head: ['Frase', 'Hueco'],
      rows: [
        ['It depends ___ the weather.', 'Una palabra'],
        ['She is married ___ a doctor.', 'Una palabra'],
        ['We arrived ___ Madrid at midnight.', 'Una palabra'],
        ['I’m listening ___ a podcast about history.', 'Una palabra'],
        ['He’s afraid ___ dogs.', 'Una palabra'],
        ['Thank you ___ your help.', 'Una palabra'],
      ],
      note: 'Una preposición por hueco.',
    } },

    { figure: { photo: 'english-b1-exercises-es-tea-book', alt: 'Una taza de té con hojas de menta sobre un trozo de arpillera', caption: 'Diez minutos al día rinden más que dos horas el domingo.' } },

    { h: 'Serie 7: los errores típicos de los hispanohablantes' },
    { p: "Estas frases están todas mal, y mal de una manera muy nuestra: **traducen palabra por palabra** del español. Encuentra el error y escribe la frase correcta. Si te parecen bien, precisamente por eso merece la pena hacerlas." },
    { table: {
      head: ['Frase incorrecta', 'Qué cambiar'],
      rows: [
        ['Is raining again today.', 'Falta una palabra'],
        ['She has 30 years.', 'El verbo'],
        ['I didn’t went to class yesterday.', 'El verbo'],
        ['I’m very boring in this lesson.', 'El adjetivo'],
        ['I want that you come to my party.', 'La estructura'],
        ['The life in the city is expensive.', 'Sobra una palabra'],
      ],
      note: 'En cada frase hay un solo error.',
    } },

    { h: 'Ejercicios de práctica y certificado oficial' },
    { p: "Hacer bien estos ejercicios es buena señal, pero **no equivale a un certificado**. El B1 Preliminary da una puntuación en la Cambridge English Scale: de 140 a 159 corresponde al B1, de 160 a 170 da el grado A y un certificado de nivel B2, y de 120 a 139 un certificado A2. Ese resultado, emitido por un organismo reconocido, es el que aceptan universidades, empresas y oposiciones. Qué exámenes acreditan el B1 en España, y cuál te conviene, lo explicamos en nuestra guía del nivel B1 de inglés." },
    { p: "Una página de ejercicios entrena gramática y vocabulario. El Reading del B1 Preliminary tiene otras cuatro partes de comprensión, y Listening, Writing y Speaking piden destrezas que no se miden completando frases. Para un **simulacro de verdad**, la página de preparación de Cambridge English ofrece sample tests gratuitos: hazlos respetando el tiempo, 45 minutos para el Reading, y verás enseguida si el ritmo te llega." },
    { p: "Para seguir practicando, en los recursos gratuitos de Alimun tienes el **quiz de inglés B1**, con diez preguntas sobre tiempos verbales, preposiciones y vocabulario, y un ejercicio de doce frases sobre present perfect y past simple, el paso siguiente a la serie 3. Y si quieres que alguien te corrija, en los cursos de Alimun estudias en grupos pequeños con un profesor en directo, después de una prueba de nivel." },

    { h: 'Soluciones' },
    { p: "Aquí tienes todas las respuestas, serie por serie, con una frase de explicación. En cada frase **la respuesta está resaltada**; si se aceptan otras, lo indica la explicación." },

    { h3: 'Soluciones de la serie 1' },
    { table: {
      head: ['Frase completa', 'Por qué'],
      rows: [
        ['Lucía **booked** a flight to London.', 'Reservar un vuelo, un hotel o una mesa es book; reserve existe, pero no lleva for.'],
        ['She **spent** a lot of time planning.', 'Pasar tiempo haciendo algo es spend time + -ing; pass no se usa así.'],
        ['On the first day, she **got** lost in the underground.', 'Perderse es get lost.'],
        ['A kind woman **showed** her the way to her hotel.', 'Indicar el camino es show someone the way; explain no lleva la persona sin to.'],
        ['In the evening, she **took** a walk along the river.', 'Dar un paseo es take a walk o go for a walk.'],
        ['She **told** all her friends about the trip.', 'Tell lleva la persona directamente: tell someone about something; say y explain no.'],
      ],
    } },

    { h3: 'Soluciones de la serie 2' },
    { table: {
      head: ['Frase completa', 'Por qué'],
      rows: [
        ['**Have** you ever been to Ireland?', 'Pregunta con ever en present perfect: have + sujeto + participio.'],
        ['I can’t go out tonight **because** I have an exam tomorrow.', 'Because introduce la causa; también vale as o since.'],
        ['She has worked here **for** three years.', 'For va con una duración; since, con el momento de inicio.'],
        ['This is the best pizza I’ve **ever** eaten.', 'Con un superlativo se usa ever: the best I’ve ever had.'],
        ['My brother is interested **in** photography.', 'Interested siempre va con in.'],
        ['The man **who** lives next door is a teacher.', 'Who es el relativo para personas; también vale that.'],
      ],
    } },

    { h3: 'Soluciones de la serie 3' },
    { table: {
      head: ['Frase completa', 'Por qué'],
      rows: [
        ['While I **was cooking** dinner, I burnt my finger.', 'While introduce la acción en curso: past continuous.'],
        ['He **bought** his first car when he was nineteen.', 'Acción terminada en un momento del pasado: past simple. Buy es irregular.'],
        ['They **were playing** football when it started to snow.', 'Acción en curso interrumpida por otra: past continuous.'],
        ['I **didn’t see** you at the party.', 'Negativa en past simple: didn’t + verbo en forma base.'],
        ['At midnight we **were** still **waiting** for the results.', 'Algo en curso en un momento concreto: past continuous.'],
        ['She **opened** the door, **came** in and sat down.', 'Acciones seguidas, una detrás de otra: past simple. Come es irregular: came.'],
      ],
    } },

    { h3: 'Soluciones de la serie 4' },
    { table: {
      head: ['Frase completa', 'Por qué'],
      rows: [
        ['I think I**’ll go** to bed early tonight.', 'Decisión tomada en el momento, muy típica después de I think: will.'],
        ['Be careful! You**’re going to drop** that glass!', 'Predicción por lo que estás viendo: going to.'],
        ['We**’re having** dinner with my parents on Saturday.', 'Plan fijado con reserva: present continuous; también vale going to have.'],
        ['I**’ll send** you a postcard from Rome, I promise.', 'Las promesas van con will.'],
        ['She**’s going to study** Medicine at university.', 'Intención ya decidida: going to.'],
        ['The film **starts** at 9 pm.', 'Horarios y programas fijos: present simple.'],
      ],
    } },

    { h3: 'Soluciones de la serie 5' },
    { table: {
      head: ['Frase completa', 'Por qué'],
      rows: [
        ['Can you **do** me a favour?', 'Hacer un favor es do a favour.'],
        ['I always **make** my bed before breakfast.', 'Hacer la cama es make the bed.'],
        ['Have you **done** your homework yet?', 'Los deberes van con do, aquí en participio: done.'],
        ['Please don’t **make** so much noise.', 'Hacer ruido es make a noise o make noise.'],
        ['He **did** a lot of exercise when he was younger.', 'Hacer ejercicio es do exercise; en pasado, did.'],
        ['We need to **make** a decision today.', 'Tomar una decisión se dice normalmente make a decision.'],
      ],
    } },

    { h3: 'Soluciones de la serie 6' },
    { table: {
      head: ['Frase completa', 'Por qué'],
      rows: [
        ['It depends **on** the weather.', 'Depend va siempre con on, nunca con of.'],
        ['She is married **to** a doctor.', 'Casado con alguien es married to.'],
        ['We arrived **in** Madrid at midnight.', 'Arrive in para ciudades y países; arrive at para edificios o lugares concretos.'],
        ['I’m listening **to** a podcast.', 'Listen lleva to cuando dices qué escuchas.'],
        ['He’s afraid **of** dogs.', 'Tener miedo de algo es be afraid of.'],
        ['Thank you **for** your help.', 'Se da las gracias por algo con for.'],
      ],
    } },

    { h3: 'Soluciones de la serie 7' },
    { table: {
      head: ['Frase correcta', 'Por qué'],
      rows: [
        ['**It** is raining again today.', 'En inglés el sujeto no se omite: con el tiempo atmosférico se usa it.'],
        ['She **is** 30 years old.', 'La edad se dice con be: she is 30, o she is 30 years old.'],
        ['I didn’t **go** to class yesterday.', 'Después de didn’t el verbo va en forma base: el pasado ya lo marca did.'],
        ['I’m very **bored** in this lesson.', 'Bored es cómo te sientes; boring es lo que aburre. Si dices I’m boring, dices que eres aburrido.'],
        ['I want **you to come** to my party.', 'Want + persona + to + verbo; want that no se usa.'],
        ['**Life** in the city is expensive.', 'Para hablar de algo en general, sin artículo: life, people, money.'],
      ],
    } },

    { note: { title: '¿Y ahora qué?', text: "Repite los ejercicios dentro de una semana sin mirar las soluciones. Las frases que falles dos veces son **tu lista de repaso** más útil.", draw: 'snail' } },
  ],
  quiz: [
    { q: '¿Cuántas preguntas tiene el Reading del B1 Preliminary?', options: ['25', '32', '42', '52'], a: 1, why: 'El Reading tiene seis partes y 32 preguntas en 45 minutos.' },
    { q: 'En la Part 6 del Reading, ¿cuántas palabras escribes en cada hueco?', options: ['Una', 'De una a tres', 'De dos a cinco', 'Las que hagan falta'], a: 0, why: 'La Part 6 es un ejercicio de huecos abierto con una palabra por hueco.' },
    { q: '¿Qué frase es correcta?', options: ['Is raining.', 'It is raining.', 'It raining.', 'Is it raining.'], a: 1, why: 'En inglés el sujeto es obligatorio; para el tiempo se usa it.' },
    { q: 'Si una clase te aburre, dices:', options: ['I’m boring.', 'I’m bored.', 'I have boring.', 'I’m boringed.'], a: 1, why: 'Bored describe cómo te sientes; boring describe lo que aburre.' },
    { q: '¿Cómo se dice “depende del tiempo”?', options: ['It depends of the weather.', 'It depends on the weather.', 'It depends from the weather.', 'It depends the weather.'], a: 1, why: 'Depend va con on.' },
    { q: '¿Qué verbo va con homework?', options: ['make', 'do', 'take', 'get'], a: 1, why: 'Los deberes van con do: do your homework.' },
    { q: '¿Qué puntuación de la Cambridge English Scale corresponde al B1 en el B1 Preliminary?', options: ['100-119', '120-139', '140-159', '160-170'], a: 2, why: 'De 140 a 159 es B1; de 160 a 170 se obtiene el grado A con certificado B2.' },
  ],
  faq: [
    ['¿Estos ejercicios son iguales que los del B1 Preliminary?', 'Las series 1 y 2 siguen la estructura de las partes 5 y 6 del Reading, con seis huecos cada una, pero las frases son originales. Para ejercicios oficiales, usa los sample tests gratuitos de la página de preparación de Cambridge English.'],
    ['¿El PET y el B1 Preliminary son lo mismo?', 'Sí. PET es el nombre antiguo del examen, Preliminary English Test; hoy Cambridge lo llama B1 Preliminary.'],
    ['¿Cuántos aciertos necesito para tener el B1?', 'Estos ejercicios no tienen un aprobado oficial, así que no pueden decirte si aprobarías. Úsalos para saber en qué trabajar; el nivel certificado solo te lo da un examen oficial, donde el B1 es de 140 a 159 en la Cambridge English Scale.'],
    ['¿Hay más ejercicios de inglés B1 gratis en Alimun?', 'Sí. En los recursos gratuitos tienes el quiz de inglés B1, con diez preguntas, y un ejercicio de doce frases sobre present perfect y past simple. Cada respuesta tiene su explicación en español.'],
  ],
  related: ['english-b1-level', 'english-b2-exercises', 'present-perfect', 'english-false-friends', 'in-on-at', 'cefr-english'],
  sources: [
    ['Cambridge English, formato del B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/preliminary/format/'],
    ['Cambridge English, preparación y sample tests gratuitos del B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/preliminary/preparation/'],
    ['Cambridge English, resultados del B1 Preliminary', 'https://www.cambridgeenglish.org/exams-and-tests/preliminary/results/'],
    ['Alimun: quiz de inglés B1 gratis', 'https://alimun.com/es/recursos/quiz-ingles-b1'],
    ['Alimun: ejercicio de inglés B1, present perfect o past simple', 'https://alimun.com/es/recursos/ejercicio-ingles-b1-present-perfect-past-simple'],
  ],
};
