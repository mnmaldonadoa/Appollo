# Auditoría de estilo (antes de unificar)

Punto de partida: rama `pollos-f3c-widget-firma` (#28), antes de crear `src/tema.css`. Las líneas son de esa versión; todas se corrigieron en la rama `estilo-e1-tema` y `tests/estilo.test.js` impide que vuelvan.

## 1. Identidad visual extraída del arte (Retro-Chunky v5)

| Elemento | Valor |
|---|---|
| Paleta (10 colores) | maíz #F4D36A · ámbar #EFB04E · coral #E77D4B · terracota #BD5945 · contorno #68412F · crema #FFF8E9 · beige #F2E5CC · blanco #FFFFFF · verde #5BA165 · azul #5D8EB8 |
| Primario / secundario / acento | primario = ámbar (relleno de lo que se toca) · secundario = marrón de texto · acento de marca = marrón `--acento` · verde = «bien» |
| Estados | ok = verde profundo · precaución = ámbar profundo · alerta = terracota profundo · todos ≥ 7:1 |
| Forma | contorno marrón parejo de 2 px, colores planos, radios gordos (10/14/20/28 px y píldora), sombra de «escalón» de 3 px sin desenfoque |
| Tipografía | Nunito 800 (títulos y cifras, letras redondas y gordas como las del arte) + Roboto 400/500 (lectura) |
| Íconos e ilustración | SVG propios con contorno marrón; Pipa, Teodoro, Tecla y Bruno; 58 escenas |

## 2. Desvíos encontrados (archivo y línea)

### `src/styles.css` (1.211 líneas)

| Tipo de desvío | Cantidad | Líneas |
|---|---|---|
| colores sueltos (hex / rgb) fuera del tema | 55 | 25–26, 28–29, 38–58, 60–63, 67–68, 75–83, 85, 90–98, 100, 908, 934–936 |
| border-radius con px o % sueltos | 39 | 133, 171, 187, 190, 201, 212, 229, 328, 356, 364, 372, 395, 400, 507, 538, 552, 583, 648–649, 676, 685, 770, 880, 894, 898, 946, 965, 1045, 1049, 1060, 1067, 1090, 1097–1098, 1127, 1139, 1146, 1200, 1209 |
| font-size con rem/px sueltos | 106 | 110, 116–118, 134, 176, 180–182, 188, 202, 211, 231, 324–326, 356, 367–368, 378, 396, 429, 434, 437, 445, 455, 459, 473, 496, 499, 506, 512, 537–538, 541, 550, 561, 572, 581–582, 592, 595, 597–599, 603–604, 607–608, 613, 622, 632, 647, 682, 685, 699–701, 705–707, 709, 714, 760, 795, 800, 803, 830, 838–839, 852, 857, 890–892, 922, 963–964, 975, 993, 1012, 1016, 1019, 1021, 1036, 1056–1057, 1068, 1076–1077, 1100, 1104–1105, 1113, 1121, 1124, 1151–1152, 1167–1169, 1177, 1182, 1195, 1201, 1208 |
| font-weight numérico | 99 | 115, 117–118, 120, 134, 176, 180–181, 188, 202, 211, 326, 367, 378, 396, 414, 431, 433, 448, 459, 480, 496, 506, 518, 538, 544, 550, 552, 569, 572, 581–582, 595, 597–598, 603–604, 610–611, 622, 641, 647, 654, 659, 681, 685, 690, 699, 702, 706, 709, 713, 715, 719–720, 724, 761, 777, 780, 799, 802, 812, 822, 839, 850, 878, 890, 892, 919–922, 963, 981, 988, 991–992, 1002, 1016, 1036, 1038, 1059, 1068, 1076, 1096, 1100, 1104, 1121, 1124, 1129, 1151, 1159, 1168, 1179, 1181–1182, 1194, 1201, 1208 |
| font: abreviado con tamaño | 2 | 894, 899 |
| bordes con grosor suelto (1/1.5/2/3/4 px) | 57 | 135, 155, 182, 187, 203, 212, 328–329, 350, 361, 380, 388, 424, 437, 443, 449, 516, 527, 545, 553, 558, 568, 575, 594, 602, 606, 630, 657, 662, 676, 687, 693, 704, 711, 718, 723, 748, 756, 770, 820, 825, 834, 887, 895, 918, 974, 986, 998, 1015, 1040, 1045, 1060, 1075, 1154, 1158–1159, 1178 |
| alto/ancho táctil literal (48/56 px) | 35 | 133, 395, 423, 436, 471, 479, 515, 544, 552, 569, 576, 583, 621, 661, 724, 788, 822, 850, 880, 894, 898, 973, 1036, 1059, 1067, 1079, 1096, 1110, 1113, 1127, 1129, 1139, 1155, 1159, 1200 |

Además, en el mismo archivo: los bloques de tokens (líneas 1–102: paleta verde/Material, `--primario` verde #1B5233, fondo #F6FBF3, oscuro verde casi negro #101411) y los tres paisajes `.esc-*` (934–936, con `#0F172A` y `#F1F5F3` fuera de la paleta) vivían mezclados con los estilos de componentes. El tema oscuro estaba escrito dos veces (líneas 77–101).

### Otros archivos

| Archivo:línea | Desvío | Corrección |
|---|---|---|
| `build.py:106-107` | `theme-color` #F7F3E8 / #121A14 (verde) | salen de `--fondo` de `tema.css` |
| `build.py:137-138` | manifest `background_color`/`theme_color` #F7F3E8 | `--rc-crema` leído de `tema.css` |
| `build.py:75-78` | ícono dibujado con óvalos verde (40,90,49) y crema | íconos de Pipa sobre ámbar (`tools/gen_iconos.py` → `src/icons/`) |
| `src/ui/guia.js:29` | `overlayColor: '#1B1F2A'`, `stageRadius: 24` | lee `--rc-contorno` y `--r-xl` del tema |
| `src/vendor/driver.css` | colores y radios de la librería de la guía | la librería es de terceros; `styles.css` los sobrescribe con `.driver-popover.guia` (excepción documentada) |
| `android_assets.py:19` | `ic_launcher_background` #285A31 (verde) | ámbar de `tema.css` |
| `android_assets.py:5,16` | splash sobre #F6F1E7 e ícono verde | splash ámbar con Pipa |
| `capacitor.config.json:5` | `backgroundColor` #F6F1E7 | `--rc-crema` |
| `android/.../res/drawable/ic_launcher_background.xml` | cuadrícula verde azulada #26A69A (plantilla de Capacitor, sin uso) | borrado |
| `android/.../res/drawable-v24/ic_launcher_foreground.xml` | robot de Android por defecto (sin uso) | borrado |
| `@color/colorPrimary` etc. (heredados de Capacitor) | índigo #3F51B5 / #303F9F en barras del sistema | `values/colores_app.xml`: ámbar, contorno; barras con el `--fondo` de cada tema |
| `android/.../values/colores_widget.xml:11` | `widget_alerta` #8C1D18 (rojo del tema viejo) | #683126 (`--alerta` nuevo) |
| `src/ui/kit.css` | radios, tamaños y grosores sueltos | tokens |

## 3. Sin desvíos

Componentes en Preact (`web/**`), vistas (`src/vistas/*.js`), ilustraciones (`src/ui/ilustraciones.js`, `personajes.js`, `escenas.js`) y `body.html`: no tienen colores propios; usan `var(--…)` o `currentColor`. Sus tamaños y trazos dependen de las clases de `styles.css`.
