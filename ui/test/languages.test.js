// Every language says everything English says: a text added to the page is missing nowhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EN_PATTERNS, EN_PHRASES } from '../src/i18n/en.js';
import { registerLanguages } from '../src/i18n/index.js';
import { addTranslations, setLanguage, translate } from '../src/i18n/language.js';
import { LANGUAGES, deviceLanguage, knownLanguage } from '../src/i18n/languages.js';
import { webTranslations } from '../src/web/translations.js';

// Texts with a number, a name or a date inside, as the page writes them
const SAMPLES = `
Version 0.46 disponible|Téléchargement, 40 %|17 Mo. Une copie de tes notes est faite juste avant.|1 habitude déplacée|3 habitudes copiées|5 habitudes supprimées
Toutes, 4|2 faites sur 5 aujourd’hui|3 de suite|depuis le 3 mars|à partir du 3 mars|jusqu’au 3 mars|Début : choisir|Fin : 3 mars 2027|La fois d’avant, 3 mars|Suivante, 3 mars|Passées, mars 2027
2 à venir, 1 passée|Créée 3 mars, prévue en S12, reportée 2 fois|Sans date, reportée 1 fois|mar. 5 mars, 6 fois|mar. 5. März, 6 fois|mar. 5 de marzo, 6 fois|Fait mar. 5|chaque lundi|tous les jours|1 bloc|9 blocs|1 faite ce jour|1 ligne choisie|2 lignes choisies|5 lignes choisies|À jour, 10:30
Le serveur refuse l’envoi (500).|Envoi impossible : x|Supprimer P01 ?|1 ligne et les notes libres seront supprimées avec.|3 lignes et les notes libres seront supprimées avec.|2 réunions gardées, sans projet.
P01 supprimé|archivée 3 mars|1 liste, 1 tâche ouverte|3 projets, 7 tâches ouvertes|2 planifiées, 1 en retard|3 en retard|1 choisi|4 choisies|Regrouper dans P01|Archives 3|2 archivés, avec leurs tâches
P02 dans P01, notes libres gardées dans Archives|Tout voir, 4 de plus|4 de plus|4 de plus ensuite|Et 12 de plus : précise ta recherche.|1 tâche ouverte|6 tâches ouvertes, archivé|2 ouvertes
1 an|2 ans|1 mois|6 mois|1 choisie : où la mettre ?|3 choisies : où les mettre ?|3 dans À faire|2 en priorité|2 déplacées dans l’autre carnet|2 déplacées : mar. 5|2 déplanifiées, de retour dans la liste
3 en attente, sans date|3 en attente, sans date, et 2 planifiées plus bas|1 faite sur 3, sans jour précis|1 ligne encore ouverte dedans.|4 lignes encore ouvertes dedans.|1 note, de la plus récente à la plus ancienne
2 pour aujourd’hui, 5 tâches ouvertes, 1 projet, 3 réunions|3 rangées dans P01|2 reportées|1 résultat|3 résultats|12 semaines, de S01 à S12|1 suite|2 supprimées|2 sélectionnées|3 traits entourés|3 traits gommés|3 faites
3 sans date, à retrouver dans B01|1 tâche rangée dans P01, sans date|2 tâches sorties de sa liste|2 tâches faites|1 tâche en priorité aujourd’hui|2 tâches sans date|2 tâches pour aujourd’hui|5 tâches pour cette semaine|2 tâches pour semaine S12
1 tâche|4 tâches|1 écrit pas encore lu|3 écrits à lire|3, rien à recopier|3 aujourd’hui|Work : 3 aujourd’hui|2 à faire, 1 réu.|1 réunion, 3 tâches|mar. 5 / 1 faite sur 3|mar. 5 / 2 tâches reportées automatiquement
3 en vue|2 masquées|1 faite|Archiver P01 ?|Renommer P01|Déplacer les 3 lignes à quelle date ?|Encore 2 après validation.|Ouvertes 3|Sans date 2|Faites mar. 5|Lecture en cours, 1 sur 3…|Lecture de ton écriture, encore 3…
La lecture a échoué : x|Les garder actives, dans P01|Lu : rien de lisible|Pour mar. 5, cochée mer. 6|Prévue en S12, reportée depuis|Prévue mar. 5, reportée depuis, cochée mer. 6|Sans date, cochée mer. 6|Pleine page, 3 pages|Projet P01|PROJET P01
Ranger les 3|Rangée dans Notes, aujourd’hui|Rangée dans P01|S12 / 2027 / BILAN|S12 / 2027 / TÂCHES|Semaine : 3|Semaine S12|archivé / S12 / 2027 / BILAN|projet, archivé mar. 5|ce sera pour mar. 5|Titre de S12|1 semaine dans ce carnet|53 semaines en 2026
S01 à S12, sur 30 semaines dans ce carnet|lun. 1 au dim. 7 mars|réunion x|À ranger : 3|Bilan S12|‹ Notes P01|dernière copie mar. 5|1 agenda relié|3 agendas reliés|1 événement lu|3 événements lus|5 événements lus|Pas enregistré : x|Enregistré dans Téléchargements/Minnis : x|Restauration refusée : x
Sauvegarde impossible : x|Notes de projet P01, page 2, autre carnet|Minnis 0.44, Encre rapide active, 3 traits, Bouton du stylet vu|Chaque lundi|Un lundi sur deux|Le 1er du mois|Le 12 du mois|à jour à 10:30|à jour le 3 mars à 10:30
Le serveur ne répond pas comme prévu (500).|Mise à jour impossible : x|Restauration refusée, cette sauvegarde est abîmée : x. Tes notes d’avant sont revenues.`
  .trim()
  .split(/[|\n]/);

registerLanguages();
addTranslations('en', webTranslations);
const others = Object.keys(LANGUAGES).filter(code => !['fr', 'en'].includes(code));
const load = async code => {
  const { PHRASES, PATTERNS } = await import(`../src/i18n/${code}.js`);
  return { PHRASES, PATTERNS };
};

for (const code of others)
  test(`${code}: nothing missing, nothing left over`, async () => {
    const { PHRASES, PATTERNS } = await load(code),
      wanted = new Set([...Object.keys(EN_PHRASES), ...Object.keys(webTranslations)]);
    assert.deepEqual(
      [...wanted].filter(k => !PHRASES[k]?.trim()),
      [],
      'phrases missing',
    );
    assert.deepEqual(
      Object.keys(PHRASES).filter(k => !wanted.has(k)),
      [],
      'phrases no longer used',
    );
    assert.deepEqual(
      PATTERNS.map(([regex]) => String(regex)),
      EN_PATTERNS.map(([regex]) => String(regex)),
      'patterns: the same as English, in the same order',
    );
  });

for (const code of ['en', ...others])
  test(`${code}: texts with a number or a name inside`, () => {
    setLanguage(code);
    const seen = [];
    globalThis.window.folioMiss = { add: t => seen.push(t) };
    const out = SAMPLES.map(t => [t, translate(t)]);
    delete globalThis.window.folioMiss;
    if (process.env.SHOW == code) console.log(out.map(l => l.join('  →  ')).join('\n'));
    assert.deepEqual(
      seen.filter(t => SAMPLES.includes(t)),
      [],
    );
    assert.deepEqual(
      out.filter(([, t]) => /undefined|null|NaN/.test(t)),
      [],
    );
    setLanguage('fr');
  });

test('each language has its days and months', () => {
  for (const [code, l] of Object.entries(LANGUAGES))
    assert.deepEqual(
      [l.days, l.longDays, l.months, l.shortMonths, l.first].map(x => x.length),
      [7, 7, 12, 12, 2],
      code,
    );
});

test('the language of the device, or else English', () => {
  assert.deepEqual(['cs-CZ', 'fr_CA', 'DE', 'ja-JP', '', undefined].map(deviceLanguage), [
    'cs',
    'fr',
    'de',
    'en',
    'en',
    'en',
  ]);
  assert.deepEqual(['nl', 'xx', undefined].map(knownLanguage), ['nl', 'en', 'fr']);
});

test('no text hides behind an arrow or a sign: they are set aside before the search', () => {
  assert.deepEqual(
    [...Object.keys(EN_PHRASES), ...Object.keys(webTranslations)].filter(k => /^[‹↻✓+→]|[▾›]$/.test(k)),
    [],
  );
});
