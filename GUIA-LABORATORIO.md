# Laboratorio semanal OPU

Abre la página de GitHub Pages y selecciona una pestaña. Hay 13 sesiones, con la numeración original (de S07 se pasa a S09).

- Cada pestaña tiene un caso con entradas, resultados, fórmulas, sustitución y un esquema de corrientes.
- S01 presenta el procesamiento de quinua y la integración térmica de una refinería, a partir de las páginas 40 y 43. Los caudales usados en el simulador son de práctica.
- S10 reproduce los datos iniciales de las diapositivas 26 a 28 de bomba, ventilador y compresor. El caso de compresión señala la diferencia entre el cálculo politrópico y el valor impreso.
- Las otras sesiones ofrecen casos didácticos con datos editables. Las maquetas son esquemáticas. La carta p–h de S14 muestra la trayectoria a partir de estados ingresados.

| Archivo | Responsabilidad |
|---|---|
| `index.html` | Portada, panel semanal y cartas |
| `laboratorio.css` | Estilos del panel semanal |
| `laboratorio.mjs` | Navegación por pestañas, validación, resultados y diagrama p–h |
| `src/simuladores.mjs` | Entradas, ecuaciones, casos y resolución |
| `src/maquetas.mjs` | Geometría 3D, cámara y flujo |
| `src/cartas.mjs` | Cartas de Moody y aire húmedo |
| `src/calculos.mjs` | Correlaciones de aire húmedo y factor de Darcy |
| `src/dom.mjs` | Identificación de controles y formato |

La página carga los cálculos sin WebGL. La vista 3D necesita WebGL y acceso a Three.js.
