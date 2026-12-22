// Transforme le fichier XMLTV en soirées : pour chaque chaîne, les programmes à afficher.
// Aucun accès réseau ici, pour pouvoir tester sans internet.

// Numérotation Arcom depuis le 6 juin 2025. Les chaînes d'info (13 à 16) sont absentes : pas de films.
// L'identifiant est celui du fichier XMLTV ; il garde parfois l'ancien nom de la chaîne.
export const CHAINES = [
  [1, 'TF1', 'TF1.fr'], [2, 'France 2', 'France2.fr'], [3, 'France 3', 'France3.fr'],
  [4, 'France 4', 'France4.fr'], [5, 'France 5', 'France5.fr'], [6, 'M6', 'M6.fr'],
  [7, 'Arte', 'Arte.fr'], [8, 'LCP', 'LaChaineParlementaire.fr'], [9, 'W9', 'W9.fr'],
  [10, 'TMC', 'TMC.fr'], [11, 'TFX', 'NT1.fr'], [12, 'Gulli', 'Gulli.fr'],
  [17, 'CStar', 'CStar.fr'], [18, 'T18', 'T18.fr'], [19, 'Novo19', 'NOVO19.fr'],
  [20, 'TF1 Séries Films', 'TF1SeriesFilms.fr'], [21, "L'Équipe", 'LEquipe21.fr'],
  [22, '6ter', '6ter.fr'], [23, 'RMC Story', 'Numero23.fr'],
  [24, 'RMC Découverte', 'RMCDecouverte.fr'], [25, 'RMC Life', 'Cherie25.fr'],
];

const MIN = 60_000;
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (tout, e) => {
    if (e[0] !== '#') return ENTITES[e] ?? tout;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : tout;
  })
  .replace(/\s+/g, ' ').trim();

// "20261222211000 +0100" -> millisecondes
export function lireDate(s) {
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/.exec(s ?? '');
  if (!m) return NaN;
  const [, a, mo, j, h, mi, se = '00', z = '+0000'] = m;
  return Date.parse(`${a}-${mo}-${j}T${h}:${mi}:${se}${z.slice(0, 3)}:${z.slice(3)}`);
}

const formatParis = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
export function paris(ms) {
  const p = Object.fromEntries(formatParis.formatToParts(ms).map((x) => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: `${p.hour}:${p.minute}` };
}
export function jourPlus(jour, n) {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Premier genre utilisable : la source glisse parfois du HTML (« Inédit » en couleur) dans ce champ.
function genre(corps) {
  const tous = [...corps.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/g)].map((m) => decoder(m[1]));
  return tous.find((g) => g && !g.includes('<')) ?? '';
}

export function lireXmltv(xml) {
  const programmes = [];
  for (const [, attrs, corps] of xml.matchAll(/<programme\b([^>]*)>([\s\S]*?)<\/programme>/g)) {
    const a = (n) => new RegExp(`\\b${n}="([^"]*)"`).exec(attrs)?.[1];
    const b = (n) => decoder(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`).exec(corps)?.[1] ?? '');
    const p = { chaine: a('channel'), debut: lireDate(a('start')), fin: lireDate(a('stop')), titre: b('title').replace(/ \*\d{4}$/, ''), genre: genre(corps) };
    if (p.chaine && p.titre && p.fin > p.debut) programmes.push(p);
  }
  return programmes.sort((x, y) => x.debut - y.debut);
}

// « Film de science fiction » oui, « Téléfilm » non. La source classe aussi beaucoup de films
// sous un genre seul (« Comédie », « Drame »...) : ils comptent s'ils durent au moins 70 minutes.
const GENRE_SEUL = /^(comédie( dramatique| musicale| romantique| policière)?|drame|mélodrame|western|thriller|policier|fantastique|horreur|science[- ]fiction|action\/aventures)$/i;
export const estFilm = (genre, duree = 0) => /^film(?![a-zà-ÿ])|^cinéma$/i.test(genre) || (duree >= 70 && GENRE_SEUL.test(genre));

// Minutes écoulées depuis 0 h du jour de la soirée (01:00 le lendemain = 1500).
function minutes(ms, jour) {
  const p = paris(ms);
  const [h, m] = p.heure.split(':').map(Number);
  return h * 60 + m + Math.round((Date.parse(p.jour) - Date.parse(jour)) / 86_400_000) * 1440;
}

export function soiree(programmes, jour) {
  // Épisodes d'une même série à la suite = un seul programme.
  const blocs = [];
  for (const p of programmes) {
    const debut = minutes(p.debut, jour);
    if (debut < 17 * 60 || debut > 27 * 60) continue;
    const avant = blocs.at(-1);
    if (avant && p.debut < avant.fin) continue; // doublon ou chevauchement du fichier
    if (avant && avant.titre === p.titre && !estFilm(p.genre, (p.fin - p.debut) / MIN) && p.debut - avant.fin <= 15 * MIN) {
      avant.fin = p.fin;
    } else blocs.push({ ...p });
  }
  // La soirée commence avec le premier programme d'au moins 35 min encore en cours à 21 h 40.
  const film = (b) => estFilm(b.genre, (b.fin - b.debut) / MIN);
  const candidats = blocs.filter((b) => b.fin - b.debut >= 35 * MIN
    && minutes(b.fin, jour) > 21 * 60 + 40 && minutes(b.debut, jour) <= 24 * 60 + 30);
  // Les deux parties de soirée, plus un film qui viendrait juste après.
  return candidats.filter((b, i) => i < 2 || (i === 2 && film(b))).map((b) => ({
    heure: paris(b.debut).heure,
    duree: Math.round((b.fin - b.debut) / MIN),
    titre: b.titre, film: film(b),
    genre: film(b) && GENRE_SEUL.test(b.genre) ? `Film, ${b.genre.toLowerCase()}` : b.genre,
  }));
}

export function construire(xml, maintenant = Date.now(), nbJours = 8) {
  const parChaine = Map.groupBy(lireXmltv(xml), (p) => p.chaine);
  const premier = jourPlus(paris(maintenant).jour, -1); // la veille sert après minuit
  const jours = [];
  for (let i = 0; i <= nbJours; i++) {
    const date = jourPlus(premier, i);
    const chaines = CHAINES.map(([numero, nom, id]) => ({ numero, nom, programmes: soiree(parChaine.get(id) ?? [], date) }));
    // Un jour à peine commencé dans le fichier n'est pas montré.
    if (chaines.filter((c) => c.programmes.length).length >= CHAINES.length / 2) jours.push({ date, chaines });
  }
  return { majLe: new Date(maintenant).toISOString(), jours };
}
