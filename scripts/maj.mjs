// Télécharge le programme TNT et écrit site/programme.json.
// En cas de problème, sort en erreur sans toucher au fichier existant.
import { writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { construire, paris } from './soirees.mjs';

const SOURCE = 'https://xmltvfr.fr/xmltv/xmltv_tnt.xml.gz';
const rep = await fetch(SOURCE, { signal: AbortSignal.timeout(60_000), headers: { 'user-agent': 'tele-du-soir (GitHub Actions)' } });
if (!rep.ok) throw new Error(`Source indisponible : HTTP ${rep.status}`);
let octets = Buffer.from(await rep.arrayBuffer());
if (octets[0] === 0x1f && octets[1] === 0x8b) octets = gunzipSync(octets, { maxOutputLength: 100_000_000 });

const donnees = construire(octets.toString('utf8'));
const jour = paris(Date.now()).jour;
if (!donnees.jours.some((j) => j.date === jour)) throw new Error(`Le fichier reçu ne contient pas la soirée du ${jour}`);

await writeFile(new URL('../site/programme.json', import.meta.url), JSON.stringify(donnees));
const soir = donnees.jours.find((j) => j.date === jour);
console.log(`${donnees.jours.length} jours écrits. Ce soir :`);
for (const c of soir.chaines) console.log(`${c.numero} ${c.nom} : ${c.programmes.map((p) => `${p.heure} ${p.titre}${p.film ? ' [film]' : ''}`).join(' | ') || '(rien trouvé)'}`);
