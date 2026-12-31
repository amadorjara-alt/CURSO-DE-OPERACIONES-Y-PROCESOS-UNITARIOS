# OPU Lab · Operaciones y Procesos Unitarios

**[Abrir OPU Lab en GitHub Pages](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/)** · [Comparar el aire de dos ciudades](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#aire-local) · [Consultar masas molares](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#mol-lab) · [Bibliografía](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#referencias)

OPU Lab es un laboratorio virtual de Ingeniería Industrial. Permite seguir las corrientes de un proceso, explorar los equipos en 3D y comprobar qué sucede con un balance al modificar una variable.

Es una iniciativa académica independiente de apoyo al curso de Operaciones y Procesos Unitarios de la Universidad Peruana Cayetano Heredia. Reúne **13 semanas, 43 casos interactivos y 44 modelos de equipos**. Puedes usarlo desde el navegador, sin instalar programas ni crear una cuenta.

## Cómo usar el laboratorio

1. Entra al curso y elige una semana. La pestaña **Teoría** reúne conceptos clave, diagramas, fórmulas, definiciones de variables y ejemplos.
2. Gira el equipo 3D, selecciona una pieza y consulta su función. Según el modelo, puedes aislarla, ver el interior o animar el mecanismo.
3. Abre **Práctica y simulación**. Escoge un caso, cambia una variable y activa **Comparar con los datos iniciales** para ver cómo varían los resultados.
4. Sigue las flechas del balance. En los casos con recirculación, selecciona una corriente en la tabla para reconocer su recorrido y distinguir el retorno de la purga.
5. Usa **Restablecer** para recuperar las condiciones iniciales del caso.

### Tres recorridos para empezar

- **Aire húmedo, semanas 3 y 12.** [Compara dos de las 11 ciudades peruanas](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#aire-local). La tabla muestra temperatura, humedad relativa, presión local, razón de humedad, entalpía y punto de rocío. **Ver en la carta** permite explorar la lectura antes de aplicar cambios. **Aplicar al ejercicio** actualiza las variables compatibles con el caso.
- **Balance con reacción, semana 5.** [Consulta la masa molar de una sustancia](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#mol-lab) y convierte entre masa y cantidad de sustancia o entre mol/s y kg/h. En **Práctica y simulación**, elige la combustión de metano con aire y pulsa **Ver balance en masa**. Cambia la conversión y observa cómo se redistribuye la masa entre los reactivos remanentes y los productos.
- **Recirculación y purga, semana 7.** [Abre la semana 7](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-7) y selecciona **Recirculación con purga**. Sigue el rechazo del separador hasta el punto en el que se divide. Compara la alimentación fresca con la suma del producto y la purga.

## Contenido del curso

La numeración sigue el orden de las sesiones disponibles. El recorrido pasa de la semana 7 a la 9.

| Semana | Tema principal | Casos |
| --- | --- | ---: |
| [1](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-1) | Introducción a las operaciones y procesos unitarios | 2 |
| [2](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-2) | Combustibles, poder calorífico y eficiencia energética | 1 |
| [3](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-3) | Energía, vapor y humedad | 4 |
| [4](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-4) | Balance de masa | 3 |
| [5](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-5) | Balance de masa con reacción química | 2 |
| [6](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-6) | Balance de energía | 1 |
| [7](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-7) | Aplicaciones combinadas de balances de materia y energía | 3 |
| [9](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-9) | Transporte de fluidos | 1 |
| [10](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-10) | Potencia en equipos de impulsión y compresión | 10 |
| [11](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-11) | Transferencia de calor | 2 |
| [12](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-12) | Balance de materia y energía en procesos con aire | 3 |
| [13](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-13) | Operaciones de separación y recuperación | 10 |
| [14](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#semana-14) | Producción de frío y aire acondicionado | 1 |

El laboratorio también incluye la carta psicrométrica, el diagrama de Moody y el diagrama presión–entalpía del refrigerante R134a. Las representaciones de teoría ayudan a interpretar cambios de fase, reacciones, balances y condiciones de operación.

## Tecnologías utilizadas

| Componente | Uso en OPU Lab |
| --- | --- |
| HTML5 y CSS | Estructura de la página, pestañas, tablas y distribución adaptable al tamaño de pantalla. |
| JavaScript con módulos ES | Navegación por semanas, validación de datos, balances y actualización de resultados. |
| [Three.js](https://threejs.org/) 0.170.0, WebGL y OrbitControls | Geometría, materiales, cámaras y animaciones de las maquetas. El navegador carga la biblioteca desde [jsDelivr](https://www.jsdelivr.com/package/npm/three). |
| SVG y Canvas 2D | Diagramas de bloques y flechas, gráficos de teoría y cartas interactivas. |
| MathML | Ecuaciones con fracciones verticales, subíndices y exponentes. |
| Fetch y AbortController | Consultas a servicios externos con validación de respuestas y límite de espera. |
| GitHub Actions y GitHub Pages | Preparación y publicación de los archivos estáticos. |

Los cálculos del curso se ejecutan en el navegador. Si WebGL está desactivado o la biblioteca 3D no carga, se pueden consultar la teoría y los resultados de los ejercicios.

## API y datos externos

Ambos servicios aparecen en el [directorio Public APIs](https://github.com/public-apis/public-apis). La página los consulta directamente cuando se pulsa el botón correspondiente. Estas consultas funcionan sin claves de API.

| Servicio | Datos que aporta | Qué hace el laboratorio |
| --- | --- | --- |
| [Open-Meteo · Forecast API](https://open-meteo.com/en/docs) | Temperatura y humedad relativa a 2 m, presión en superficie y hora del modelo para las ciudades elegidas. | Convierte hPa a kPa y calcula las propiedades psicrométricas. Adapta la entrada al calentador, mezclador, secador o serpentín sin alterar los otros datos del caso. |
| [Chempirical · Molecules API](https://chempirical.com/api/) | Identidad, fórmula y masa molar de cada compuesto consultado mediante su número CAS. | Comprueba el CAS y la fórmula, convierte unidades y calcula los flujos másicos por especie en el balance de combustión. |

**Consultas desde `laboratorio.mjs`**

- `GET https://api.open-meteo.com/v1/forecast` recibe las coordenadas de las ciudades y las variables meteorológicas seleccionadas.
- `GET https://chempirical.com/api/molecules/{CAS}` identifica la sustancia por su número de registro. Por ejemplo, [74-82-8 corresponde al metano](https://chempirical.com/api/molecules/74-82-8).

**Origen y límites de los datos**

- Open-Meteo ofrece estimaciones de modelos meteorológicos. Se usan las coordenadas predefinidas de las ciudades, sin solicitar la ubicación del estudiante. La tabla muestra la hora del Perú. Los datos se atribuyen a [Open-Meteo](https://open-meteo.com/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). El uso educativo de la API gratuita se rige por sus [condiciones de uso](https://open-meteo.com/en/terms).
- Chempirical proporciona la masa molar en g/mol. El conversor distingue las sustancias por su fórmula, incluida la forma anhidra del sulfato de aluminio. El navegador reutiliza las masas ya consultadas durante la sesión.
- Las consultas requieren conexión. Si un servicio falla o la respuesta cae fuera del intervalo del modelo, los datos manuales del ejercicio siguen disponibles.

## Fuentes de información

El contenido está organizado según las sesiones del curso y la bibliografía del sílabo C7308 de Ingeniería Industrial, periodo 2026-2. En la [bibliografía de la página](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/#referencias) se encuentran las fichas de las obras de Costa López, Levenspiel, McCabe y colaboradores, y Correa Noguez en el catálogo de la UPCH. Algunos textos completos requieren acceso institucional.

| Tema | Lectura de apoyo |
| --- | --- |
| Aire húmedo y propiedades psicrométricas | [ASHRAE Handbook — Fundamentals, capítulo 1](https://handbook.ashrae.org/Handbooks/F25/SI/f25_ch01/f25_ch01_si.aspx) · [Índice público de la edición de 2025](https://www.ashrae.org/technical-resources/publications-library/ashrae-handbook/table-of-contents-2025-ashrae-handbook-fundamentals). La lectura del capítulo puede requerir inicio de sesión. |
| Masa molar y cantidad de sustancia | [OpenStax, Chemistry 2e, sección 3.1](https://openstax.org/books/chemistry-2e/pages/3-1-formula-mass-and-the-mole-concept) |
| Proporciones entre reactivos y productos | [OpenStax, Chemistry 2e, sección 4.3](https://openstax.org/books/chemistry-2e/pages/4-3-reaction-stoichiometry) |

## Organización del repositorio

```text
├── README.md                     Presentación, uso y fuentes
├── GUIA-LABORATORIO.md           Guía de las sesiones
├── index.html                    Estructura, navegación y bibliografía
├── styles.css                    Estilos generales
├── laboratorio.css               Diseño del laboratorio y sus herramientas
├── laboratorio.mjs               Interacciones, diagramas e integración de API
├── assets/
│   └── logo-upch-final.png       Logotipo que carga la página
├── src/
│   ├── simuladores.mjs           Casos, variables y resolución por semana
│   ├── calculos.mjs              Funciones físicas y termodinámicas
│   ├── cartas.mjs                Carta psicrométrica y diagrama de Moody
│   ├── dom.mjs                   Acceso al documento y formato de números
│   ├── maquetas.mjs              Escenas, geometría y animación 3D
│   ├── equipos-teoria.mjs        Aplicaciones, equipos y piezas
│   ├── teoria-ampliada.mjs       Conceptos y fórmulas complementarias
│   └── quimica-teoria.mjs        Reacciones y esquemas de balances
└── .github/workflows/
    └── static.yml                Preparación y despliegue en GitHub Pages
```

El árbol resume la documentación y los archivos que utiliza la versión publicada. También se conservan `engineering.mjs`, `semanas.mjs`, `semanas.css`, `src/curso.mjs`, `src/planta.mjs` y otras variantes del logotipo fuera del despliegue actual.

## Publicación en GitHub Pages

La [página del laboratorio](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/) se actualiza al enviar cambios a la rama `main`. El [flujo de publicación](.github/workflows/static.yml) también admite ejecución manual.

1. GitHub Actions recupera la revisión que se va a publicar.
2. El paso **Preparar archivos del sitio** copia el HTML, las hojas de estilo, el JavaScript, los módulos necesarios y el logotipo a `_site/`.
3. GitHub Pages publica el contenido de esa carpeta. Los archivos nuevos que necesite el sitio deben figurar en el paso de preparación.

## Alcance académico

Los equipos, diagramas y casos representan situaciones didácticas. Los resultados dependen de las unidades, los datos de entrada y los supuestos de cada modelo. El diseño y la operación de una instalación real requieren datos de planta y una evaluación técnica específica.
