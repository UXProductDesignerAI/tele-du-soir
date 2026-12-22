import test from 'node:test';
import assert from 'node:assert/strict';
import { construire, soiree, lireXmltv, estFilm, lireDate, paris } from '../scripts/soirees.mjs';

const p = (d, f, titre, genre = 'Magazine', ch = 'TF1.fr', z = '+0100') =>
  `<programme start="${d}00 ${z}" stop="${f}00 ${z}" channel="${ch}"><title lang="fr">${titre}</title><category lang="fr">${genre}</category></programme>`;
const soir = (...x) => soiree(lireXmltv(x.join('')), '2026-12-22');
const titres = (r) => r.map((x) => `${x.heure} ${x.titre}`);

test('journal et météo écartés, les deux films sont gardés', () => {
  const r = soir(p('202612222000', '202612222045', 'Journal'), p('202612222045', '202612222050', 'Météo'),
    p('202612222110', '202612222315', 'Film A', 'Film de science fiction'), p('202612222315', '202612230110', 'Film B', 'Film'));
  assert.deepEqual(titres(r), ['21:10 Film A', '23:15 Film B']);
  assert.ok(r.every((x) => x.film));
  assert.equal(r[0].duree, 125);
});
test('les épisodes à la suite sont regroupés', () => {
  const r = soir(p('202612222110', '202612222200', 'Série', 'Série'), p('202612222205', '202612222300', 'Série', 'Série'), p('202612222300', '202612230030', 'Débat'));
  assert.deepEqual(titres(r), ['21:10 Série', '23:00 Débat']);
});
test('un troisième programme ne s’affiche que si c’est un film', () => {
  const a = [p('202612222100', '202612222200', 'A'), p('202612222200', '202612222310', 'B')];
  assert.equal(soir(...a, p('202612222310', '202612230100', 'C')).length, 2);
  assert.equal(soir(...a, p('202612222310', '202612230100', 'C', 'Film policier')).length, 3);
});
test('un direct commencé à 19 h 30 et un film après minuit', () => {
  const r = soir(p('202612221930', '202612222230', 'Direct', 'Sport'), p('202612230015', '202612230200', 'Film tardif', 'Film'));
  assert.deepEqual(titres(r), ['19:30 Direct', '00:15 Film tardif']);
});
test('les doublons du fichier sont ignorés', () => {
  const x = p('202612222110', '202612222310', 'Film A', 'Film');
  assert.equal(soir(x, x).length, 1);
});
test('téléfilm n’est pas film', () => {
  assert.ok(estFilm('Film') && estFilm('Film d\'animation'));
  assert.ok(!estFilm('Téléfilm') && !estFilm('Filmographie') && !estFilm(''));
});
test('entités XML et fuseaux horaires, été compris', () => {
  assert.equal(lireXmltv(p('202612222110', '202612222310', 'Tom &amp; l&#39;ours'))[0].titre, "Tom & l'ours");
  assert.equal(paris(lireDate('20260701191000 +0000')).heure, '21:10');
});
test('un fichier vide ne donne aucun jour', () => {
  assert.equal(construire('<tv></tv>', Date.parse('2026-12-22T12:00Z')).jours.length, 0);
});
test('un programme du surlendemain à minuit ne remonte pas dans la soirée', () => {
  const r = soir(p('202612222110', '202612230035', 'Long'), p('202612240010', '202612240200', 'Autre jour', 'Film'));
  assert.deepEqual(titres(r), ['21:10 Long']);
});
test('une comédie longue est un film, une courte non', () => {
  const r = soir(p('202612222110', '202612222335', 'Longue', 'Comédie'), p('202612222335', '202612230015', 'Courte', 'Comédie'));
  assert.deepEqual(r.map((x) => [x.film, x.genre]), [[true, 'Film, comédie'], [false, 'Comédie']]);
});
test('HTML dans le genre et année accolée au titre', () => {
  const x = lireXmltv(p('202612222110', '202612222310', 'Lucky Luke *2026', '&lt;span&gt;Inédit&lt;/span&gt;</category><category>Série'))[0];
  assert.deepEqual([x.titre, x.genre], ['Lucky Luke', 'Série']);
});
