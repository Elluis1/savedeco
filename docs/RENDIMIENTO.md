# Rendimiento

Medición del 2026-10-20. Desde la del 19 se sumaron los minijuegos, la parcela y la exportación. La página sigue pintando antes que el JavaScript. Lo que valía la pena en esta pasada era el botón: `detectar` y `decodificar` abrían el base64 cada uno, y en un save grande eso era casi la mitad del tiempo.

## Cómo reproducirlo

Hace falta Node 22 o más nuevo. No se instala nada. Desde la raíz del repo:

```powershell
node --expose-gc scripts/medir.mjs
```

También está `npm run medir`, que es lo mismo. Sin `--expose-gc` los tiempos salen igual; la memoria retenida queda más sucia porque no se fuerza el recolector.

El script arma los saves grandes en memoria. No escribe archivos. Mide el peso, la decodificación, el corte entre abrir el código y el botón, el HTML de cada panel (incluido el mosaico), y la exportación a texto, CSV y JSON. Si hay Chrome o Chromium en el `PATH`, además abre la página en headless (cache desactivada, contra un servidor local) y mide el primer render, el click en Decodificar, la parcela, la apertura de las listas y los tres botones de descarga. Si no hay navegador, esa parte se saltea y el resto igual corre.

## En qué máquina

Los números de abajo salieron de la VM de este agente, no de una notebook física:

- Linux 6.12.94+, Node v22.23.3
- CPU que el hipervisor reporta como Intel Xeon, 4 núcleos, 16 GB de RAM
- Google Chrome 154.0.8037.92, headless, ventana 1366×768

Para imitar un CPU más lento, el script repite la parte del navegador con la limitación de Chrome a 4× (`Emulation.setCPUThrottlingRate`). No es una notebook medida aparte: es esta misma máquina, frenada.

Cada tiempo de decodificación es la mediana de varias corridas, con dos de calentamiento que no cuentan. Las aperturas de lista y las descargas son tres pestañas nuevas.

El «antes» de las tablas de decodificación es el código de hoy, con minijuegos y parcela, medido con este mismo script justo antes del cambio. El «después» es la misma corrida, con el plano reusado.

## Peso de la página

No hay imágenes. El total es HTML + CSS + JS. El gzip es la suma de comprimir cada archivo por separado, que es lo que viaja si el servidor comprime.

La página creció desde el 19 por los minijuegos, `exportar.js` y el CSS de la parcela. Esta pasada suma el reuso del plano, unos 900 bytes.

| | 19 oct | Antes | Después |
| --- | ---: | ---: | ---: |
| HTML | 2 414 B | 2 414 B | 2 414 B |
| CSS | 5 533 B | 8 821 B | 8 821 B |
| JS | 88 884 B | 171 168 B | 172 053 B |
| Imágenes | 0 | 0 | 0 |
| Total | 96 831 B | 182 403 B | 183 288 B |
| Gzip | 34 564 B | 57 487 B | 57 779 B |

El archivo más pesado sigue siendo el catálogo de nombres (`js/lectores/cookie-clicker/catalogo.js`, 37 998 B, 14 822 B gzip). Después van el lector (`formato.js`, 51 654 B) y los minijuegos (`minijuegos.js`, 32 515 B).

Importar el lector en un proceso de Node nuevo tarda unos 5 ms (mediana 4,8 ms).

## Primer render y memoria

En Chrome, localhost, sin cache. El primer pintado no cambió con el reuso: el HTML ya trae el texto y el módulo es diferido.

| | 19 oct | Después |
| --- | ---: | ---: |
| First Contentful Paint (mediana de 5) | 32 ms | 40 ms |
| `DOMContentLoaded` | 26 ms | 39 ms |
| Heap de JS al terminar de cargar | 1,02 MB | 1,16 MB |
| Heap después de mostrar la partida de Elluis | 1,16 MB | 4,3 MB |

Las muestras de FCP fueron 64, 40, 40, 40 y 40 ms. La primera queda fría. De pegar el fixture a ver los paneles, en el frame siguiente: 36 ms a velocidad normal y 127 ms con el CPU a 4×. El trabajo sincrónico (decodificar y meter el HTML) es 21 ms y 70 ms. Son 2 068 nodos y 73 KB de HTML. En el 19, sin minijuegos ni parcela, eran unos 23–26 ms y 90–95 ms.

La parcela de 6 por 6 entra en ese número. Son 36 casilleros, 14 631 bytes de HTML y 0,1 ms de layout una vez armada (573 px de alto). El panel de minijuegos sale en 0,01 ms y el de la bolsa en 0,06 ms. No son el costo.

En Node, después de forzar el recolector, decodificar el fixture retiene unos 83 KB encima de los módulos ya cargados (antes del reuso, 81 KB). Una basura de 2 MB que se rechaza no deja nada (984 B; antes, 416 B). El plano reusado se suelta al terminar el botón.

## Decodificación

`decodificarAutomatico` es lo que corre el botón. Los saves sintéticos tienen forma de Cookie Clicker (versión, edificios, bits) y un bloque de mod de relleno. El de 400 KB va escapado como el `escape()` del juego. La basura de 2 MB es base64 válido que no es una partida: se abre y se rechaza.

| Caso | Caracteres | Antes | Después |
| --- | ---: | ---: | ---: |
| Fixture de Elluis | 8 126 | 0,77 ms | 0,65 ms |
| Sintético, 100 KB de plano | 136 541 | 1,80 ms | 1,19 ms |
| Sintético, 400 KB de plano, escapado | 546 149 | 9,92 ms | 6,48 ms |
| Basura de 2 MB, rechazada | 2 796 209 | 32,8 ms | 22,2 ms |

En el fixture la diferencia está en el ruido: abrir el código son 0,07 ms. En el de 400 KB, abrirlo una vez son 3,9 ms. Medidos por separado, detectar tarda 4,4 ms y decodificar 5,3 ms. El botón, que antes hacía los dos y tardaba 9,7 ms, queda en 6,3 ms. En la basura de 2 MB el botón pasó de 33,0 ms a 21,3 ms: se fue la segunda apertura (unos 13 ms) y no queda el string retenido.

El HTML de los ocho paneles del fixture se arma en 1,0 ms y pesa 71 998 bytes. El mosaico es una parte chica de eso.

## Exportación

Medido en Node sobre la partida de Elluis, con el documento ya armado (armarlo son 0,3 ms). Los tres botones, cada uno volviendo a armar el documento, tardan 11 ms en total.

| Archivo | Bytes | Armado |
| --- | ---: | ---: |
| Texto | 97 330 B | 4,7 ms |
| CSV | 88 746 B | 4,1 ms |
| JSON | 508 073 B | 2,8 ms |

En el navegador, apretar los tres: 14, 7 y 10 ms a velocidad normal, y 35, 25 y 37 ms con el CPU a 4×. El JSON creció desde el 19 (197 KB) porque ahora entran jardín, bolsa, panteón y grimorio, además de logros y mejoras. Generarlo no es el costo.

## Qué se cambió

`detectar` abre el código y deja el plano para la `decodificar` que el botón llama enseguida, con el mismo texto. Si esa lectura no llega, el microturno siguiente lo suelta. La tarea que lo suelta no guarda el string: si no, una basura de 2 MB quedaba retenida hasta el recolector.

Una llamada suelta a `decodificar` (los tests, o cambiar la notación, que no vuelve a parsear) sigue abriendo el código ella misma. No se reusa un plano de otro turno.

## Qué miré y no toqué

- El mosaico. Dibujarlo y medirle el alto sale en una fracción de milisegundo. Abaratar la grilla no mueve el frame.
- Sacar los nombres del HTML hasta abrir la lista. El panel de progreso son 38 KB de los 72 KB, y 1 240 ítems de los 2 068 nodos. Sin esos `<li>`, el frame a 4× bajó de 143 ms a 119 ms. Abrir la lista, con o sin ítems, ya está en el piso de dos frames (unos 33 ms): el medidor espera dos `requestAnimationFrame`. El ahorro es real y chico, y cambia el HTML que ve quien no ejecuta el relleno. No alcanzó para esta corrida.
- Un Web Worker. El fixture sigue debajo de 1 ms. El de 400 KB, en 6,5 ms. El arranque del worker se come el ahorro.
- Cargar el lector recién al decodificar. El primer pintado no espera a los módulos, y hace falta el catálogo para los nombres.
- Una cache larga en `netlify.toml`. Sin nombres con hash, un `max-age` largo serviría JS viejo después de un deploy. La página son 58 KB gzip.
- Reescribir la exportación. Los tres archivos salen en unos 30 ms en el navegador. El JSON es grande para leerlo, no para armarlo.

## 2026-11-26 — promesa, devoradores, dragón y bóveda

Misma máquina virtual, otro arranque (Linux 6.12.113+, Node v22.23.4, Chrome headless). No toqué el reuso del base64. Lo que se sumó es nombrar la leche, las auras y la etapa del dragón, y leer la promesa, Papá Noel, los renos, los devoradores, los volúmenes y la bóveda.

| | 20 oct | 26 nov |
| --- | ---: | ---: |
| Total | 183 288 B | 207 429 B |
| Gzip | 57 779 B | 64 139 B |
| JS | 172 053 B | 196 194 B |

`especiales.js` pesa 3 806 B (1 516 B gzip). `formato.js` pasó de 51 654 B a 66 347 B. El resto no se movió.

El fixture de Elluis se decodifica en 0,88 ms (el 20 oct, 0,65 ms). El HTML de los diez paneles pesa 75 557 B y se arma en 1,2 ms. La promesa son 2,7 KB y 0,02 ms. La bóveda vacía de Elluis son 335 B y 0,002 ms. El primer pintado dio 52 ms de mediana (100, 64, 44, 52 y 48). Con el CPU a 4×, el frame quedó en 168 ms y 2 137 nodos.

En el botón, el de 400 KB escapado salió en 7,5 ms y una basura de 2 MB en 27 ms en el desglose (la mediana de la tanda, con más ruido, dio 40 ms: el rango fue 26 a 45). Sigue siendo el costo de abrir el código. Una bóveda de 2.001 ids se rechaza antes de armar la lista.

## 2026-12-03 — lector de Kittens Game

Misma clase de máquina (Linux 6.12.113+, Node v22.23.5, Chrome headless, 4 núcleos). No toqué el reuso del base64 de Cookie Clicker. Se sumó el lector de Kittens y el port de LZString 1.4.4, que la página ahora carga.

El peso sí cambió. La decodificación de Cookie Clicker no: un export con `!END!` o `%21END%21` no entra al descompresor de Kittens.

| | 26 nov | 3 dic |
| --- | ---: | ---: |
| Total | 207 429 B | 291 899 B |
| Gzip | 64 139 B | 83 757 B |
| JS | 196 194 B | 280 649 B |
| HTML | 2 414 B | 2 429 B |

`js/lectores/kittens-game/formato.js` pesa 67 710 B (16 080 B gzip). `lz.js` pesa 14 748 B (2 853 B gzip). El catálogo de Cookie Clicker no se movió.

| Caso de Cookie Clicker | 26 nov | 3 dic |
| --- | ---: | ---: |
| Fixture de Elluis | 0,88 ms | 0,78 ms |
| Sintético, 400 KB de plano, escapado | 7,5 ms | 7,0 ms |
| Basura de 2 MB, rechazada | 27 ms en el desglose | 23,4 ms (desglose 21,3 ms) |

El primer pintado dio 36 ms de mediana (88, 36, 36, 36 y 32). Con el CPU a 4×, el frame de Elluis quedó en 144 ms y 2 137 nodos. Importar los lectores en un proceso nuevo tarda unos 8 ms (antes, unos 5). El fixture sigue en 10 paneles y 76 KB de HTML.

Un JSON mínimo de Kittens, por el botón, sale en 0,11 ms. Uno con 2 000 gatitos (129 012 caracteres de JSON) sale en 1,4 ms. El Base64 de ese mismo objeto pesa 11 840 caracteres y sale en 2,9 ms: el costo es parsear el JSON, no la cadena pegada. Una tira de 2 MB que no cierra como Cookie Clicker ni arranca con `{` no se descomprime.

## 2026-12-10 — lector de Terraria

Misma clase de máquina (Linux 6.18.67+, Node v22.23.5, Chrome headless, 4 núcleos, 16 GB). No toqué el reuso del base64 de Cookie Clicker. Se sumó el lector de Terraria, que la página carga junto con los otros.

El peso sí cambió. La decodificación de un export de texto no: no entra al AES ni pide rangos de un mundo.

| | 3 dic | 10 dic |
| --- | ---: | ---: |
| Total | 291 899 B | 369 443 B |
| Gzip | 83 757 B | 106 618 B |
| JS | 280 649 B | 358 097 B |
| HTML | 2 429 B | 2 525 B |

Los módulos de `js/lectores/terraria/` más `js/nucleo/binario.js` suman unos 65 KB (21 KB gzip). El catálogo de Cookie Clicker no se movió.

| Caso de Cookie Clicker | 3 dic | 10 dic |
| --- | ---: | ---: |
| Fixture de Elluis | 0,78 ms | 0,64 ms |
| Sintético, 400 KB de plano, escapado | 7,0 ms | 6,2 ms |
| Basura de 2 MB, rechazada | 23,4 ms | 21,0 ms |

El primer pintado dio 36 ms de mediana (56, 36, 32, 32 y 36). Con el CPU a 4×, el frame de Elluis quedó en 111 ms y 2 137 nodos. Importar los lectores en un proceso nuevo tarda unos 10 ms (antes, unos 8).

Un `.plr` sintético de 3,7 KB, ya cifrado, se abre en 0,21 ms. La cabecera de un `.wld` sintético (494 B, sin bloques) sale en 0,05 ms. Un mundo de 80 MB no se pide entero: el plan lee la cabecera y, como mucho, 4 KB del pie.

## 2026-12-17 — investigación, sonido y regalos

Misma clase de máquina (Linux 6.12.115+, Node v22.24.0, Chrome headless, 4 núcleos, 16 GB). No toqué el reuso del base64 ni los otros lectores. Se sumó el panel de investigación, sonido, terrón, fortunas y regalos de Cookie Clicker.

El peso cambió por `formato.js` y los cinco nombres de `especiales.js`. El catálogo no se movió.

| | 10 dic | 17 dic |
| --- | ---: | ---: |
| Total | 369 443 B | 380 949 B |
| Gzip | 106 618 B | 109 283 B |
| JS | 358 097 B | 369 603 B |
| HTML | 2 525 B | 2 525 B |

`formato.js` pasó a 78 082 B (19 957 B gzip). `especiales.js` pasó a 4 146 B (1 667 B gzip).

| Caso de Cookie Clicker | 10 dic | 17 dic |
| --- | ---: | ---: |
| Fixture de Elluis | 0,64 ms | 0,83 ms |
| Sintético, 400 KB de plano, escapado | 6,2 ms | 7,5 ms |
| Basura de 2 MB, rechazada | 21,0 ms | 26,1 ms |

En el desglose, abrir el código del fixture son 0,08 ms y el botón entero 0,39 ms. En el de 400 KB, abrirlo son 4,9 ms de los 7,5. En la basura de 2 MB, 16 ms de los 26. El panel nuevo no es ese costo: son 2 624 B de HTML y 0,06 ms. Los once paneles juntos pesan 78 320 B y se arman en 1,2 ms.

El primer pintado dio 40 ms de mediana (84, 40, 32, 40 y 44). Con el CPU a 4×, el frame de Elluis quedó en 149 ms y 2 178 nodos (antes, 111 ms y 2 137). Importar los lectores en un proceso nuevo tarda unos 13 ms (antes, unos 10). La partida de Elluis sigue sin avisos.

## 2026-12-24 — cofres y bestiario de Terraria

Misma clase de máquina (Linux 6.12.120+, Node v22.24.0, Chrome headless, 4 núcleos, 16 GB). No toqué el reuso del base64 ni los lectores de Cookie Clicker y Kittens. El `.wld` ahora pide, además de la cabecera y el pie, el rango de cofres y el del bestiario. Los bloques siguen sin pedirse.

El peso cambió por `secciones.js` y los dos paneles nuevos.

| | 17 dic | 24 dic |
| --- | ---: | ---: |
| Total | 380 949 B | 395 758 B |
| Gzip | 109 283 B | 112 900 B |
| JS | 369 603 B | 384 412 B |
| HTML | 2 525 B | 2 525 B |

`secciones.js` pesa 6 785 B (1 866 B gzip). `paneles.js` de Terraria pasó a 26 481 B. `app.js` pasó a 8 685 B, por los rangos extra.

| Caso de Cookie Clicker | 17 dic | 24 dic |
| --- | ---: | ---: |
| Fixture de Elluis | 0,83 ms | 0,85 ms |
| Sintético, 400 KB de plano, escapado | 7,5 ms | 7,8 ms |
| Basura de 2 MB, rechazada | 26,1 ms | 26,4 ms |

La decodificación de un export de texto no se movió de forma notable. Un `.wld` sintético de 21 KB, con 200 cofres y 80 entradas de bestiario, se abre en 0,96 ms. Un mundo de 80 MB no se pide entero: el plan lee la cabecera, los cofres, el bestiario y, como mucho, 4 KB del pie.

El primer pintado dio 60 ms de mediana (112, 60, 64, 48 y 52). Con el CPU a 4×, el frame de Elluis quedó en 165 ms y 2 178 nodos. Importar los lectores en un proceso nuevo tarda unos 13 ms.

## 2026-12-31 — carteles, NPCs y casas de Terraria

Misma clase de máquina (Linux 6.12.120+, Node v24.24.0, Chrome headless, 4 núcleos, 16 GB). No toqué el reuso del base64 ni los lectores de Cookie Clicker y Kittens. El `.wld` ahora pide, además de la cabecera, los cofres, el bestiario y el pie, los rangos de carteles, NPCs y casas. Los bloques siguen sin pedirse.

El peso cambió por `secciones.js`, los tres paneles nuevos y los rangos extra de `app.js`.

| | 24 dic | 31 dic |
| --- | ---: | ---: |
| Total | 395 758 B | 412 587 B |
| Gzip | 112 900 B | 115 582 B |
| JS | 384 412 B | 401 241 B |
| HTML | 2 525 B | 2 525 B |

`secciones.js` pasó a 14 510 B (3 068 B gzip). `paneles.js` de Terraria pasó a 33 114 B. `app.js` pasó a 8 967 B.

| Caso de Cookie Clicker | 24 dic | 31 dic |
| --- | ---: | ---: |
| Fixture de Elluis | 0,85 ms | 0,72 ms |
| Sintético, 400 KB de plano, escapado | 7,8 ms | 7,2 ms |
| Basura de 2 MB, rechazada | 26,4 ms | 24,2 ms |

La decodificación de un export de texto no empeoró. Un `.wld` sintético de 20 KB, con 200 cofres y 80 entradas de bestiario, se abre en 0,59 ms. El mismo mundo con 80 carteles, 20 NPCs de pueblo y 20 casas, en 0,28 ms: la diferencia está en el ruido de esta máquina. Un mundo de 80 MB no se pide entero.

El primer pintado dio 44 ms de mediana (88, 40, 44, 48 y 36). Con el CPU a 4×, el frame de Elluis quedó en 165 ms y 2 178 nodos. Importar los lectores en un proceso nuevo tarda unos 12 ms.
