# Gent in 3D

[Open de interactieve kaart](https://hansf.github.io/gent-3d/)

De kaart combineert 19 deelmodellen en GRB-aanvullingen in één scène van 8 bij 9 km. Het gebied loopt in Lambert 72 van E 101000 tot 109000 en N 189600 tot 198600. De overzichtskaart schakelt bij het inzoomen over op lokale geometrie in 460 tegels van 400 m. De onderste rij is gedeeltelijk gevuld.

## Gebruik

Sleep om te verschuiven en scrol om te zoomen. Draai met de rechtermuisknop of met twee vingers. Zoek op een van de opgenomen plaatsnamen. De knop met de vier hoeken toont de volledige kaart.

## Bronnen en beperkingen

- Basiskaart Vlaanderen (GRB), Digitaal Vlaanderen. Voor de aanvullingen zijn gebouwen (GBG), water (WTZ) en wegen (WBN) gebruikt.
- Digitaal Hoogtemodel Vlaanderen II, Digitaal Vlaanderen. De aanvullende 46.631 gebouwvlakken gebruiken de mediaan van geldige hoogteverschillen tussen DSM en DTM in een venster van 5 bij 5 m rond een binnenpunt. Bij 1.713 vlakken zonder bruikbare waarden is 3 of 9 m toegepast op basis van de oppervlakte.
- De detailmodellen bevatten ook gegevens van Stad Gent en © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright).

Hoogtes, kleuren, verlichting en details zijn benaderingen. Aan grenzen kunnen hoogteverschillen en overlappingen voorkomen. De kaart is bedoeld voor visuele verkenning.

## Viewer

Serveer de map via HTTP met bijvoorbeeld `python3 -m http.server 8000`. De viewer gebruikt WebGL 2 en DecompressionStream. Om de JavaScript-bundel opnieuw te maken, installeer je three@0.188.0 en esbuild en voer je `npx esbuild src/main.js --bundle --minify --outfile=map.js` uit. De bronarchieven staan buiten deze repository.

## Zoeken en delen

De plaatsindex bevat 3.613 records uit het lokale project voxelgent (© [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)). Download de afgeleide gegevens via [places.json](places.json). Elke rij bevat de naam, x, z, het type en een eventuele alternatieve naam. De lokale oorsprong is E 104960, N 192800, met x naar het oosten en z naar het zuiden. De index gebruikt één representatief punt per straatnaam en ondersteunt geen huisnummers. De noordelijke en zuidelijke kaartrand vallen deels buiten de plaatsindex. Met de bronbestanden van voxelgent op hun oorspronkelijke locatie maakt `python3 src/places.py` de index opnieuw.

Met / open je de zoekbalk. Gebruik de pijltjestoetsen en Enter om een resultaat te kiezen. De deelknop kopieert een link met het middelpunt, de schaal, de draaihoek, de 2D- of 3D-stand en de zichtbaarheid van labels.

## GhentSkylines • KUIP

Zoek naar Gravensteen en kies **Volgende** voor een rondgang langs zes monumenten. De vereenvoudigde modellen van Gravensteen, Sint-Michielskerk, Sint-Niklaaskerk, het Belfort, Sint-Baafskathedraal en Sint-Jacobskerk komen uit de Godot-geometrie van KUIP. De vensters zijn omgezet naar losse driehoeken. Waar de bestaande kaart al gedetailleerde modellen had, bleven die behouden.

De plaatsbeschrijvingen komen uit KUIP. De zoekindex bevat ook 164 bruggen uit [Bruggen in Gent](https://data.stad.gent/explore/dataset/bruggen-gent/) van Stad Gent. In de aanvullingen tussen de oorspronkelijke modellen staan 18.280 gestileerde bomen op basis van [Locaties bomen Gent](https://data.stad.gent/explore/dataset/locaties-bomen-gent/) van Stad Gent, Groendienst. Beide stadsbronnen vallen onder de Modellicentie Gratis Hergebruik Vlaanderen v1.0. De groenvlakken komen uit KUIP op basis van © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright) (ODbL 1.0).

KUIP gebruikt dezelfde Lambert 72-projectie met een andere oorsprong. De omzetting is x + 40, z − 1200 en y − 10 meter, met een kleine terreincorrectie voor de kathedraal.

## Straatleven

[De tram op de Korenmarkt](https://hansf.github.io/gent-3d/#korenmarkt) · [De Leie aan de Graslei](https://hansf.github.io/gent-3d/#graslei) · [Markt op de Vrijdagmarkt](https://hansf.github.io/gent-3d/#vrijdagmarkt) · [Feest op de Kouter](https://hansf.github.io/gent-3d/#kouter) · [De ochtendspits aan Gent-Sint-Pieters](https://hansf.github.io/gent-3d/#gent-sint-pieters) · [Op de Watersportbaan](https://hansf.github.io/gent-3d/#watersportbaan)

Kies met Ontdek een van de zes illustratieve scènes. Op je telefoon herken je de knop aan de vier vakjes. Straatleven begint op de Korenmarkt. Kies met de pijltjes een andere locatie. Klik op de plaatsnaam om opnieuw te centreren, de maan om het avondlicht in te schakelen en Terug om de vorige kaartweergave te herstellen. Beweging start gepauzeerd als het apparaat minder beweging vraagt.

De scènes gebruiken Gent / Straatleven als basis. KUIP • Gent 3D levert de geanimeerde mensen, de Hermelijntram, gevels, kasseien, de Graslei, het standbeeld van Jacob van Artevelde, waterdieren, bomen, verlichting, pendelaars, de elektrische bus, watersporters en de feestopstelling op de Kouter. De posities van mensen en objecten zijn gekozen voor de voorstelling. De tram pendelt over een kort stuk spoor op basis van © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), lokale uitsnede van december 2026. De bewegingen volgen geen dienstregeling. Gevels, bestrating, licht en water zijn grafische interpretaties.

De viewer laadt de basismodellen op aanvraag uit street.bin (gzip). De startpositie en het aantal hoekpunten per object staan in src/props.json. Elk hoekpunt bevat drie little-endian int16-coördinaten in millimeters, drie sRGB-kleurbytes en een byte voor de beweging. src/life.js regelt de plaatsing en animatie. De extra modellen staan los van de 460 stadstegels.

De luidspreker schakelt de geluidsfragmenten uit Geluiden in. De zes omgevingslussen en de trambel zijn geluidseffecten uit het aangeleverde pakket. Ze zijn geen opnamen ter plaatse. Bij het verlaten van Straatleven wordt het geluid uitgeschakeld.

De nieuwe assets staan in `gent/`. Per locatie laadt de viewer een gzip-bundel met GLB-bestanden. De personages staan in één gedeelde bundel. Elke invoer bevat een nulbeëindigde naam, een little-endian uint32 met de lengte en de ongewijzigde GLB. `src/gent.js` koppelt de modellen aan de kaart. [Hergebruiksnota van de maker](gent/REUSE.txt).

Voer `python3 src/import_gent.py` uit vanuit de hoofdmap met Gent-3D.zip één map hoger en FFmpeg op het zoekpad om de locatiebundels en geluidsbestanden opnieuw te maken.
