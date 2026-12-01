import type { Locale } from './config.ts'

const copy = {
  de: {
    title: 'Zur Prüfung des Fragebogens beitragen',
    notice: 'Wenn du diesen Fall freigibst, speichern wir deine einzelnen Antworten (einschliesslich Kontrollfragen und Mathe-Notenbereich), Profilscores, Qualitätshinweise, Sprache, Testversion und Fächerrangliste mit Filtern gemeinsam in einer geschützten Datenbank. Wir prüfen damit Fragen und Empfehlungen. Die Teilnahme ist freiwillig. Der Fall enthält keinen Namen, keine Kontakt- oder Zahlungsdaten und keinen importierten Verlauf. Ein seltenes Antwortmuster kann wiedererkennbar sein. Die Datenbank löscht den Fall 90 Tage nach Monatsende. Lokales Löschen entfernt eine bereits freigegebene Kopie nicht.',
    send: 'Diesen Fall zur Auswertung freigeben', saving: 'Wird gespeichert …', saved: 'Dieser Fall wurde gespeichert.', failed: 'Speichern fehlgeschlagen. Du kannst es erneut versuchen.',
  },
  en: {
    title: 'Help evaluate the questionnaire',
    notice: 'If you contribute this case, we store your individual answers (including check questions and maths grade band), profile scores, quality flags, language, test version and ranked fields with filters together in a restricted database to evaluate the questions and recommendations. Participation is optional. The case contains no name, contact or payment details or imported history. Rare patterns may be recognisable. Database records expire 90 days after month end. Clearing your browser does not delete a contributed copy.',
    send: 'Contribute this case', saving: 'Saving …', saved: 'This case has been saved.', failed: 'Could not save. You can try again.',
  },
  fr: {
    title: 'Contribuer à l’évaluation du questionnaire',
    notice: 'Si tu transmets ce cas, nous conservons ensemble tes réponses (questions de contrôle et tranche de note en maths comprises), scores, indicateurs de qualité, langue, version du test et classement des domaines avec les filtres dans une base à accès restreint. Nous évaluons ainsi les questions et les recommandations. La participation est facultative. Aucun nom, coordonnée, paiement ou historique importé ne figure dans le cas. Un profil rare peut être reconnaissable. La base efface le cas 90 jours après la fin du mois. Effacer le navigateur ne supprime pas la copie transmise.',
    send: 'Transmettre ce cas pour évaluation', saving: 'Enregistrement …', saved: 'Ce cas a été enregistré.', failed: 'Échec de l’enregistrement. Tu peux réessayer.',
  },
  it: {
    title: 'Contribuisci alla valutazione del questionario',
    notice: 'Se invii questo caso, conserviamo insieme le tue risposte (incluse le domande di controllo e la fascia del voto di matematica), i punteggi, gli indicatori di qualità, la lingua, la versione del test e la classifica degli ambiti con i filtri in una banca dati ad accesso limitato. Servono a valutare domande e raccomandazioni. La partecipazione è facoltativa. Il caso non contiene nome, recapiti, pagamenti o cronologia importata. Una combinazione rara può essere riconoscibile. La banca dati elimina il caso 90 giorni dopo la fine del mese. Cancellare i dati locali non elimina una copia già inviata.',
    send: 'Invia questo caso per la valutazione', saving: 'Salvataggio …', saved: 'Caso salvato.', failed: 'Salvataggio non riuscito. Puoi riprovare.',
  },
}
export const caseText = (locale: Locale) => copy[locale.startsWith('de') ? 'de' : locale === 'fr-CH' ? 'fr' : locale === 'it-CH' ? 'it' : 'en']
