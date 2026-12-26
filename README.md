# Snowboard

Arcade-Snowboardspiel im Browser. Ein ganzer Berg vom Gipfel bis in die Großstadt, mit Tricks, Rails, Boost, Wingsuit, Lawine und Geheimwegen.

**Spielen:** https://vrilyassluxion.github.io/snowboard/

**Ohne Internet:** `download/Snowboard-v2.html` herunterladen und doppelklicken.

## Strecken

| Bereich | Strecken |
|---|---|
| Gipfel | Sternengrat, Eisbruch, Lawinenhang |
| Berg | Große Schlucht, Abendwald, Super-Pipe-Pass |
| Tal | Nebeldorf, Gletscherbrücken, Großstadt |

Freigeschaltet wird von unten nach oben. Am Ende wartet das All Mountain Race über den ganzen Berg.
Dazu kommen 7 ausgeschilderte Nebenwege und 4 versteckte Tunnel.

## Steuerung

| Was | Tastatur | PS4-Controller |
|---|---|---|
| Lenken, in der Luft drehen | Pfeile oder A D | Linker Stick |
| Flips | Pfeile hoch/runter | Linker Stick |
| Springen (halten, loslassen) | Leertaste | X |
| Boost | Umschalt | Viereck |
| Wingsuit | E | Dreieck |
| Grabs, Über-Tricks | 1 2 3 4 | L1 R1 L2 R2 |
| Zurück auf die Piste | R | Kreis |
| Nach hinten schauen | B | R3 |
| Pause | Esc | Options |

## Grafik

Im Menü unter „Grafik“ gibt es vier Stufen (Schwacher PC, Mittlerer PC, Starker PC, Mit Grafikkarte). Jeder Wert lässt sich auch einzeln einstellen.

## Aufbau des Codes

Reines JavaScript ohne Build-Schritt, Klassen in `js/`:

| Datei | Aufgabe |
|---|---|
| `01-config.js` | Strecken, Trainer, Wetter, Grafikstufen, Spielstand |
| `02-util.js` | Mathe, Rauschen, Geometrie, Texturen |
| `03-course.js` | Der Berg als reine Mathematik (Physik und Grafik fragen beide hier) |
| `04-world.js`, `04b-city.js` | Gelände, Bäume, Brücken, Dorf, Großstadt |
| `05-weather.js`, `05b-post.js` | Himmel, Wetter, Leuchten, Schneespur |
| `06-riders.js` | Fahrerfiguren |
| `07-player.js` | Fahrphysik |
| `08-tricks.js` | Punkte, Kombos, Power-ups, Lawine |
| `09-input-audio.js` | Tastatur, Controller, Touch, Klänge |
| `10-ui.js`, `11-main.js` | Menü, Anzeige, Spielablauf |

Einzeldatei neu bauen: `python3 tools/build.py`

3D-Bibliothek: [three.js](https://threejs.org) (MIT-Lizenz, siehe `lib/three-LICENSE.txt`).
