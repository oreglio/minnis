// The languages of the app. To add one: a line here, its file next to en.js, and a line in index.js.
// week: the letter before the number of a week. capitalDays: days keep their capital inside a sentence.
// dayDot: a dot after the number of a day. inDate: the months as they read after a day, when they change.
// first: what the very first start writes, the name of the second notebook and of the first list.
const list = text => text.split(' ');
// of: the word between a day, its month and the year.
export const LANGUAGES = {
  fr: {
    name: 'Français',
    reads: 'fr-FR',
    week: 'S',
    first: ['Perso', 'À trier'],
    days: list('dim. lun. mar. mer. jeu. ven. sam.'),
    longDays: list('Dimanche Lundi Mardi Mercredi Jeudi Vendredi Samedi'),
    months: list('janvier février mars avril mai juin juillet août septembre octobre novembre décembre'),
    shortMonths: list('janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.'),
  },
  en: {
    name: 'English',
    reads: 'en-US',
    week: 'W',
    capitalDays: true,
    first: ['Personal', 'To sort'],
    days: list('Sun Mon Tue Wed Thu Fri Sat'),
    longDays: list('Sunday Monday Tuesday Wednesday Thursday Friday Saturday'),
    months: list('January February March April May June July August September October November December'),
    shortMonths: list('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'),
  },
  de: {
    name: 'Deutsch',
    reads: 'de-DE',
    week: 'W',
    capitalDays: true,
    dayDot: true,
    first: ['Privat', 'Zu sortieren'],
    days: list('So. Mo. Di. Mi. Do. Fr. Sa.'),
    longDays: list('Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag'),
    months: list('Januar Februar März April Mai Juni Juli August September Oktober November Dezember'),
    shortMonths: list('Jan. Feb. März Apr. Mai Juni Juli Aug. Sept. Okt. Nov. Dez.'),
  },
  es: {
    name: 'Español',
    reads: 'es-ES',
    week: 'S',
    of: 'de ',
    first: ['Personal', 'Por clasificar'],
    days: list('dom. lun. mar. mié. jue. vie. sáb.'),
    longDays: list('Domingo Lunes Martes Miércoles Jueves Viernes Sábado'),
    months: list('enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'),
    shortMonths: list('ene. feb. mar. abr. may. jun. jul. ago. sept. oct. nov. dic.'),
  },
  it: {
    name: 'Italiano',
    reads: 'it-IT',
    week: 'S',
    first: ['Personale', 'Da ordinare'],
    days: list('dom. lun. mar. mer. gio. ven. sab.'),
    longDays: list('Domenica Lunedì Martedì Mercoledì Giovedì Venerdì Sabato'),
    months: list(
      'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre',
    ),
    shortMonths: list('gen. feb. mar. apr. mag. giu. lug. ago. set. ott. nov. dic.'),
  },
  pt: {
    name: 'Português',
    reads: 'pt-PT',
    week: 'S',
    of: 'de ',
    first: ['Pessoal', 'Por arrumar'],
    days: list('dom. seg. ter. qua. qui. sex. sáb.'),
    longDays: list('Domingo Segunda-feira Terça-feira Quarta-feira Quinta-feira Sexta-feira Sábado'),
    months: list('janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'),
    shortMonths: list('jan. fev. mar. abr. mai. jun. jul. ago. set. out. nov. dez.'),
  },
  nl: {
    name: 'Nederlands',
    reads: 'nl-NL',
    week: 'W',
    first: ['Privé', 'Te sorteren'],
    days: list('zo ma di wo do vr za'),
    longDays: list('Zondag Maandag Dinsdag Woensdag Donderdag Vrijdag Zaterdag'),
    months: list('januari februari maart april mei juni juli augustus september oktober november december'),
    shortMonths: list('jan feb mrt apr mei jun jul aug sep okt nov dec'),
  },
  cs: {
    name: 'Čeština',
    reads: 'cs-CZ',
    week: 'T',
    dayDot: true,
    inDate: list('ledna února března dubna května června července srpna září října listopadu prosince'),
    first: ['Osobní', 'K roztřídění'],
    days: list('ne po út st čt pá so'),
    longDays: list('Neděle Pondělí Úterý Středa Čtvrtek Pátek Sobota'),
    months: list('leden únor březen duben květen červen červenec srpen září říjen listopad prosinec'),
    shortMonths: list('led úno bře dub kvě čvn čvc srp zář říj lis pro'),
  },
};
// fr, or en for a language the app does not speak
export const knownLanguage = code => (Object.hasOwn(LANGUAGES, code) ? code : code ? 'en' : 'fr');
// From what the device says: fr-CA gives fr
export const deviceLanguage = tag => {
  const code = /^[a-z]+/i.exec(tag || '')?.[0].toLowerCase();
  return Object.hasOwn(LANGUAGES, code ?? '') ? code : 'en';
};
