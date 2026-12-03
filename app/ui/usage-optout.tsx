'use client'

import { useSyncExternalStore } from 'react'
import type { Locale } from '@/lib/site/config.ts'
import { setUsageOptOut, subscribeUsageOptOut, usageOptedOut } from '@/lib/usage-optout.ts'

const text = {
  de: {
    on: 'In diesem Browser ist die Messung eingeschaltet.',
    off: 'In diesem Browser ist die Messung ausgeschaltet.',
    disable: 'Messung ausschalten',
    enable: 'Wieder einschalten',
    note: 'Ausgeschaltet sendet dieser Browser keinen der oben beschriebenen Zähler mehr. Dafür speichert dein Browser nur diese eine Einstellung.',
  },
  en: {
    on: 'Measurement is on in this browser.',
    off: 'Measurement is off in this browser.',
    disable: 'Turn measurement off',
    enable: 'Turn it back on',
    note: 'When it is off, this browser sends none of the counters described above. For this, your browser stores only this one setting.',
  },
  fr: {
    on: 'La mesure est activée dans ce navigateur.',
    off: 'La mesure est désactivée dans ce navigateur.',
    disable: 'Désactiver la mesure',
    enable: 'La réactiver',
    note: 'Désactivée, ce navigateur n’envoie plus aucun des compteurs décrits ci-dessus. Pour cela, ton navigateur enregistre uniquement ce réglage.',
  },
  it: {
    on: 'In questo browser la misurazione è attiva.',
    off: 'In questo browser la misurazione è disattivata.',
    disable: 'Disattiva la misurazione',
    enable: 'Riattivala',
    note: 'Se è disattivata, questo browser non invia nessuno dei contatori descritti sopra. Per questo il tuo browser salva solo questa impostazione.',
  },
}

/** Lets anyone, the site owner included, keep their own visits out of the usage counters. */
export function UsageOptOut({ locale }: { locale: Locale }) {
  const off = useSyncExternalStore(subscribeUsageOptOut, usageOptedOut, () => null)
  if (off === null) return null
  const t = text[locale.startsWith('de') ? 'de' : locale.startsWith('fr') ? 'fr' : locale.startsWith('it') ? 'it' : 'en']
  return (
    <p>
      <strong>{off ? t.off : t.on}</strong>{' '}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUsageOptOut(!off)}>{off ? t.enable : t.disable}</button>
      <br />
      <span className="text-sm text-muted">{t.note}</span>
    </p>
  )
}
