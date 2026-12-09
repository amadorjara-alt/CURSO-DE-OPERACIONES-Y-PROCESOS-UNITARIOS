# OPU Lab · Operaciones y Procesos Unitarios

**OPU Lab** es un laboratorio virtual de apoyo para estudiantes de Ingeniería Industrial. Reúne teoría, ejercicios y visualizaciones interactivas para estudiar balances de materia y energía, equipos y procesos industriales.

**[Abrir el laboratorio](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/)**

El proyecto es una iniciativa académica independiente orientada al curso de Operaciones y Procesos Unitarios de la Universidad Peruana Cayetano Heredia. Complementa las clases y los libros del curso.

## ¿Qué encontrarás?

- **Teoría por semanas:** conceptos clave, fórmulas, significado de variables y ejemplos para orientar el estudio.
- **Balances de materia y energía:** esquemas de entradas, salidas, acumulación, generación y consumo; casos con reacción y sin reacción; sistemas estacionarios y transitorios.
- **Operaciones y procesos unitarios:** explicaciones de transformaciones físicas y químicas, tipos de reacciones y ejemplos con estados de agregación.
- **Equipos industriales en 3D:** modelos referenciales que permiten explorar equipos y seleccionar algunas de sus partes.
- **Práctica interactiva:** casos con variables modificables, resultados y gráficos según el tema de cada semana.
- **Cartas y diagramas:** herramientas para estudiar, entre otros temas, aire húmedo, transporte de fluidos y refrigeración.
- **Bibliografía:** acceso a las referencias disponibles en el sitio y al catálogo universitario.

Los modelos y simulaciones son **representaciones didácticas**. Sus resultados dependen de los datos y supuestos indicados en cada caso; no representan automáticamente una planta o equipo real.

## Contenido del curso

| Semana | Tema principal |
| --- | --- |
| 1 | Introducción a las operaciones y procesos unitarios |
| 2 | Combustibles, poder calorífico y eficiencia energética |
| 3 | Energía, vapor y humedad |
| 4 | Balance de masa |
| 5 | Balance de masa con reacción química |
| 6 | Balance de energía |
| 7 | Aplicaciones combinadas de balances de materia y energía |
| 9 | Transporte de fluidos |
| 10 | Potencia en equipos de impulsión y compresión |
| 11 | Transferencia de calor |
| 12 | Balance de materia y energía en procesos con aire |
| 13 | Operaciones de separación y recuperación |
| 14 | Producción de frío y aire acondicionado |

## Cómo usar la página

1. Abre el [laboratorio](https://amadorjara-alt.github.io/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS/) y entra al curso.
2. Selecciona una semana y revisa la pestaña **Teoría**.
3. Explora los equipos, las partes disponibles y los diagramas del tema.
4. Abre **Práctica y simulación**, modifica los datos y compara los resultados con los supuestos mostrados.
5. Consulta la bibliografía si necesitas profundizar en los conceptos.

## Ejecutar el proyecto localmente

El sitio es una aplicación estática con HTML, CSS y módulos de JavaScript. No requiere un paso de compilación ni instalación de dependencias para iniciar el servidor local.

1. Clona el repositorio y entra en su carpeta:

   ```bash
   git clone https://github.com/amadorjara-alt/CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS.git
   cd CURSO-DE-OPERACIONES-Y-PROCESOS-UNITARIOS
   ```

2. Inicia un servidor HTTP local, por ejemplo con Python:

   ```bash
   python -m http.server 8000
   ```

3. Abre `http://localhost:8000` en el navegador.

Es recomendable usar un servidor HTTP en lugar de abrir directamente `index.html`, ya que la página utiliza módulos de JavaScript. La biblioteca **Three.js** se carga desde una CDN, por lo que se necesita conexión a Internet para los modelos 3D. Para verlos, el navegador debe admitir WebGL.

## Organización del repositorio

```text
├── index.html                 # Estructura y navegación del sitio
├── styles.css                 # Estilos generales
├── laboratorio.css            # Estilos del laboratorio y la teoría
├── laboratorio.mjs            # Interacción y navegación por semanas
├── assets/                    # Recursos visuales
├── src/
│   ├── simuladores.mjs        # Casos, teoría y ejercicios por semana
│   ├── calculos.mjs           # Funciones de cálculo
│   ├── cartas.mjs             # Cartas y gráficos interactivos
│   ├── maquetas.mjs           # Modelos 3D y componentes de equipos
│   ├── equipos-teoria.mjs     # Descripción de equipos y sus partes
│   ├── teoria-ampliada.mjs   # Conceptos y fórmulas complementarias
│   └── quimica-teoria.mjs    # Reacciones y diagramas de balances
└── .github/workflows/         # Publicación mediante GitHub Actions
```

## Publicación

La página se publica en **GitHub Pages** mediante el flujo de GitHub Actions configurado en el repositorio. Los cambios enviados a la rama `main` activan la publicación automática.

Si se añade un archivo necesario para el sitio, debe incluirse en el paso de preparación del flujo de publicación para que también esté disponible en GitHub Pages.

## Alcance

El laboratorio busca apoyar la comprensión de conceptos y el análisis de casos educativos. Las simplificaciones, unidades y condiciones de aplicación deben revisarse antes de interpretar cada resultado. Para el diseño o la operación de instalaciones reales se necesitan datos específicos y una evaluación técnica apropiada.
