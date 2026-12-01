import type { Locale } from './config.ts'

const text = {
  de: {
    preference: 'Welches Studienfeld ziehst du selbst in Betracht?',
    skip: 'Optional · noch offen',
    hint: 'Deine Wahl beeinflusst das Ergebnis nicht. Wir zählen nur, wie oft die Verfahren eine vorher genannte Wahl treffen.',
    notice: 'Zur Testprüfung zählen wir nach Website und Monat, welche Interessen und Schulfächer bei einem erstplatzierten Feld häufig stark ausgeprägt sind. Der Browser vergleicht dafür drei Gewichtungen. Gezählt werden Rangwechsel, Übereinstimmungen mit einer freiwilligen Vorauswahl sowie Gruppen nach Ausfüllgrad und aktiver Dauer. Für die interne Konsistenz zählt pro geeignetem Bogen höchstens eine zufällig ausgewählte Antwort- oder Summenklasse einer Skala. Die getrennten Zähler enthalten keine Einzelbögen, Kaufdaten oder Nutzerkennungen und laufen 90 Tage nach Monatsende ab. Früher freiwillig freigegebene Bögen laufen nach derselben Frist ab.',
  },
  en: {
    preference: 'Which field are you already considering?',
    skip: 'Optional · still open',
    hint: 'Your choice does not affect your results. We count how often each method matches a field chosen beforehand.',
    notice: 'To evaluate the test we count, per site and month, interests and school subjects often rated highly when a field ranks first. The browser compares three weightings. We count rank changes, matches to an optional prior choice, and groups by questions answered and active time. For internal consistency, at most one randomly selected item or scale-sum category is counted per eligible questionnaire. The separate counters contain no individual forms, payment details or user IDs and expire 90 days after month end. Previously volunteered forms expire on the same schedule.',
  },
  fr: {
    preference: 'Quel domaine d’études envisages-tu déjà ?',
    skip: 'Facultatif · encore ouvert',
    hint: 'Ton choix ne modifie pas ton résultat. Nous comptons la fréquence à laquelle chaque méthode retrouve un choix fait à l’avance.',
    notice: 'Pour évaluer le test, nous comptons par site et par mois les intérêts et matières souvent appréciés quand un domaine arrive en tête. Le navigateur compare trois pondérations. Nous comptons les changements de rang, les correspondances avec un choix préalable facultatif et les groupes par nombre de réponses et temps actif. Pour la cohérence interne, nous comptons au plus une catégorie de réponse ou de somme d’une échelle tirée au sort par questionnaire admissible. Ces compteurs séparés ne contiennent aucun questionnaire individuel, paiement ou identifiant et expirent 90 jours après la fin du mois. Les anciens questionnaires transmis volontairement expirent selon le même calendrier.',
  },
  it: {
    preference: 'Quale ambito di studio stai già considerando?',
    skip: 'Facoltativo · ancora da decidere',
    hint: 'La scelta non influisce sul risultato. Contiamo quanto spesso ogni metodo ritrova un ambito scelto in precedenza.',
    notice: 'Per valutare il test, contiamo per sito e mese gli interessi e le materie spesso apprezzati quando un ambito arriva primo. Il browser confronta tre ponderazioni. Contiamo i cambi di posizione, le corrispondenze con una scelta precedente facoltativa e i gruppi per numero di risposte e tempo attivo. Per la coerenza interna contiamo al massimo una categoria di risposta o di somma di una scala scelta a caso per questionario idoneo. I contatori separati non contengono singoli questionari, dati di pagamento o identificativi e scadono 90 giorni dopo la fine del mese. I questionari già inviati volontariamente scadono con lo stesso termine.',
  },
}
export const studyText = (locale: Locale) => text[locale.startsWith('de') ? 'de' : locale === 'fr-CH' ? 'fr' : locale === 'it-CH' ? 'it' : 'en']
