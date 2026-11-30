import { formaterJour } from '../../domain/dates'
import { formaterEcart, formaterFCFA } from '../../domain/format'
import { LIBELLES_MOYENS, MOYENS, type MoyenPaiement } from '../../domain/types'
import { calculerKpis, constats, ecartsParMoyen, pointsParJour, repartitionMoyens, tendance, type Kpis, type PointJour } from '../analyse'
import type { Journee } from '../historique'
import CarteGraphique from './CarteGraphique'
import GraphiqueEcartsMoyen from './GraphiqueEcartsMoyen'
import { COULEURS_MOYENS } from './dessin'
import GraphiqueJours from './GraphiqueJours'
import Tendance from './Tendance'

interface Props {
  journees: Journee[]
  precedentes: Journee[]
  /** « les 7 jours précédents », « 2025 »… ; null si aucune comparaison possible. */
  libellePrecedente: string | null
  /** « du 01/11/2026 au 30/11/2026 » */
  libellePeriode: string
  onOuvrir: (date: string) => void
  onFiltrerMoyen: (moyen: MoyenPaiement) => void
}

type Sens = 'bon' | 'mauvais' | 'neutre'
interface Delta {
  /** Sens de la variation (la flèche). */
  direction: 'hausse' | 'baisse' | 'stable'
  texte: string
  /** Bon ou mauvais pour la pharmacie (la couleur, doublée d'un texte pour les lecteurs d'écran). */
  sens: Sens
}

const pourcent = (v: number) => `${Math.round(v * 100)} %`
const signe = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '±')
const STABLE: Delta = { direction: 'stable', texte: 'stable', sens: 'neutre' }

function variation(actuel: number, avant: number, hausseBonne: boolean | null, suffixe = ''): Delta {
  if (avant === 0) return { direction: 'stable', texte: 'pas de comparaison possible', sens: 'neutre' }
  const arrondi = Math.round(((actuel - avant) / Math.abs(avant)) * 100)
  if (arrondi === 0) return STABLE
  const hausse = arrondi > 0
  return {
    direction: hausse ? 'hausse' : 'baisse',
    texte: `${signe(arrondi)}${Math.abs(arrondi)} %${suffixe}`,
    sens: hausseBonne === null ? 'neutre' : hausse === hausseBonne ? 'bon' : 'mauvais',
  }
}

function deltas(k: Kpis, p: Kpis | null): Record<'encaisse' | 'ecartNet' | 'taux' | 'moyen', Delta | null> {
  if (!p || p.nbJournees === 0 || k.nbJournees === 0) return { encaisse: null, ecartNet: null, taux: null, moyen: null }
  const avantNet = Math.abs(p.ecartNet)
  const maintenantNet = Math.abs(k.ecartNet)
  const ecartNet: Delta =
    maintenantNet === avantNet
      ? STABLE
      : {
          direction: maintenantNet < avantNet ? 'baisse' : 'hausse',
          texte: `${maintenantNet < avantNet ? 'plus proche de 0' : 'plus éloigné de 0'} · avant ${formaterEcart(p.ecartNet)}`,
          sens: maintenantNet < avantNet ? 'bon' : 'mauvais',
        }
  const points = Math.round(((k.tauxSansEcart ?? 0) - (p.tauxSansEcart ?? 0)) * 100)
  return {
    // Les périodes n'ont pas forcément le même nombre de journées : on compare la moyenne par journée.
    // Indicateur d'activité : la variation est affichée sans jugement (couleur neutre).
    encaisse: variation(k.encaisse / k.nbJournees, p.encaisse / p.nbJournees, null, ' par journée'),
    ecartNet,
    taux: points === 0 ? STABLE : { direction: points > 0 ? 'hausse' : 'baisse', texte: `${signe(points)}${Math.abs(points)} pts`, sens: points > 0 ? 'bon' : 'mauvais' },
    moyen: variation(k.ecartMoyen ?? 0, p.ecartMoyen ?? 0, false),
  }
}

const FLECHES = { hausse: '▲', baisse: '▼', stable: '●' } as const
const JUGEMENT: Record<Sens, string> = { bon: ' (amélioration)', mauvais: ' (dégradation)', neutre: '' }

function Tuile({ libelle, valeur, detail, delta, comparaison, serie, libelleSerie }: { libelle: string; valeur: string; detail: string; delta: Delta | null; comparaison: string | null; serie: number[]; libelleSerie: string }) {
  return (
    <div className="tuile-kpi">
      <div className="tuile-entete">
        <p className="tuile-libelle">{libelle}</p>
        <Tendance valeurs={serie} libelle={libelleSerie} />
      </div>
      <p className="tuile-valeur">{valeur}</p>
      <p className="tuile-detail">{detail}</p>
      {delta && comparaison && (
        <p className={`tuile-delta ${delta.sens}`}>
          <span className="fleche" aria-hidden="true">{FLECHES[delta.direction]}</span>
          {delta.texte} <span className="tuile-vs">vs {comparaison}</span>
          <span className="visuellement-cache">{JUGEMENT[delta.sens]}</span>
        </p>
      )}
    </div>
  )
}

function Cle({ couleur }: { couleur: string }) {
  return <span className="cle-ligne" style={{ background: couleur }} aria-hidden="true" />
}

export default function Analyse({ journees, precedentes, libellePrecedente, libellePeriode, onOuvrir, onFiltrerMoyen }: Props) {
  const points = pointsParJour(journees)
  const k = calculerKpis(journees)
  const d = deltas(k, libellePrecedente ? calculerKpis(precedentes) : null)
  const repartition = repartitionMoyens(journees)
  const parMoyen = ecartsParMoyen(journees)
  const nbCorrigees = points.filter((p) => p.corrigee).length
  const noteCorrige = nbCorrigees > 0 ? ` Écarts corrigés pour ${nbCorrigees} journée${nbCorrigees > 1 ? 's' : ''}.` : ''
  const nomMoyen = (m: MoyenPaiement) => (m === 'wave' || m === 'orange_money' ? LIBELLES_MOYENS[m] : LIBELLES_MOYENS[m].toLowerCase())
  const aRetenir = constats(journees, nomMoyen, (v) => formaterEcart(v))
  const tendanceTexte = 'Évolution jour par jour sur la période'

  return (
    <div className="analyse">
      <p className="contexte-analyse">
        <strong>{libellePeriode.charAt(0).toUpperCase() + libellePeriode.slice(1)}</strong> · {k.nbJournees} journée{k.nbJournees > 1 ? 's' : ''}
        {libellePrecedente ? ` · comparaison avec ${libellePrecedente}` : ''}
      </p>

      {aRetenir.length > 0 && (
        <section className="a-retenir" aria-labelledby="a-retenir-titre">
          <h3 id="a-retenir-titre">À retenir</h3>
          <ul>
            {aRetenir.map((c) => (
              <li key={c.texte} className={`constat ${c.ton}`}>
                <span className="constat-icone" aria-hidden="true">{c.ton === 'alerte' ? '!' : c.ton === 'positif' ? '✓' : 'i'}</span>
                <span>{c.texte}</span>
                {c.date && (
                  <button type="button" className="lien" onClick={() => onOuvrir(c.date!)}>
                    Ouvrir la journée
                  </button>
                )}
                {c.moyen && (
                  <button type="button" className="lien" onClick={() => onFiltrerMoyen(c.moyen!)}>
                    Voir ces journées
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <h3 className="titre-section">Indicateurs clés</h3>
      <div className="kpis">
        <Tuile libelle="Encaissé" valeur={formaterFCFA(k.encaisse)} detail={`attendu ${formaterFCFA(k.attendu)}`} delta={d.encaisse} comparaison={libellePrecedente} serie={tendance(journees, 'encaisse')} libelleSerie={`${tendanceTexte} : encaissé`} />
        <Tuile
          libelle="Écart net"
          valeur={k.ecartNet === 0 ? formaterFCFA(0) : formaterEcart(k.ecartNet)}
          detail="encaissé − attendu"
          delta={d.ecartNet}
          comparaison={libellePrecedente}
          serie={tendance(journees, 'ecartNet')}
          libelleSerie={`${tendanceTexte} : écart net`}
        />
        <Tuile
          libelle="Journées sans écart"
          valeur={k.tauxSansEcart === null ? '–' : pourcent(k.tauxSansEcart)}
          detail={`${journees.filter((j) => j.type === 'aucun').length} sur ${k.nbJournees}`}
          delta={d.taux}
          comparaison={libellePrecedente}
          // Valeur oui/non par journée : une courbe serait illisible, on n'en affiche pas.
          serie={[]}
          libelleSerie=""
        />
        <Tuile
          libelle="Écart moyen par journée"
          valeur={k.ecartMoyen === null ? '–' : formaterFCFA(k.ecartMoyen)}
          detail="total des écarts ÷ journées"
          delta={d.moyen}
          comparaison={libellePrecedente}
          serie={tendance(journees, 'ecartTotal')}
          libelleSerie={`${tendanceTexte} : total des écarts`}
        />
      </div>

      <h3 className="titre-section">Jour par jour</h3>
      <div className="grille-graphiques">
        <CarteGraphique
          titre="Manques et excédents par jour"
          sousTitre={`En FCFA. Les manques sous la ligne, les excédents au-dessus.${noteCorrige}`}
          legende={[
            { libelle: 'Manques', couleur: 'var(--manque)' },
            { libelle: 'Excédents', couleur: 'var(--excedent)' },
          ]}
          tableau={
            <table className="tableau-donnees">
              <thead>
                <tr><th>Date</th><th className="nombre">Manques</th><th className="nombre">Excédents</th><th className="nombre">Net</th></tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.date}>
                    <td>{formaterJour(p.date)}{p.corrigee ? ' (corrigé)' : ''}</td>
                    <td className="nombre">{p.manques ? formaterEcart(p.manques) : '–'}</td>
                    <td className="nombre">{p.excedents ? formaterEcart(p.excedents) : '–'}</td>
                    <td className="nombre">{p.manques + p.excedents ? formaterEcart(p.manques + p.excedents) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <GraphiqueJours<PointJour>
            points={points}
            date={(p) => p.date}
            positifs={(p) => [{ cle: 'excedents', valeur: p.excedents, couleur: 'var(--excedent)' }]}
            negatifs={(p) => [{ cle: 'manques', valeur: p.manques, couleur: 'var(--manque)' }]}
            description={`Manques et excédents par jour sur ${points.length} journées. Flèches pour parcourir, Entrée pour ouvrir la journée. Détail dans « Voir les données ».`}
            onChoisir={(p) => onOuvrir(p.date)}
            infobulle={(p) => (
              <>
                <p className="infobulle-titre">{formaterJour(p.date)}{p.corrigee ? ' · corrigé' : ''}</p>
                <p><Cle couleur="var(--manque)" />{p.manques ? <><strong>{formaterEcart(p.manques)}</strong> manques</> : 'aucun manque'}</p>
                <p><Cle couleur="var(--excedent)" />{p.excedents ? <><strong>{formaterEcart(p.excedents)}</strong> excédents</> : 'aucun excédent'}</p>
              </>
            )}
          />
        </CarteGraphique>

        <CarteGraphique
          titre="Encaissements par jour"
          sousTitre="En FCFA, par moyen de paiement (corrections comprises)."
          legende={MOYENS.map((m) => ({ libelle: LIBELLES_MOYENS[m], couleur: COULEURS_MOYENS[m] }))}
          tableau={
            <table className="tableau-donnees">
              <thead>
                <tr><th>Date</th>{MOYENS.map((m) => <th key={m} className="nombre">{LIBELLES_MOYENS[m]}</th>)}<th className="nombre">Total</th></tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.date}>
                    <td>{formaterJour(p.date)}</td>
                    {MOYENS.map((m) => <td key={m} className="nombre">{formaterFCFA(p.encaisse[m])}</td>)}
                    <td className="nombre">{formaterFCFA(p.totalEncaisse)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <GraphiqueJours<PointJour>
            points={points}
            date={(p) => p.date}
            positifs={(p) => MOYENS.map((m) => ({ cle: m, valeur: p.encaisse[m], couleur: COULEURS_MOYENS[m] }))}
            description={`Encaissements par jour et par moyen de paiement sur ${points.length} journées. Flèches pour parcourir, Entrée pour ouvrir la journée. Détail dans « Voir les données ».`}
            onChoisir={(p) => onOuvrir(p.date)}
            infobulle={(p) => (
              <>
                <p className="infobulle-titre">{formaterJour(p.date)}</p>
                <p><strong>{formaterFCFA(p.totalEncaisse)}</strong> au total</p>
                {[...MOYENS].reverse().map((m) => (
                  <p key={m}><Cle couleur={COULEURS_MOYENS[m]} /><strong>{formaterFCFA(p.encaisse[m])}</strong> {LIBELLES_MOYENS[m]}</p>
                ))}
              </>
            )}
          />
        </CarteGraphique>

      </div>

      <h3 className="titre-section">Par moyen de paiement</h3>
      <div className="grille-graphiques">
        <CarteGraphique
          titre="Répartition des encaissements"
          sousTitre="Part de chaque moyen de paiement sur la période."
          tableau={
            <table className="tableau-donnees">
              <thead><tr><th>Moyen</th><th className="nombre">Montant</th><th className="nombre">Part</th></tr></thead>
              <tbody>
                {repartition.map((r) => (
                  <tr key={r.moyen}><td>{LIBELLES_MOYENS[r.moyen]}</td><td className="nombre">{formaterFCFA(r.montant)}</td><td className="nombre">{pourcent(r.part)}</td></tr>
                ))}
              </tbody>
            </table>
          }
        >
          <div className="barre-repartition" role="img" aria-label={repartition.map((r) => `${LIBELLES_MOYENS[r.moyen]} ${pourcent(r.part)}`).join(', ')}>
            {repartition.filter((r) => r.montant > 0).map((r) => (
              <div
                key={r.moyen}
                className="bloc-repartition"
                style={{ flexGrow: r.part, background: COULEURS_MOYENS[r.moyen] }}
                title={`${LIBELLES_MOYENS[r.moyen]} : ${formaterFCFA(r.montant)} (${pourcent(r.part)})`}
              >
                {r.part >= 0.08 && <span>{pourcent(r.part)}</span>}
              </div>
            ))}
          </div>
          {/* La légende donne les noms et les montants ; les parts sont écrites sur la barre. */}
          <ul className="legende-montants">
            {repartition.map((r) => (
              <li key={r.moyen}>
                <span className="legende-cle" style={{ background: COULEURS_MOYENS[r.moyen] }} aria-hidden="true" />
                <span className="legende-nom">{LIBELLES_MOYENS[r.moyen]}</span>
                <span className="legende-montant">{formaterFCFA(r.montant)}</span>
              </li>
            ))}
          </ul>
        </CarteGraphique>

        <CarteGraphique
          titre="Écarts par moyen de paiement"
          sousTitre="Cumul sur la période, du moyen le plus touché au moins touché. Cliquer sur un moyen pour voir ses journées en écart."
          legende={[
            { libelle: 'Manques', couleur: 'var(--manque)' },
            { libelle: 'Excédents', couleur: 'var(--excedent)' },
          ]}
          tableau={
            <table className="tableau-donnees">
              <thead><tr><th>Moyen</th><th className="nombre">Manques</th><th className="nombre">Excédents</th><th className="nombre">Journées en écart</th></tr></thead>
              <tbody>
                {parMoyen.map((r) => (
                  <tr key={r.moyen}>
                    <td>{LIBELLES_MOYENS[r.moyen]}</td>
                    <td className="nombre">{r.manques ? formaterEcart(r.manques) : '–'}</td>
                    <td className="nombre">{r.excedents ? formaterEcart(r.excedents) : '–'}</td>
                    <td className="nombre">{r.nbJournees}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <GraphiqueEcartsMoyen lignes={parMoyen} onChoisir={onFiltrerMoyen} />
        </CarteGraphique>
      </div>
    </div>
  )
}
