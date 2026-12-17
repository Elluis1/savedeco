# Formato de Cookie Clicker

El export es el string que arma `Game.WriteSave` y que `Game.LoadSave` vuelve a abrir. Lo confirmamos en el `main.js` del juego (espejo público [ozh/cookieclicker](https://github.com/ozh/cookieclicker/blob/master/main.js), el mismo que sirve [orteil.dashnet.org](https://orteil.dashnet.org/cookieclicker/)) y en la tabla de la wiki, revisada para la 2.052: [Save — Cookie Clicker Wiki](https://cookieclicker.wiki.gg/wiki/Save).

Los nombres en español salen de la localización oficial, `http://orteil.dashnet.org/cookieclicker/loc/ES.js`, bajada el 2026-10-19. Si ahí la traducción es `/`, usamos el nombre en inglés. La primera letra se muestra en mayúscula cuando el oficial arranca en minúscula (`consola Javascript` se ve como `Consola Javascript`).

## El sobre

1. `WriteSave(1)` hace `escape(utf8_to_b64(plano) + '!END!')`. Por eso a veces ves `%3D` y `%21END%21` en vez de `==!END!`.
2. Sacamos el escape de URL (también `%uXXXX`, que es lo que produce `escape` con caracteres no ASCII).
3. Ignoramos espacios, saltos de línea y espacios de ancho cero pegados al copiar, y los sacamos antes de decodificar el escape de URL. Así un `%2B` o un `!END!` partido por el pegado sigue siendo el cierre o el relleno, no un código dañado.
4. Cortamos en `!END!`. Si no está, igual intentamos leer y dejamos una advertencia.
5. Decodificamos Base64 a UTF-8 con el mismo camino que `b64_to_utf8` del juego.

Adentro, las secciones van separadas por `|`. Dentro de una sección, los campos van por `;`, salvo los bitfields de la versión actual, que son una tira de `0` y `1` sin separador. `pack3` hoy devuelve el texto tal cual: el comentario del fuente dice que el empaquetado viejo corrompía saves.

| Índice | Sección | Qué es |
| --- | --- | --- |
| 0 | Versión | `Game.version`, por ejemplo `2.053` |
| 1 | Reservada | Vacía. El fuente dice “just in case we need some more stuff here” |
| 2 | Partida | Fechas, nombre, semilla, apariencia de Tú |
| 3 | Opciones | Bitfield de preferencias |
| 4 | Estadísticas | Galletas, prestigio, terrones y el resto |
| 5 | Edificios | Uno por `;`, campos por `,` |
| 6 | Mejoras | Dos bits por id: desbloqueada, comprada |
| 7 | Logros | Un bit por id |
| 8 | Efectos | Buffs activos al guardar |
| 9 | Mods | Datos de mods y, en Steam, la lista `META` |

Una versión anterior a 2.0046 guarda las opciones, las mejoras y los logros con `unpack2` (grupos de 14 bits). Antes de 1.0502 el juego usaba `unpack` o `UncompressLargeBin`, y antes de 1.035 las mejoras venían como `desbloqueada,comprada` separado por `;`. Esos caminos están en el lector porque `LoadSave` todavía los acepta. No tenemos un fixture real de esas épocas: el de prueba es 2.053.

## Partida (sección 2)

Separada por `;`, en este orden. Las tres fechas son milisegundos desde el 1 de enero de 1970 UTC, como dice la wiki y como las usa el juego (`parseInt` directo a `Date`).

| Campo | Variable | En el ejemplo |
| --- | --- | --- |
| Arranque de esta ascensión | `Game.startDate` | `1792211960953` (2026-10-17 04:39 UTC) |
| Arranque de toda la partida | `Game.fullDate` | `1686353674943` (2023-06-09 23:34 UTC) |
| Último guardado | `Game.lastDate` | `1792386084103` (2026-10-19 05:01 UTC) |
| Panadería | `Game.bakeryName` | `Elluis` |
| Semilla | `Game.seed` | `qdlfx` |
| Apariencia de Tú | `Game.YouCustomizer.save()` | `0,1,0,0,0,0,0` |

La apariencia son los índices de `Game.YouCustomizer.genes`, en este orden: `hair`, `hairCol`, `skinCol`, `head`, `face`, `acc1`, `acc2`. Cada número elige un sprite. El nombre visual de esa opción no está en el save: lo dejamos como índice.

El nombre de la panadería no se escapa. Si tuviera `|` o `;`, el propio juego partiría mal el string. No lo “arreglamos”.

## Opciones (sección 3)

Desde la 2.0046 es una tira de `0`/`1` en el orden en que `WriteSave` las concatena: particles, numbers, autosave, autoupdate, milk, fancy, warn, cursors, focus, format, notifs, wobbly, monospace, filters, cookiesound, crates, showBackupWarning, extraButtons, askLumps, customGrandmas, timeout, cloudSave, bgMusic, notScary, fullscreen, screenreader, discordPresence. El ejemplo trae 27 bits. No las mostramos en los paneles: no cambian la lectura de la partida.

## Estadísticas (sección 4)

El orden es el de `WriteSave`, que coincide con la tabla de la wiki. Los números grandes van en notación científica, como los escribe `parseFloat(...).toString()`.

| # | Variable | Qué es |
| --- | --- | --- |
| 0 | `Game.cookies` | Galletas en el banco |
| 1 | `Game.cookiesEarned` | Horneadas esta ascensión |
| 2 | `Game.cookieClicks` | Clics esta ascensión |
| 3 | `Game.goldenClicks` | Galletas doradas, en total |
| 4 | `Game.handmadeCookies` | Hechas a mano |
| 5 | `Game.missedGoldenClicks` | Doradas perdidas. Queda en los datos, no en el panel |
| 6 | `Game.bgType` | Id de fondo. El dibujo de cada id no está mapeado |
| 7 | `Game.milkType` | Índice de `Game.AllMilks`. El nombre sale de la loc. Ver abajo |
| 8 | `Game.cookiesReset` | Entregadas al ascender |
| 9 | `Game.elderWrath` | Ira de las ancianas, 0 a 3. En los datos |
| 10 | `Game.pledges` | Veces que se compró Promesa a las ancianas. En la loc, Elder Pledge es «Promesa a las ancianas», no el Pacto de anciana |
| 11 | `Game.pledgeT` | Tiempo de promesa restante, en fotogramas. `getPledgeDuration` usa `Game.fps` (30) |
| 12 | `Game.nextResearch` | Id de la investigación en curso |
| 13 | `Game.researchT` | Fotogramas de investigación. `-1` es “ya terminó” |
| 14 | `Game.resets` | Cantidad de ascensiones |
| 15 | `Game.goldenClicksLocal` | Doradas esta ascensión |
| 16 | `Game.cookiesSucked` | Absorbidas por devoradores esta ascensión |
| 17 | `Game.wrinklersPopped` | Devoradores explotados |
| 18 | `Game.santaLevel` | Índice de `Game.santaLevels`, de 0 a 14. El nombre sale de la loc |
| 19 | `Game.reindeerClicked` | Renos clickeados esta ascensión. El save no guarda el nombre de cada uno |
| 20 | `Game.seasonT` | Tiempo de temporada, en fotogramas. Ver abajo |
| 21 | `Game.seasonUses` | Veces que se usó el cambiador de temporada |
| 22 | `Game.season` | Id de temporada, o vacío |
| 23 | galletas en devoradores | `SaveWrinklers().amount`. Solo los que no son brillantes |
| 24 | devoradores con galletas | `SaveWrinklers().number`. Cuenta también a los brillantes |
| 25 | `Game.prestige` | Prestigio guardado |
| 26 | `Game.heavenlyChips` | Pepitas sin gastar. En inglés, heavenly chips |
| 27 | `Game.heavenlyChipsSpent` | Pepitas gastadas |
| 28 | `Game.heavenlyCookies` | Campo viejo. Queda en los datos y en la descarga. El panel no lo muestra |
| 29 | `Game.ascensionMode` | `0` ninguno, `1` Renacido |
| 30–34 | `Game.permanentUpgrades` | Cinco ids de mejora. `-1` o vacío es ranura libre |
| 35 | `Game.dragonLevel` | Índice de `Game.dragonLevels`. El título es el `name`, que varias etapas comparten |
| 36 | `Game.dragonAura` | Clave de `Game.dragonAuras`. El 0 es «No hay aura» |
| 37 | `Game.dragonAura2` | Segunda aura. El fuente la dibuja si `dragonLevel >= 27` |
| 38 | `Game.chimeType` | Sonido de galleta dorada |
| 39 | `Game.volume` | Volumen del deslizador, de 0 a 100. Si el campo viene vacío, al cargar el juego pone 75. Un 0 guardado se queda en 0 |
| 40 | devoradores brillantes | `SaveWrinklers().shinies` |
| 41 | galletas en los brillantes | `SaveWrinklers().amountShinies` |
| 42 | `Game.lumps` | Terrones en el banco. `-1` si todavía no se desbloquean |
| 43 | `Game.lumpsTotal` | Terrones cosechados |
| 44 | `Game.lumpT` | Cuándo empezó a formarse el terrón actual, en ms. Si el campo viene vacío, al cargar el juego pone `Date.now()`. Un `0` guardado se queda |
| 45 | `Game.lumpRefill` | Fotogramas que faltan para poder gastar otro terrón en un minijuego. No es una fecha. Ver abajo |
| 46 | `Game.lumpCurrentType` | Ver tipos más abajo |
| 47 | `Game.vault` | Ids de mejoras en la bóveda, separados por coma. `WriteSave` hace `Game.vault.join(',')`. El nombre sale del catálogo de mejoras. Las 876, si estuvieran todas, arman unos 3.400 caracteres. |
| 48 | `Game.heralds` | Heraldos al momento de guardar. Al cargar, el juego pone los de ahora |
| 49 | `Game.fortuneGC` | Si se clickeó la fortuna de galleta dorada esta ascensión |
| 50 | `Game.fortuneCPS` | Si se clickeó la fortuna de g/s |
| 51 | `Game.cookiesPsRawHighest` | Mayor g/s crudo de esta ascensión |
| 52 | `Game.volumeMusic` | Volumen de la música, de 0 a 100. El deslizador está en la versión de escritorio. Si el campo viene vacío, al cargar el juego pone 50. Un 0 guardado se queda en 0 |
| 53 | `Game.cookiesSent` | Galletas regaladas |
| 54 | `Game.cookiesReceived` | Galletas recibidas |

Lo que venga después del 54, en una versión más nueva, queda como desconocido y se avisa. El número que muestra la descarga es el índice del campo, aunque haya huecos vacíos en el medio.

Los paneles muestran panadería, fechas, galletas (banco, ascensión y total), clics, hechas a mano, doradas, temporada, leche, terrones, edificios, los minijuegos, logros, mejoras, prestigio, pepitas, ascensiones, modo, la etapa del dragón y las dos auras, heraldos, la promesa, Papá Noel, los renos, los devoradores, los dos volúmenes, la bóveda, la investigación, el sonido de la galleta dorada, el arranque del terrón, la espera para rellenarlo, las dos fortunas, las galletas regaladas y recibidas, el efecto activo y los mods. La descarga agrega, con el mismo número del save, las doradas perdidas, el fondo, la ira de las ancianas, las galletas celestiales y el pico de g/s.

La promesa, Papá Noel, los renos, los devoradores y la etapa del dragón se ponen en cero en `Game.Reset`. `Game.Reincarnate` llama a `Reset`. `Game.Ascend` solo abre la pantalla de prestigio y no los toca. La leche y la bóveda no: solo el `hard` de `Reset` las reinicia. Los volúmenes no los toca ni ese hard.

`SaveWrinklers` recorre `Game.wrinklers`. Si `sucked` pasa de 0,5, suma uno a `number`. Si `type` es 1, además suma a `shinies` y a `amountShinies`. Si no, suma a `amount`. Por eso las galletas del campo 23 no incluyen a los brillantes, y el campo 24 no es «solo los normales».

Las horneadas en total no son un campo. El juego las muestra como `cookiesEarned + cookiesReset` (está así en el armado de las estadísticas, alrededor de la línea del texto “Cookies baked (all time)”). Hacemos la misma suma.

El prestigio guardado puede no coincidir con el que ves al importar: `LoadSave` lo pisa con `floor((cookiesReset / 1e12) ^ (1/3))`, porque `Game.HCfactor` es 3. Mostramos el número del archivo.

### Temporadas

El id sale de `Game.seasons` y el nombre visible, de la loc:

| Id | Nombre |
| --- | --- |
| vacío | Ninguna |
| `halloween` | Halloween |
| `christmas` | Navidad |
| `valentines` | San Valentín |
| `easter` | Pascua |
| `fools` | Día laborable |

La wiki dice que `seasonT` está en milisegundos. El fuente no: `Game.fps` es 30 (“do not touch”), `getSeasonDuration` devuelve `fps * 60 * 60 * 24` y al cargar se restan fotogramas, no milisegundos. Seguimos al fuente y pasamos los fotogramas a tiempo con 30 fps. Un id de temporada que no esté en la tabla se muestra crudo y se avisa.

### Terrón en curso

Sale de las ramas de `lumpCurrentType` en el fuente, con el adjetivo de la loc:

| Id | Nombre |
| --- | --- |
| 0 | normal |
| 1 | bifurcado |
| 2 | dorado |
| 3 | carnoso |
| 4 | caramelizado |

## Leche, Papá Noel y dragón

Los nombres salen de `loc/ES.js`, bajada el 2026-11-26 del mismo host que el `main.js`. El espejo [ozh/cookieclicker](https://github.com/ozh/cookieclicker) declara `VERSION=2.058` en `index.html`. Si la loc trae `/` o no tiene la clave, queda el inglés, que es lo que devuelve `loc()`.

La leche es el índice de `Game.AllMilks` (35 entradas, de Automático a Leche de avellana). `LoadSave` hace `if (Game.milkType==-1 || !Game.AllMilks[Game.milkType]) Game.milkType=0`. Acá un id fuera de la lista se muestra como desconocido y se avisa: no lo reescribimos a 0. «Melon milk» y «Blackcurrant milk» no están en esa loc, así que quedan en inglés.

Papá Noel es el índice de `Game.santaLevels` (15 etapas, de Tubo de ensayo navideño a Papá Noel final). «Nick» está como `/` en la loc y se muestra en inglés. El 0 es una etapa de verdad, no un «todavía no».

El dragón es el índice de `Game.dragonLevels` (28 etapas). El `name` se repite: las tres primeras son Huevo de dragón, las cuatro siguientes son Krumblor, cría de galleta, y el resto es Krumblor, dragón de galleta. La acción las distingue. De la 4 a la 24 el fuente arma `loc("Train %1", aura)`, o sea «Adiestrar» más el nombre del aura `i - 3`. La 25 es Hornear galleta de dragón, la 26 es Adiestrar aura secundaria y la 27 es «Tu dragón está adiestrado del todo.» Las auras son las claves de `Game.dragonAuras`, de 0 («No hay aura») a 21 (Tripas de dragón). «Epoch Manipulator» está en la loc como «Manipulador clásico». La segunda ranura se dibuja si `dragonLevel >= 27`. El save igual guarda el id antes de eso.

En una versión anterior a la 2.0041, si el índice guardado es la penúltima etapa de la lista actual, `LoadSave` lo pasa a la última. Hacemos lo mismo y lo avisamos.

El volumen y el de la música son el `value` de un `<input type="range" min="0" max="100">`. `LoadSave` hace `spl[39] ? parseInt(spl[39]) : 75` y lo mismo con 50 para la música. El string `"0"` es truthy, así que un cero guardado se queda. Solo el campo vacío cae en el defecto. Un número fuera de 0 a 100 se muestra y se avisa. El de la música solo arma el deslizador si existe `App` (la versión de escritorio). El campo igual está en el `WriteSave` de la web. `Game.Reset` no los reinicia, ni en hard.

La bóveda parte por coma. Un id numérico de hasta 6 dígitos se nombra con el catálogo de mejoras. Otro texto no se muestra. Más de 2.000 entradas, o un campo de más de 40.000 caracteres, no se despliega.

## Investigación, sonido, terrón, fortunas y regalos

Revisado el 2026-12-17 en el `main.js` del espejo [ozh/cookieclicker](https://github.com/ozh/cookieclicker) (`VERSION` 2.058) y en `loc/ES.js` de orteil.dashnet.org, bajada el mismo día. `Game.Reset(hard)` es el que los toca. `Reincarnate` llama a `Reset` sin `hard`.

La investigación es `Game.nextResearch` (campo 12) y `Game.researchT` (campo 13). El id es el de una mejora: `SetResearch` hace `Game.nextResearch = Game.Upgrades[what].id`. El 0 no es la mejora 0. El lazo de lógica solo cierra la investigación con `if (Game.researchT == 0 && Game.nextResearch)`, así que el 0 es «ninguna». El nombre sale del mismo catálogo que el resto de las mejoras. Un id fuera de esa lista se muestra como desconocido y se avisa: no lo pasamos a 0. `researchT` son fotogramas a 30 por segundo. Al terminar, el juego pone `researchT` en `-1` y `nextResearch` en 0. Ese `-1` no es una duración. Otro negativo se muestra y se avisa. `Game.baseResearchTime` es `fps * 60 * 30` (30 minutos) cuando arranca el Bingo/Centro de investigación; Memoria persistente y Ultraciencia lo acortan al empezar, y eso no viaja en el campo. Los dos vuelven a 0 en cada `Reset`, también sin hard.

El sonido es `Game.chimeType` (campo 38), el índice de `choicesFunction` de la mejora «Golden cookie sound selector». Son cinco, y `loc()` les pone el nombre: Sin sonido, Campanilla, Fortuna, Platillo, Chirrido. El 0 es una opción de verdad. Un id fuera de 0 a 4 se muestra como desconocido y se avisa. Solo el hard de `Reset` lo pasa a 0, junto con la leche y el fondo.

`Game.lumpT` (campo 44) es `Date.now()` de cuando el terrón actual empezó a formarse. `LoadSave` hace `spl[44] ? parseInt(spl[44]) : Date.now()`. El string `"0"` es truthy, así que un cero guardado se queda. Solo el campo vacío cae en la hora de cargar. Acá no inventamos esa hora: un vacío o un 0 se ven como fecha desconocida, y un número que no entra en el calendario se avisa. El hard reset pone `Date.now()`. Reencarnar no lo toca.

`Game.lumpRefill` (campo 45) son fotogramas que faltan para poder gastar otro terrón en un minijuego. `doLumps` hace `if (Game.lumpRefill > 0) Game.lumpRefill--`. `canRefillLump` es `Game.lumpRefill <= 0`. `getLumpRefillMax` devuelve `Game.fps * 60 * 15` (15 minutos) y el código que lo trataba como `Date.now()` está comentado. El rótulo de depuración de `WriteSave` sigue diciendo «time when last refilled a minigame with a sugar lump»: es el texto viejo, no la unidad de ahora. Un 0 se muestra como «se puede rellenar». En una versión anterior a la 2.022, `LoadSave` tira lo guardado y pone `Game.fps * 60` (60 segundos, 1.800 fotogramas). Hacemos lo mismo y lo avisamos. El hard reset lo pone en 0. Reencarnar no.

Las fortunas son `Game.fortuneGC` (campo 49) y `Game.fortuneCPS` (campo 50). El cartel las ofrece si el valor es falsy (`if (!Game.fortuneGC)`). Al clickear, el juego pone 1. El de la galleta dorada muestra `loc("Today is your lucky day!")`, en la loc «¡Hoy es tu día de suerte!», y spawnea una dorada. El de g/s muestra `loc("Your lucky numbers are:")`, «Tus números de la suerte son:», y da una hora de g/s. El aviso dice «con un límite del doble de tu banca» y `Game.Earn` pone `Math.min(Game.cookiesPs * 60 * 60, Game.cookies)`: el tope del código es las galletas que ya tenés, no el doble. Acá 0 es No y 1 es Sí. Otro número se muestra tal cual y se avisa: no lo pasamos a sí. Las dos vuelven a 0 en cada `Reset`.

`Game.cookiesSent` (campo 53) y `Game.cookiesReceived` (campo 54) son la suma de galletas, no la cantidad de envíos. Al regalar, el juego hace `Game.Spend(val)` y `Game.cookiesSent += val`, con `val` entre 1 y 1.000. Al canjear, `Game.cookiesReceived += out.cookies`. La pantalla los llama con `loc("Cookies gifted:")` y `loc("Cookies received:")`: «Galletas regaladas:» y «Galletas recibidas:». Solo el hard reset los pone en 0.

## Edificios (sección 5)

El orden es el de `new Game.Object`, que no cambió: cada edificio nuevo se agrega al final. Nombres de la loc ES.

| # | Inglés | Español |
| --- | --- | --- |
| 0 | Cursor | Cursor |
| 1 | Grandma | Abuela |
| 2 | Farm | Granja |
| 3 | Mine | Mina |
| 4 | Factory | Fábrica |
| 5 | Bank | Banca |
| 6 | Temple | Templo |
| 7 | Wizard tower | Torre mágica |
| 8 | Shipment | Envío |
| 9 | Alchemy lab | Laboratorio de alquimia |
| 10 | Portal | Portal |
| 11 | Time machine | Máquina del tiempo |
| 12 | Antimatter condenser | Condensador de antimateria |
| 13 | Prism | Prisma |
| 14 | Chancemaker | Probabilizador |
| 15 | Fractal engine | Motor fractal |
| 16 | Javascript console | Consola Javascript |
| 17 | Idleverse | Universo paralelo |
| 18 | Cortex baker | Panadero cerebral |
| 19 | You | Tú |

Desde la 2.024 cada edificio es `cantidad,comprados,galletas,nivel,minijuego,silenciado,máximo`. `comprados` cuenta también los que se vendieron. `máximo` es el pico de esta ascensión. Antes de la 2.024 no hay máximo y usamos la cantidad. Antes de la 2.003 el nivel se fuerza a 0, como hace `LoadSave`.

El minijuego (jardín, bolsa, panteón, grimorio) va en el quinto campo, con `:`, espacios o `/`. `LoadSave` lee silenciado y máximo en los índices fijos 5 y 6, o sea que asume que el minijuego no trae comas. `WriteSave` los agrega al final. Si ese campo trajera comas, nos quedamos con los dos últimos, que es lo que se escribió, y el medio es el minijuego. En el ejemplo no hay comas adentro. El detalle de cada string está más abajo.

En la partida de ejemplo hay 20 edificios y 14.023 en total. El Cursor tiene 893 y Tú tiene 452.

## Minijuegos

Cada `M.save` está en el fuente público, revisado el 2026-10-20: `minigameGarden.js`, `minigameMarket.js`, `minigamePantheon.js` y `minigameGrimoire.js` del espejo [ozh/cookieclicker](https://github.com/ozh/cookieclicker). Los nombres salen de `loc/ES.js`. Si la traducción es `/`, queda el inglés. Un texto que no tiene esa forma no se interpreta y se avisa. Un campo vacío es “este edificio no trae minijuego”, sin aviso. `NaN`, `Infinity` o un número que no entra en un entero seguro tampoco se interpretan. Una cantidad negativa o desmedida (por encima de 10^12) se muestra y se avisa. El texto de un minijuego de más de 4.000 caracteres no se abre.

El último número de los cuatro es `1` si el panel estaba abierto al guardar (`parent.onMinigame`).

### Jardín (granja, edificio 2)

`nextStep:suelo:nextSoil:congelado:cosechas:cosechasTotales:abierto:sacrificios:nextFreeze: SEMILLAS PARCELA`

Las tres fechas son milisegundos. `nextStep` es el próximo tick. `nextSoil` es cuándo se puede volver a cambiar el suelo. `nextFreeze` el fuente lo guarda y comenta que no lo usa. `congelado` es 0 o 1. `cosechas` y `cosechasTotales` son las plantas maduras cosechadas: la pantalla las llama “Plantas maduras cosechadas: %1 (total: %2)”. `sacrificios` es `convertTimes`, las veces que se sacrificó el jardín.

`SEMILLAS` es un bit por planta, en el orden de `M.plants`. `1` es desbloqueada. Al cargar, el juego fuerza el trigo de panadero aunque ese bit venga en 0. Acá se muestra el bit del save. El catálogo tiene 34.

`PARCELA` es `id:edad:` seis por seis, fila por fila. El id del save es el de la lista más uno. `0` es un hoyo vacío. La edad va de 0 a 100. Si vienen menos de 36 casilleros, se leen y se avisa. Si vienen más, no se interpretan: la fila 7 ya no es un casillero del juego. Un id que no está en la lista, o una edad fuera de 0 a 100, se muestra y se avisa. Un nivel de granja negativo se lee como 1 para saber qué casilleros están abiertos, y también se avisa. La etapa es la de `tileTooltip`: madurez si la edad llega al umbral de esa planta, flor desde los 2/3 de ese umbral (`* 0.666`), brote desde 1/3 (`* 0.333`) y cogollo antes. Esos nombres son `bud`, `sprout`, `bloom` y `mature` en la loc. Qué casilleros están abiertos sale de `plotLimits` y del nivel de la granja. El nivel 0 se lee como 1, igual que `isTileUnlocked`.

Los suelos, en orden: barro, fertilizador, arcilla, guijarros, astillas. “Barro” es la traducción oficial de Dirt.

En el ejemplo el suelo es barro, hay 0 cosechas esta ascensión y 19 en total, 0 sacrificios, y 3 semillas con el bit en 1: trigo de panadero, maíz de pulgar e hierbainsolente. El casillero de la fila 1, columna 4, es hierbainsolente de edad 23 (brote). El de la columna 6 de esa fila tiene edad 51 (madurez). La granja está en nivel 10, así que los 36 casilleros están abiertos.

### Panteón (templo, edificio 6)

`diamante/rubí/jade cambios últimoCambio abierto`

Cada ranura es el id del espíritu, o `-1` si está vacía. Otro negativo no es una ranura vacía: se avisa y se muestra como espíritu desconocido. `cambios` son los que quedan, de 3. Si el número cae fuera de 0 a 3, se muestra y se avisa. `últimoCambio` es `swapT`, en milisegundos.

Los espíritus, en el orden del fuente: Holobore, Vomitrax, Godzamok, Cyclius, Selebrak, Dotjeiess, Muridal, Jeremy, Mokalsium, Skruuia, Rigidel. El nombre visible es el de la loc (`GOD n NAME`).

En el ejemplo la ranura de diamante está vacía, la de rubí tiene a Vomitrax (id 1) y la de jade a Godzamok (id 2). Quedan 0 cambios. El último fue `1792380656643`.

### Grimorio (torre mágica, edificio 7)

`magia hechizos hechizosTotales abierto`

`magia` es el número guardado. El máximo no viaja en el save: el juego lo recalcula. Los hechizos son los de la pantalla “Hechizos lanzados: %1 (total: %2)”.

En el ejemplo la magia es `3.8853020766158295`, con 12 hechizos esta ascensión y 137 en total.

### Bolsa (banca, edificio 5)

`oficina:brókers:estilo:beneficios:columnas: BIEN!BIEN! abierto`

Cada bien es `valor:modo:deriva:ticks:stock:oculto:operación:previo`. Más de 40 bienes no se leen. Un modo, una operación o un estilo que no está en la lista se muestra y se avisa, igual que un stock o un precio negativo. Valor, deriva y previo están multiplicados por 100. Al cargar, el juego divide por 100. El valor es el precio en segundos del mayor g/s crudo, que la pantalla llama “segundos de tu tasa más alta de galletas crudas por segundo”. No son galletas.

El modo es el índice de `['stable','slow rise','slow fall','fast rise','fast fall','chaotic']`, que está comentado en el dibujo del gráfico y el juego no lo muestra. Acá: estable, subida lenta, bajada lenta, subida rápida, bajada rápida, caótico. `ticks` es `dur`, lo que le queda a ese modo. Cada tick dura 60 segundos (`secondsPerTick`). La operación es el comentario de `M.reset`: 0 ninguna, 1 compra, 2 venta, en ese tick.

`estilo` es `graphLines`: 0 dibuja barras y 1 dibuja líneas. `columnas` es `graphCols`: 0 es el fondo blanco de `colBases` y 1 el oscuro. Las oficinas, en orden: taller de crédito, pequeño banco, compañía de préstamos, sede financiera, intercambio internacional, palacio de la codicia.

Los 18 bienes siguen el orden de `M.goods`. El último reemplaza `%1` por el nombre de la panadería. El símbolo es el de la loc (`STOCK n LOGO`).

En el ejemplo la oficina es la compañía de préstamos (id 2), hay 93 brókers y los beneficios están en 0. El gráfico está en líneas y fondo blanco. Cereales vale 29,70 (guardado `2970`), en subida lenta, con 0 en depósito. Frutos secos vale 15,82, en bajada lenta, con deriva -0,26. El bien de la panadería es Elluis, símbolo TÚ, valor 156,76, modo caótico, 496 ticks.

## Mejoras y logros

Cada mejora aporta dos bits, en orden de id: desbloqueada y comprada. Cada logro aporta uno. El id es la posición en la que el juego creó el objeto vanilla. Los nombres están en `js/lectores/cookie-clicker/catalogo.js`.

La loc del 2026-10-19 tiene 876 mejoras (ids 0 a 875) y 643 logros (ids 0 a 642). El save 2.053 del ejemplo trae 875 pares y 643 bits: la mejora 875 (`Devorador ambar gris`, en inglés Wrinkler ambergris) se agregó después y no entra en ese bitfield. La 874 sigue siendo Ratón omnipresente, que es la última que la wiki de la 2.052 nombra (Omniplast mouse). Si un save trae más bits que nombres, el sobrante se llama “Mejora desconocida #id” o “Logro desconocido #id”.

En el ejemplo: 717 mejoras compradas, 742 desbloqueadas, 523 logros. Las cinco ranuras permanentes son los ids 766, 825, 739, 874 y 835. La 874 es Ratón omnipresente.

El logro 230 trae en la loc un `<div>` con el sprite de una moneda. Acá queda solo el texto: no cargamos imágenes del juego. El 240 trae `<br>` y la entidad `&amp;`; en pantalla se ve el texto, con el ampersand de verdad.

## Efectos (sección 8)

`tipo,duracionMaxima,restante,arg1,arg2,arg3`, separados por `;` si hay más de uno. El tipo es el índice de `Game.buffType`, en el orden del fuente. El tiempo está en fotogramas a 30 fps, igual que la temporada. `arg1` en un frenesí es el multiplicador (7).

Traducimos los que están en la loc: Frenesí, Frenesí de ancianas (`blood frenzy`), Grumo, Cosecha de dragones, Liquidación, Dedo maldito, Frenesí de clics, Vuelo de dragón, Tormenta de galletas, Bendición de azúcar, Experto en magia, Devastación, Frenesí de azúcar. El resto se muestra con el nombre interno del fuente (`building buff`, `loan 1`, etc.) porque no hay una entrada suelta en la loc que podamos citar sin dudar.

## Mods (sección 9)

`LoadSave` parte por `;` y después por el primer `:`. El id `META` se saltea al cargar datos y lo escribe `App.saveMods`, que el `main.js` web solo llama si existe (`if (App && App.saveMods)`). Esa función no está en el fuente web público: es de la versión de Steam.

Cada otro id es `id` + datos. `|` y `;` viajan como `[P]` y `[S]` (`safeSaveString`). Si los datos son JSON y traen `lastVersion`, mostramos esa versión. El resto del JSON no se interpreta: es el formato del mod, no del juego.

En el ejemplo:

- Datos propios: `Cookie Assistant 2 0`, JSON, `lastVersion` `0.9.33`.
- `META`: `*cooler sample mod`, `*lang sample mod`, `*sample mod`, `gincookiwizord`, `The Best Autoclicker`, `cookieassistant2`.

El `*` no está documentado en el `main.js` web. Lo leemos como “desactivado” porque esos tres primeros son exactamente los mods de ejemplo que el juego trae apagados (la guía del workshop y el menú de mods los describen así). Si aparece un asterisco en otro nombre, lo mostramos igual, marcado, sin inventar otra cosa.

## Números en pantalla

La notación corta imita `formatEveryThirdPower` + `formatLong` del juego: a partir del millón, grupos de mil, con el nombre de la escala corta estadounidense. En español: millón, billón (10^9, no el billón de la escala larga), trillón, …, septendecillón (10^54). El ejemplo `4.615326035923986e+56` se ve como `461,533 septendecillones`. La científica, para ese mismo número, es `4,615e+56`. Se cambia con el selector de la página.

## Entradas que no son una partida

Si el texto no se puede abrir, la página muestra un aviso y sigue. No hay stack ni un resultado a medias.

- Más de 4 millones de caracteres se rechaza antes de decodificar. Justo en el tope se intenta leer; un carácter más, no.
- Base64 inválido, binario, UTF-16 o el export de otro juego: error amable. Sin `!END!` y sin la forma de una partida (versión, estadísticas y un edificio), este lector ni siquiera se elige.
- En el sobre se ignoran espacios, saltos de línea y espacios de ancho cero, que se cuelan al copiar, incluso si parten un `%XX`. Un `!END!` partido por un salto cuenta como cierre.
- Una sección muy por encima de una partida 2.053 no se expande: se rechaza con un aviso. La de referencia tiene 20 edificios, 1.750 bits de mejoras y 643 de logros. Los topes son 80 edificios, 20.000 bits, 80 efectos, 200 mods y 30 `|`. El JSON de un mod de más de 100.000 caracteres, o anidado a más de 40 niveles, se cuenta y no se interpreta.
- Un campo numérico de las estadísticas con más de 100 caracteres se muestra en cero y se avisa. La bóveda y el id de temporada no entran en esa cuenta.
- Una fecha fuera del rango de `Date` se muestra como desconocida, con aviso. El resto de la partida sigue.
- Una versión mayor a 2.053 se lee con las reglas actuales y se avisa: el formato puede haber corrido un campo.
