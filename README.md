# Télé du soir

Ce qui passe ce soir sur 21 chaînes gratuites de la TNT, et les jours suivants. La page s'ouvre sur la soirée du jour. Chaque chaîne montre ses deux programmes de la soirée.

## L'installer sur son téléphone

iPhone : ouvrir la page dans Safari, Partager, « Sur l'écran d'accueil ». Android : ouvrir dans Chrome, menu, « Ajouter à l'écran d'accueil ».

## Comment ça marche

Trois fois par jour, GitHub Actions télécharge le fichier TNT de [XML TV Fr](https://xmltvfr.fr/), en garde les soirées et publie `site/programme.json` avec la page. Il n'y a ni compte, ni cookie, ni mesure d'audience.

- `site/` : la page publiée
- `scripts/soirees.mjs` : le choix des programmes de la soirée et la liste des chaînes
- `scripts/maj.mjs` : le téléchargement
- `tests/` : `node --test`

## Limites

Les horaires sont ceux annoncés par les chaînes. Les chaînes d'information (13 à 16) sont absentes. Un film est reconnu au genre indiqué dans le fichier : si la source se trompe, la page aussi.

Le code est sous licence MIT. La police Jost est sous licence SIL OFL (`site/jost-LICENSE.txt`). Cette licence ne couvre pas les données de programmes, qui appartiennent à leurs éditeurs. La page n'en reprend que le titre, l'heure, la durée et le genre.
