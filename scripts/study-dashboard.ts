import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { validMonth } from '../lib/usage-stats.ts'
import { BLOCK, STUDY_SITES, studyAxes } from '../lib/study-groups.ts'
import type { StudyReport } from '../lib/study-groups.ts'
import { fieldName, subjectLabel } from '../lib/site/labels.ts'
import { basicLabel } from '../lib/site/basic-labels.ts'
import type { BasicKey } from '../lib/taxonomy/basic-interests.ts'
import type { SubjectKey } from '../lib/taxonomy/fields.ts'

type Row = { cells: (string | number)[]; field?: string }
interface Section { title: string; detail: string; headers: string[]; rows: Row[] }
const band = (n?: number) => n === undefined ? '–' : n+'–'+(n+BLOCK-1)
const rate = (n?: number,d?: number) => n === undefined || !d ? '–' :
  Math.floor(100*n/(d+BLOCK-1))+'–'+Math.min(100,Math.ceil(100*(n+BLOCK-1)/d))+' %'
const field = (id: string) => id === 'all' ? 'Alle Felder' : fieldName(id,'de-CH')
const activity = (id: string) => id === 'multiple' ? 'Mehrere gleichauf' : basicLabel(id as BasicKey,'de-CH')
const subject = (id: string) => id === 'multiple' ? 'Mehrere gleichauf' : subjectLabel(id as SubjectKey,'de-CH')
const weights = (id: string) => id === 'activities2' ? 'Tätigkeiten ×2' : 'Schulfächer ×2'
const quality: Record<string,string> = { eligible:'Für Paarvergleich geeignet', flat:'Flaches Profil',careless:'Auffällige Antworten',incomplete:'Unvollständig / datenbasiert' }
const outcome: Record<string,string> = { both:'Beide',current:'Nur aktuell',alternative:'Nur Variante',neither:'Keine der beiden' }
const level: Record<string,string> = { high:'hoch',lower:'unter 4',missing:'offen' }
const row = (cells: Row['cells'], field?: string): Row => ({ cells, field })

export function studySections(report: StudyReport): Section[] {
  const c = report.counts
  const entries = Object.entries(c).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).map(([k,n]) => ({keys:k.split('|'),n}))
  const keys = (kind: string) => entries.filter(v => v.keys[0] === kind)
  return [
    { title:'Ausfüllgrad und aktive Zeit', detail:'Ein Abschnitt beginnt mit einer Interaktion und endet beim Verlassen, Ausblenden oder Fensterwechsel. Gezählt wird er nur, wenn darin mindestens eine Antwort gesetzt oder geändert wurde. Pausen zählen höchstens eine Minute weiter. Von 61 Fragen einschliesslich zwei Kontrollfragen. Bereits beantwortete Fragen zählen zum Endstand. Ein fortgesetzter Bogen lässt sich deshalb nicht von einem Durchlauf in einem Zug unterscheiden.',headers:['Beantwortet','Aktive Minuten','Abschnitte'],rows:keys('answering').map(({keys:[,a,t],n}) => row([a,t,band(n)])) },
    { title:'Auswertbare Ergebnisaufrufe', detail:'Eigene, in diesem Tab bearbeitete Fragebögen. Flache und auffällige Profile sind vom Vergleich ausgeschlossen. Bei beiden Hinweisen zählt der Bogen als flach.',headers:['Gruppe','Aufrufe'],rows:keys('quality').map(({keys:[,k],n}) => row([quality[k],band(n)])) },
    { title:'Welche Felder liegen vorn?', detail:'Erster Platz der regulären, ungefilterten Rangliste über alle geeigneten Ergebnisaufrufe.', headers:['Feld','Erste Plätze','Geeignete Aufrufe','Anteil'],rows:keys('winner').map(({keys:[,f],n}) => row([field(f),band(n),band(c.total),rate(n,c.total)],f)) },
    { title:'Welche Muster führen zu welchem Feld?',detail:'Je Bogen zählen die höchste Tätigkeitsskala, das höchste beantwortete Schulfach und deren Kombination. Bei Gleichstand steht «Mehrere gleichauf». Die beiden Anteile beantworten verschiedene Fragen. Die Felderübersicht liefert die Grundhäufigkeit zum Vergleich.',headers:['Erstes Feld','Höchste Skala / höchstes Fach','Feld und Muster','Alle mit Muster','Feld bei Muster','Muster bei Feld'],rows:keys('peak').map(({keys:[,f,type,a,b],n}) => {
      const pattern = type === 'activity' ? 'Tätigkeit · '+activity(a) : type === 'subject' ? 'Schulfach · '+subject(a) : activity(a)+' + '+subject(b)
      const all = c[['reference',type,a,b].filter(Boolean).join('|')]
      return row([field(f),pattern,band(n),band(all),rate(n,all),rate(n,c['winner|'+f])],f)
    }) },
    { title:'Fachtypische Merkmale',detail:'Für jedes Feld stehen die stärkste Tätigkeitsskala und das stärkste Schulfach des Fachprofils vorab fest. Hoch entspricht mindestens 4 von 5. Pro geeignetem Bogen wird ein anderes Feld zufällig als Kontrolle gezogen. Vergleiche die Anteile innerhalb jeder Gruppe.',headers:['Feld','Gruppe','Tätigkeit','Schulfach','Mit Muster','Gruppengrösse','Anteil'],rows:keys('signature').map(({keys:[,f,role,a,s],n}) => {
      const axes = studyAxes[f], total = c['signature-total|'+f+'|'+role]
      return row([field(f),role === 'winner' ? 'Feld auf Platz 1' : 'Anderes Feld auf Platz 1',activity(axes.activity)+' · '+level[a],subject(axes.subject)+' · '+level[s],band(n),band(total),rate(n,total)],f)
    }) },
    { title:'Bleibt Platz 1 bestehen?',detail:'Derselbe Bogen mit jeweils einer anderen Gewichtung. Der Nenner enthält alle erfassten Paare der Zeile.',headers:['Aktuelles erstes Feld','Variante','Ergebnis','Paare','Verglichene Bögen','Anteil'],rows:keys('retention').map(({keys:[,v,f,change],n}) => {
      const d = c['paired|'+v+'|'+f]
      return row([field(f),weights(v),change === 'same' ? 'Bleibt' : 'Wechselt',band(n),band(d),rate(n,d)],f)
    }) },
    { title:'Wechsel zwischen Studienfeldern',detail:'Die Zeilen zeigen das bisherige und das neue erste Feld. Beide Verfahren verwenden dieselben beantworteten Fragen.',headers:['Aktuell Platz 1','Variante','Neu Platz 1','Paare','Anteil am bisherigen Feld'],rows:keys('switch').map(({keys:[,v,old,next],n}) => row([field(old),weights(v),field(next),band(n),rate(n,c['paired|'+v+'|'+old])],old)) },
    { title:'Stabilität der ersten drei Plätze',detail:'Anzahl gemeinsamer Felder unter den ersten drei. Ihre Reihenfolge darf wechseln.',headers:['Variante','Gemeinsame Felder','Paare','Anteil'],rows:keys('overlap').map(({keys:[,v,k],n}) => row([weights(v),k,band(n),rate(n,c['paired|'+v+'|all'])])) },
    { title:'Treffen die Varianten die vorherige Wahl?',detail:'Freiwillige Angabe vor diesem Ergebnis. Gezählt wird nur, welches Verfahren das genannte Fach trifft. «Nur Variante» und «Nur aktuell» zeigen Gewinne und Verluste bei denselben Bögen. Die Wahl misst eine Präferenz und erlaubt keine Aussage über Studienerfolg.',headers:['Aktuelles erstes Feld','Variante','Rangbereich','Treffer bei','Vergleiche','Mit Vorauswahl','Anteil'],rows:keys('criterion').map(({keys:[,v,k,hit,f],n}) => {
      const d = c['criterion-total|'+v+'|'+k+'|'+f]; return row([field(f),weights(v),k === 'top1' ? 'Platz 1' : 'Top 3',outcome[hit],band(n),band(d),rate(n,d)],f)
    }) },
    { title:'Interne Konsistenz',detail:'Explorative Schätzung von Cronbachs Alpha aus vier zufälligen Teilstichproben je Dreierskala (drei Itemvarianzen und Varianz der Summe). Erst ab 30 vollständigen Skalen pro Teilstichprobe. Kleine Stichproben können unplausible Schätzwerte ergeben.',headers:['Skala','Kleinste Teilstichprobe','Geschätztes Alpha'],rows:report.reliability.map(r => row([activity(r.scale),band(r.sampleMin),r.alpha])) },
  ]
}

const esc = (s: string | number) => String(s).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))

export function dashboardHtml(month: string, report: StudyReport) {
  const sections = studySections(report)
  const fields = Object.keys(studyAxes).sort((a,b) => field(a).localeCompare(field(b),'de'))
  return `<!DOCTYPE html><html lang="de-CH"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fragebogenauswertung · ${esc(month)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#f2f2ec;color:#192e29;font:16px/1.55 system-ui,sans-serif}main{max-width:1180px;margin:auto;padding:clamp(16px,4vw,54px)}header{border-top:6px solid #316254;padding:24px 0}h1{font:clamp(36px,5vw,65px)/1.08 Georgia,serif;margin:.25em 0}header p,section p{max-width:85ch}select{font:inherit;padding:7px;max-width:100%}section{background:#fff;padding:clamp(15px,3vw,30px);margin:16px 0;border:1px solid #d2d9cf;border-radius:10px}h2{font:28px/1.2 Georgia,serif;margin:0}section p{color:#41564e}.scroll{overflow-x:auto;max-height:60vh}table{border-collapse:separate;border-spacing:0;width:100%;text-align:left;font-variant-numeric:tabular-nums}th,td{padding:8px 10px;border-bottom:1px solid #dce2d8;white-space:nowrap}th{position:sticky;top:0;color:#294f42;background:#edf2e9}tr:nth-child(even){background:#f8f9f6}[hidden]{display:none}footer{word-break:break-word;color:#526159;font-size:.85rem}</style>
<main><header><div>Interne Testauswertung · ${esc(report.site.toUpperCase())} · ${esc(month)} UTC</div><h1>Fragebogen und Fachwahl</h1>
<p>Alle Zahlen stehen für Aufrufe oder Bearbeitungsabschnitte. Ab fünf Beobachtungen erscheinen Bereiche von fünf. Ein fehlender Eintrag kann auch eine kleine Gruppe bedeuten. Die Prozentbereiche berücksichtigen die gerundeten Zähler und Nenner.</p>
<label>Studienfeld <select id="field"><option value="">Alle Studienfelder</option>${fields.map(f => '<option value="'+esc(f)+'">'+esc(field(f))+'</option>').join('')}</select></label></header>
${sections.map(s => `<section><h2>${esc(s.title)}</h2><p>${esc(s.detail)}</p><div class="scroll"><table><thead><tr>${s.headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')}</tr></thead><tbody>${s.rows.map(r=>'<tr'+(r.field ? ' data-field="'+esc(r.field)+'"' : '')+'>'+r.cells.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table></div><p class="empty" ${s.rows.length ? 'hidden' : ''}>Keine ausweisbare Gruppe für diese Auswahl.</p></section>`).join('')}
<footer>Verfahren ${esc(report.version)}</footer></main><script>document.querySelector('select').onchange=e=>{for(const section of document.querySelectorAll('section')){let visible=false;for(const tr of section.querySelectorAll('tbody tr')){tr.hidden=!!(e.target.value&&tr.dataset.field&&tr.dataset.field!==e.target.value);if(!tr.hidden)visible=true}section.querySelector('.empty').hidden=visible}}</script></html>`
}

export async function writeDashboard(month: string, study: StudyReport) {
  if (!validMonth(month) || !STUDY_SITES.includes(study.site)) throw new Error('Invalid dashboard period or site')
  const dir = resolve('private-reports')
  await mkdir(dir,{ recursive:true,mode:0o700 })
  const temp = await mkdtemp(join(dir,'.study-'))
  const dest = join(dir,'fragebogen-'+study.site+'-'+month+'.html')
  try {
    await writeFile(join(temp,'report'),dashboardHtml(month,study),{ mode:0o600 })
    await rename(join(temp,'report'),dest)
  } finally { await rm(temp,{ recursive:true,force:true }) }
  return dest
}
