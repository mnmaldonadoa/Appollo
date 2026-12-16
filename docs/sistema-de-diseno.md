# Sistema de diseño de Appollo

Única fuente de verdad: **`src/tema.css`**. `src/styles.css` (componentes) y `src/ui/kit.css` solo usan `var(--…)`. `tests/estilo.test.js` falla si aparece un color, un radio, un tamaño de letra o un grosor de borde sueltos, o un `var(--x)` sin definir; `tests/paleta.test.js` valida el contraste (texto ≥ 7:1, trazos ≥ 3:1) de cada par en claro y oscuro.

Para cambiar el aspecto de la app se edita un token en `tema.css`. Nada más.

## Capas

1. **Paleta de la identidad** (`--rc-*`, iguales en claro y oscuro): maíz, ámbar, coral, terracota, contorno, crema, beige, blanco, verde, azul + sombra de apoyo. Más los fondos planos de las ilustraciones (`--il-fondo-*`).
2. **Forma**: tipografía, radios, bordes, sombras, espacio, tamaños táctiles, movimiento.
3. **Roles de color** (tabla de abajo): cambian entre claro y oscuro.
4. **Paisajes** `--esc-*` por momento del día (mañana, tarde, noche), derivados de la paleta.

## Forma

| Token | Valor | Uso |
|---|---|---|
| `--f-texto` / `--f-titulo` | Roboto / Nunito 800 | lectura / títulos y cifras |
| `--fw-normal` `--fw-medio` `--fw-titulo` | 400 · 500 · 800 | pesos |
| `--fs-base` … `--fs-cifra` | 1 · 1,125 · 1,25 · 1,5 · 1,75 · 2 · 2,5 · 3,5 rem | escala de letra (mínimo 16 px) |
| `--r-s` `--r` `--r-l` `--r-xl` | 10 · 14 · 20 · 28 px | radios |
| `--r-hoja` `--r-pildora` `--r-circulo` | 28 px arriba · 999 px · 50 % | hoja inferior, píldoras, círculos |
| `--borde-fino` `--borde` `--borde-grueso` | 1 · 2 · 3 px | grosor de contorno (2 px = el del arte) |
| `--escalon` | 3 px | desplazamiento de la sombra plana |
| `--sombra-boton` `--sombra-peligro` `--sombra-plana` | escalón con `--contorno` / `--alerta` / ninguna | sin desenfoque |
| `--e1` … `--e7` | 4 · 8 · 12 · 16 · 24 · 32 · 48 px | espacio |
| `--tocar` `--tocar-min` `--icono` `--alto-nav` | 56 · 48 · 24 · 80 px | tamaños táctiles y barras |
| `--dur` `--t-toque` `--curva` `--rebote` `--presion` | movimiento | |

## Roles de color

| Token | Claro | Oscuro |
|---|---|---|
| `--fondo` | `#FFF8E9` | `#342018` |
| `--superficie` | `#FFFFFF` | `#3E271C` |
| `--superficie-2` | `#F2E5CC` | `#4B2F22` |
| `--linea` | `#D5C5B5` | `#5E3A2A` |
| `--linea-fuerte` | `#927463` | `#A78E7D` |
| `--contorno` | `var(--rc-contorno)` | `var(--linea-fuerte)` |
| `--texto` | `#40281D` | `#FFF8E9` |
| `--secundario` | `#5E3A2A` | `#E1D1B9` |
| `--acento` | `#5E3A2A` | `#F4D36A` |
| `--primario` | `#EFB04E` | `#EFB04E` |
| `--sobre-primario` | `#40281D` | `#2F1D15` |
| `--primario-suave` | `#FAE8B4` | `#302310` |
| `--huevo` | `#F4D36A` | `#F4D36A` |
| `--huevo-suave` | `#FBE8C7` | `#2C2613` |
| `--sobre-huevo` | `#40281D` | `#2F1D15` |
| `--ok` | `#2E5032` | `#BDD5B4` |
| `--precaucion` | `#60461F` | `#F4D36A` |
| `--alerta` | `#683126` | `#F4C1A2` |
| `--sobre-alerta` | `#FFF8E9` | `#2F1D15` |
| `--ok-viva` | `var(--rc-verde)` | `var(--rc-verde)` |
| `--precaucion-viva` | `var(--rc-ambar)` | `var(--rc-ambar)` |
| `--alerta-viva` | `var(--rc-terracota)` | `var(--rc-coral)` |
| `--cielo` | `var(--rc-azul)` | `var(--rc-azul)` |
| `--t-menta` | `#E8ECD7` | `#101D12` |
| `--t-cielo` | `#E8E9E2` | `#111A21` |
| `--t-lila` | `#F5E9D2` | `#181714` |
| `--t-coral` | `#FCE7D3` | `#2E190F` |
| `--t-salvia` | `#EFEFDC` | `#0D170E` |
| `--t-durazno` | `#FCECD0` | `#302310` |
| `--t-marron` | `#F4EBDC` | `#39241A` |
| `--foco` | `#40281D` | `#F4D36A` |

`--primario` (ámbar) es **solo relleno** de lo que se toca, con `--sobre-primario` encima. El texto de marca usa `--acento`. Los tonos «-viva» y `--cielo` son decoración y nunca llevan texto.

## Fuera del tema (excepciones)

- `src/vendor/driver.css`: librería de la guía (terceros); `styles.css` la sobrescribe con `.driver-popover.guia`.
- `android/.../drawable/ic_stat_appollo.xml`: silueta blanca del aviso (Android la exige blanca).
- Los colores de Android (`colores_app.xml`, `colores_widget.xml`, `ic_launcher_background.xml`, `capacitor.config.json`) son copias del tema; `tests/android.test.js` comprueba que coinciden.
- Íconos de la app: `python3 tools/gen_iconos.py` los dibuja con Pipa y el ámbar del tema (`src/icons/`).
