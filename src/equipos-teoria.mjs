// Ilustraciones didácticas; los componentes pueden variar entre equipos reales.
// Una operación de balance puede usar equipos distintos según la corriente.
export function equipmentFor(activity){
  if(activity.type==='splitter')return 'column';
  if(activity.type==='quinoa')return 'grader';
  if(activity.chart==='air'){
    return ({mixer:'mix-air',heater:'warm-air',exchanger:'cool-air'})[activity.type]??activity.type;
  }
  return activity.type;
}

const equipos={
'mix-air':['Cámara de mezcla de aire','Dos entradas con compuertas llevan el aire a un plénum común. La mezcla se forma por el contacto entre las corrientes.','En climatización se combina aire de retorno con aire exterior antes de acondicionarlo.',['Admisión de aire A','Admisión de aire B','Compuertas de mezcla','Plénum de mezcla','Descarga de aire mezclado'],'camara'],
'warm-air':['Batería de calentamiento de aire','El aire circula por fuera de tubos con aletas. Un fluido caliente cede energía a través de las paredes metálicas.','Precalentamiento del aire de secado. Al subir la temperatura sin añadir vapor, baja la humedad relativa.',['Entrada de aire','Tubos con aletas','Colectores de calefacción','Sonda de temperatura','Salida de aire caliente'],'calor'],
'cool-air':['Serpentín de enfriamiento','El aire cede energía al serpentín. Cuando la superficie está por debajo del punto de rocío del aire, parte del vapor se condensa y cae a la bandeja.','Deshumidificación y climatización de ambientes con control de temperatura.',['Entrada de aire','Tubos con aletas','Colectores de agua fría','Bandeja y sifón','Salida de aire tratado'],'calor'],
quinoa:['Línea de procesamiento de quinua','Conjunto de operaciones que acondiciona, seca y reduce el tamaño del grano.','Preparar materias primas agroalimentarias.',['Tolva de alimentación','Equipo de limpieza','Lavador o acondicionador','Secador','Molino'],'linea'],
boiler:['Caldera','Equipo que transfiere al agua la energía liberada por un combustible para producir agua caliente o vapor.','Suministrar calor o vapor a un proceso.',['Quemador y cámara de combustión','Superficie de intercambio','Entrada de agua','Salida de vapor','Chimenea y controles'],'calor'],
humidifier:['Cámara de aire húmedo','Recinto donde se modifican o estudian las condiciones del aire y del vapor de agua.','Acondicionamiento de aire y estudio psicrométrico.',['Conducto de entrada','Cámara de tratamiento','Sistema de humidificación','Sensores','Conducto de salida'],'camara'],
mixer:['Mezclador','Recipiente o dispositivo que combina corrientes para obtener una mezcla.','Homogeneizar soluciones o suspensiones.',['Entradas de alimentación','Recipiente','Agitador y eje','Motor','Salida de mezcla'],'tanque'],
reactor:['Reactor químico','Recipiente en el que se controlan condiciones para que ocurra una reacción química.','Transformar reactivos en productos.',['Entradas de reactivos','Cuerpo del reactor','Sistema de mezcla','Control de temperatura','Salida de producto'],'tanque'],
heater:['Calentador','Equipo que transfiere calor a una corriente para elevar su temperatura.','Calentamiento sensible de agua o aire.',['Entrada del fluido','Superficie de intercambio','Fuente de calor','Aislamiento','Salida y sensores'],'calor'],
evaporator:['Evaporador','Equipo que vaporiza parte de un líquido mediante transferencia de calor.','Concentrar una solución separando solvente.',['Cuerpo o cámara','Superficie de calentamiento','Alimentación','Salida de vapor','Salida de concentrado'],'tanque'],
pipe:['Sistema de tuberías','Conductos y accesorios por los que se transporta un fluido entre equipos.','Conducir líquidos o gases y evaluar pérdidas de presión.',['Tubería','Bridas y conexiones','Válvulas','Accesorios','Tomas de presión'],'tuberia'],
pump:['Bomba centrífuga','Máquina que transfiere energía a un líquido mediante un impulsor giratorio.','Impulsar agua u otros líquidos en una instalación.',['Succión','Impulsor','Carcasa','Eje y motor','Descarga'],'bomba'],
'pump-pd':['Bomba de desplazamiento positivo','Máquina que desplaza líquido mediante cambios de volumen en cámaras de bombeo.','Dosificar o transportar líquidos, incluso viscosos.',['Entrada','Cámara','Engranajes u otro mecanismo','Eje y motor','Descarga'],'bomba'],
fan:['Ventilador centrífugo','Equipo que impulsa gas y aumenta su presión mediante un rodete.','Ventilación y transporte de aire.',['Entrada','Rodete','Carcasa espiral','Motor','Descarga'],'bomba'],
screw:['Compresor de tornillo','Máquina que eleva la presión de un gas mediante rotores helicoidales.','Suministrar aire comprimido.',['Admisión','Rotores','Carcasa','Motor','Descarga y sistema de lubricación'],'bomba'],
exchanger:['Intercambiador de calor','Equipo que transfiere energía térmica entre corrientes sin mezclarlas directamente en el modelo.','Calentar, enfriar o recuperar calor.',['Entradas y salidas','Superficie de intercambio','Carcasa o bastidor','Sellos o juntas','Instrumentación'],'intercambiador'],
dryer:['Secador','Equipo que facilita la transferencia de calor y masa para retirar humedad de un sólido.','Secar productos antes de su almacenamiento o procesamiento.',['Alimentación de sólido húmedo','Cámara de secado','Entrada de aire caliente','Salida de aire húmedo','Descarga de producto'],'camara'],
column:['Columna de separación','Recipiente vertical en el que se ponen en contacto corrientes o se separan fases.','Separación por destilación o contacto entre fases, según el proceso.',['Cuerpo de columna','Alimentación','Internos de contacto','Salida superior','Salida inferior'],'columna'],
chiller:['Sistema de refrigeración por compresión','Circuito que hace circular refrigerante entre cuatro equipos para extraer calor.','Enfriar agua o procesos industriales.',['Evaporador','Compresor','Condensador','Válvula de expansión','Tuberías de refrigerante'],'ciclo'],
absorber:['Columna de absorción','Equipo donde un componente pasa desde una corriente gaseosa a un líquido absorbente.','Captura o recuperación de un soluto gaseoso.',['Entrada de gas','Entrada de solvente','Zona de contacto','Salida de gas','Salida de líquido'],'columna'],
'crystal-evap':['Cristalizador por evaporación','Equipo en el que se retira solvente para favorecer la sobresaturación y formación de cristales.','Recuperar un sólido cristalino de una solución.',['Cámara','Alimentación','Circuito de calentamiento','Salida de vapor','Descarga de suspensión'],'tanque'],
'crystal-cool':['Cristalizador por enfriamiento','Equipo que enfría una solución para generar sobresaturación y cristales cuando la solubilidad disminuye.','Obtención de cristales por enfriamiento.',['Recipiente','Agitador','Sistema de enfriamiento','Alimentación','Descarga de cristales y licor'],'tanque'],
filterpress:['Filtro prensa','Equipo de filtración por lotes en el que una suspensión pasa a través de medios filtrantes entre placas.','Separar torta sólida y filtrado.',['Placas','Telas filtrantes','Bastidor','Alimentación de suspensión','Descarga de torta y filtrado'],'intercambiador'],
'rotary-filter':['Filtro rotatorio al vacío','Tambor giratorio con medio filtrante que retiene sólidos mientras se extrae líquido.','Filtración continua de suspensiones.',['Tambor','Medio filtrante','Cuba','Sistema de vacío','Rascador de torta'],'camara'],
settler:['Espesador por sedimentación','Tanque en el que los sólidos suspendidos se separan del líquido por gravedad.','Concentrar lodos y obtener líquido clarificado.',['Tanque','Alimentación','Zona de sedimentación','Salida de clarificado','Descarga de lodo'],'tanque'],
centrifuge:['Centrífuga','Equipo rotatorio que intensifica la separación de fases de distinta densidad.','Separar suspensiones o fases líquidas según la configuración.',['Rotor','Carcasa','Alimentación','Motor','Salidas de fases'],'bomba'],
traydryer:['Secador de bandejas','Cámara en la que el producto se distribuye sobre bandejas y se expone a aire de secado.','Secar sólidos por lotes.',['Cámara','Bandejas','Ventilador','Calentador','Conducto de salida'],'camara'],
'water-boiler':['Tanque de vaporización','Recipiente en el que se suministra calor al agua para elevar su temperatura y formar vapor.','Estudiar calentamiento sensible y vaporización.',['Recipiente','Entrada de agua','Calentador','Salida de vapor','Instrumentos de control'],'calor'],
'reactor-combustion':['Cámara de combustión','Recinto donde se ponen en contacto combustible y oxidante para liberar energía.','Generación de calor y estudio de balances de reacción.',['Entrada de combustible','Entrada de aire','Quemador','Cámara','Salida de gases'],'calor'],
wall:['Pared aislada','Conjunto de capas que ofrece resistencia al paso del calor.','Reducir pérdidas térmicas en equipos o edificios.',['Superficie caliente','Pared','Aislante','Superficie fría','Capas de convección'],'intercambiador'],
};
Object.assign(equipos,{
'fan-axial':['Ventilador axial','El rodete impulsa el aire en la dirección del eje a través de una envolvente cilíndrica.','Ventilar naves y mover grandes caudales de aire.',['Admisión y rejilla','Rodete axial','Carcasa y soporte','Motor y eje','Brida de salida'],'bomba'],
'fan-mixed':['Ventilador helicocentrífugo','Las palas y el cubo cónico desvían el aire en dirección axial y radial.','Impulsar aire en conductos de ventilación.',['Entrada','Rodete de flujo mixto','Carcasa','Motor','Salida'],'bomba'],
'compressor-piston':['Compresor alternativo de pistón','El pistón reduce el volumen del gas dentro del cilindro. Las válvulas separan la admisión de la descarga.','Suministrar aire comprimido a herramientas y servicios auxiliares.',['Admisión','Pistón y vástago','Cilindro y culata','Motor','Descarga y manómetro'],'bomba'],
'compressor-centrifugal':['Compresor centrífugo','El rodete acelera el gas y una parte de su energía cinética se transforma en presión en el difusor.','Comprimir gases de proceso de forma continua.',['Entrada axial','Rodete','Carcasa y difusor','Motor','Descarga tangencial'],'bomba'],
'compressor-axial':['Compresor axial','Las etapas sucesivas de álabes móviles y fijos elevan la presión del gas que circula a lo largo del eje.','Alimentar turbinas de gas y sistemas de gran caudal.',['Admisión','Álabes del rotor y estator','Carcasa','Eje de accionamiento','Salida'],'bomba'],

grader:['Equipo de limpieza y selección','Máquina que separa impurezas o clasifica granos por tamaño mediante una superficie de separación.','Acondicionar materias primas alimentarias antes de su transformación.',['Tolva','Superficie de clasificación','Bastidor','Salida de producto','Salida de impurezas'],'linea'],
mill:['Molino','Equipo que reduce el tamaño de materiales mediante esfuerzos mecánicos.','Moler granos y preparar materias primas para operaciones posteriores.',['Tolva de alimentación','Cámara de molienda','Rotor o mecanismo de trituración','Motor','Descarga de producto'],'bomba'],
crusher:['Triturador de mandíbulas','Equipo que reduce sólidos mediante compresión entre una mandíbula fija y otra móvil.','Trituración primaria de minerales, piedra y otros materiales frágiles; es un equipo referencial distinto del molino de granos.',['Tolva de alimentación','Mandíbula fija','Mandíbula móvil','Motor y transmisión','Salida de material'],'bomba'],
valve:['Válvula de expansión','Dispositivo que reduce la presión de un fluido al pasar por una restricción controlada.','Regular el refrigerante entre el condensador y el evaporador.',['Cuerpo','Entrada','Restricción o mecanismo de regulación','Salida','Elemento de control'],'tuberia'],
bypass:['Sistema con derivación','Conjunto de tuberías que divide una alimentación entre una ruta de tratamiento y otra que la rodea.','Regular la fracción que pasa por una etapa de tratamiento.',['Divisor','Rama de tratamiento','Rama de derivación','Mezclador','Válvulas y tuberías'],'linea'],
recycle:['Sistema con recirculación','Configuración en la que una corriente de salida vuelve a una etapa anterior.','Recuperar material y mantener condiciones de proceso.',['Mezclador','Equipo de proceso','Separador','Línea de retorno','Conexiones'],'linea'],
purge:['Sistema con recirculación y purga','Circuito de retorno que retira una fracción de la corriente para controlar su acumulación.','Controlar la concentración de componentes no deseados.',['Mezclador','Proceso','Separador','Retorno','Línea de purga'],'linea'],
splitter:['Divisor de corrientes','Dispositivo que reparte una alimentación en dos corrientes de salida.','Distribuir un flujo entre etapas de proceso.',['Entrada','Punto de división','Primera salida','Segunda salida','Válvulas de control'],'tuberia'],
distillation:['Columna de destilación','Columna que separa componentes aprovechando diferencias de volatilidad.','Obtener corrientes con distintas composiciones.',['Alimentación','Platos o relleno','Condensador','Rehervidor','Salidas de destilado y fondos'],'columna'],
'compressor-multi':['Compresión multietapa','Sistema que eleva la presión del gas en varias etapas, con enfriamiento intermedio en el caso mostrado.','Producir aire o gas comprimido a mayor presión.',['Primera etapa','Interenfriador','Segunda etapa','Admisión','Descarga'],'linea']
});
export function descripcionEquipo(type){return equipos[type];}
export function descripcionParte(nombre){
  const reglas=[
    [/accesorios/i,'Los cambios de dirección y de sección aportan resistencia local al paso del fluido.'],
    [/cilindro y culata/i,'El cilindro guía el pistón. La culata cierra la cámara y aloja las válvulas de admisión y descarga.'],
    [/^tambor$/i,'Al girar, sumerge una parte del medio filtrante en la suspensión y lleva la torta hasta el rascador.'],
    [/sistema de vacío/i,'Reduce la presión dentro del tambor para que el líquido atraviese el medio filtrante.'],
    [/plénum/i,'En esta cámara se redistribuyen las dos corrientes de aire y se mezclan antes de salir al conducto común.'],
    [/compuertas de mezcla/i,'La inclinación de las lamas modifica la resistencia al paso del aire en cada entrada.'],
    [/admisión de aire [AB]/i,'Recibe una corriente de aire con su propio caudal de aire seco, temperatura y humedad relativa.'],
    [/tubos con aletas/i,'Las aletas aumentan la superficie de contacto con el aire y conducen calor entre este y los tubos.'],
    [/colectores/i,'Distribuyen el fluido entre los tubos y reúnen el retorno sin mezclarlo con la corriente de aire.'],
    [/sonda de temperatura/i,'Mide la temperatura de salida para regular el aporte de calor.'],
    [/bandeja y sifón/i,'La bandeja reúne el agua condensada. El sello de agua del sifón limita la entrada de aire por el drenaje.'],
    [/pistón y vástago/i,'El vástago transmite el movimiento alternativo al pistón. La compresión ocurre cuando disminuye el volumen de la cámara.'],
    [/álabes del rotor/i,'Los álabes móviles transfieren energía al gas. Los fijos lo desaceleran y lo orientan hacia la etapa siguiente.'],
    [/brida de salida/i,'Une la descarga al conducto y proporciona una superficie de apoyo para la junta de sellado.'],
    [/manómetro/i,'Indica la presión de descarga del gas mediante la aguja de la esfera.'],
    [/superficie de clasificación/i,'La malla vibrante retiene las partículas mayores que sus aberturas y deja pasar las más pequeñas al nivel inferior.'],
    [/ca(lentador|lentamiento)|fuente de calor/i,'Aporta energía térmica a la corriente de proceso a través de una superficie de intercambio.'],
    [/humidificación/i,'La tubería reparte agua entre las boquillas. Las gotas amplían el área de contacto con el aire y favorecen su evaporación.'],
    [/zona de sedimentación/i,'La gravedad separa las partículas más densas del líquido. Las rastras llevan el lodo hacia el fondo.'],
    [/internos de contacto|platos o relleno|zona de contacto/i,'Aumentan el contacto entre las fases y favorecen la transferencia de materia entre el gas y el líquido.'],
    [/rehervidor/i,'Aporta calor al líquido de fondo y devuelve parte de esa corriente como vapor a la columna.'],
    [/rama de derivación/i,'Conduce una parte de la alimentación al punto de mezcla sin pasar por el tratamiento.'],
    [/rama de tratamiento/i,'Conduce la fracción de alimentación que atraviesa el equipo de proceso.'],
    [/punto de división|divisor/i,'Reparte el caudal de entrada entre las dos ramas.'],
    [/mezclador/i,'Recibe dos corrientes y reúne sus caudales en una salida común.'],
    [/retorno/i,'Lleva una fracción de una corriente posterior hacia una etapa anterior del proceso.'],
    [/purga/i,'Retira una fracción del retorno para limitar la acumulación de componentes indeseados.'],
    [/superficie caliente|superficie fría/i,'Delimita la cara de la pared en contacto con el medio y recibe o cede calor según la diferencia de temperaturas.'],
    [/aislante/i,'Su baja conductividad térmica aumenta la resistencia de la pared al paso del calor.'],
    [/convección/i,'Representan las regiones de fluido cercanas a la pared en las que cambia la temperatura.'],
    [/pared/i,'Transmite energía por conducción a través de su espesor y sirve de soporte a las capas de aislamiento.'],
    [/interenfriador/i,'Retira calor del gas entre las etapas de compresión para reducir la temperatura de entrada a la siguiente.'],
    [/etapa/i,'Comprime el gas hasta una presión intermedia o final como parte de una secuencia de compresión.'],
    [/evaporador/i,'Recibe calor del medio que se quiere enfriar y permite que se vaporice el refrigerante.'],
    [/ventilador/i,'Impulsa aire a través de la cámara para renovar el contacto con las superficies húmedas.'],
    [/separador/i,'Separa la alimentación en corrientes con composiciones diferentes según el mecanismo empleado.'],
    [/equipo de proceso|^proceso$/i,'Transforma la corriente combinada antes de enviar el producto al separador.'],

    [/mandíbula fija/i,'Superficie fija contra la que se comprime el material durante la trituración.'],
    [/mandíbula móvil/i,'Superficie que se mueve respecto de la mandíbula fija y comprime el material.'],
    [/tela|medio filtrante/i,'Forma la barrera porosa que retiene partículas mientras permite el paso del filtrado.'],
    [/placas/i,'Las placas sostienen el medio filtrante o forman canales de intercambio según el equipo.'],
    [/tolva/i,'Recibe el material y lo guía hacia la etapa de procesamiento.'],
    [/impulsor|rodete/i,'Elemento giratorio que transfiere energía al fluido; normalmente está dentro de la carcasa.'],
    [/rotor|engranajes/i,'Mecanismo giratorio que participa en la transformación o el desplazamiento del material.'],
    [/agitador|sistema de mezcla/i,'Promueve el movimiento y contacto de los materiales dentro del recipiente.'],
    [/motor|eje/i,'Aporta y transmite movimiento mecánico al elemento de trabajo.'],
    [/quemador/i,'Introduce y mezcla combustible y oxidante para sostener la combustión en la cámara.'],
    [/chimenea/i,'Conduce gases de combustión hacia la descarga; su configuración depende de la instalación.'],
    [/vapor/i,'Conexión por la que circula vapor; su función de entrada o salida depende del proceso.'],
    [/evaporador/i,'Absorbe calor del medio que se quiere enfriar y permite la evaporación del refrigerante.'],
    [/condensador/i,'Transfiere calor al medio de enfriamiento y favorece la condensación del vapor.'],
    [/compresor/i,'Eleva la presión del gas mediante aporte de trabajo mecánico.'],
    [/calent|intercambio|enfriamiento|aislamiento/i,'Favorece la transferencia de calor o reduce las pérdidas, según la función indicada en el componente.'],
    [/sensor|instrument|control|tomas de presión/i,'Permite medir o regular una variable de operación como presión, temperatura o caudal.'],
    [/succión|entrada|alimentación|admisión/i,'Es el punto por el que ingresa la corriente o material al equipo.'],
    [/descarga|salida/i,'Es la conexión por la que sale la corriente o el material procesado.'],
    [/carcasa|cuerpo|recipiente|cámara|tanque|cuba/i,'Contiene o protege la zona donde ocurre la operación; su construcción depende del fluido y del diseño.'],
    [/bastidor|soporte/i,'Sostiene el equipo y contribuye a mantener alineados sus componentes.'],
    [/válvula|restricción/i,'Regula el paso de fluido o provoca una caída de presión según su función.'],
    [/tubería|conexiones|bridas/i,'Conduce el fluido y permite conectar equipos y accesorios de forma desmontable cuando corresponde.'],
    [/junta|sello/i,'Ayuda a evitar fugas entre superficies o zonas de contacto.'],
    [/bandeja/i,'Sostiene y distribuye el material dentro de la cámara de secado.'],
    [/superficie de clasificación/i,'Separa materiales según el criterio del equipo, por ejemplo, su tamaño.'],
    [/filtro|rascador/i,'Interviene en la retención o retirada de sólidos durante la separación.']
  ];
  return reglas.find(([patron])=>patron.test(nombre))?.[1] ?? 'Forma parte de este equipo y contribuye a la operación indicada. Su diseño y ubicación varían según el fabricante.';
}
export function esquemaEquipo(tipo){
const common='<rect x="5" y="5" width="310" height="170" rx="16" fill="#102b3b" stroke="#345c70"/><path d="M28 90h45m175 0h43" stroke="#78ded2" stroke-width="5"/><path d="M65 83l10 7-10 7M283 83l10 7-10 7" fill="none" stroke="#78ded2" stroke-width="3"/>';
const shapes={tanque:'<rect x="105" y="35" width="110" height="112" rx="35" fill="#8fa7ad" stroke="#d7e5e6" stroke-width="3"/><path d="M160 22v96m-24-27h48m-40 15h32" stroke="#345c70" stroke-width="5"/><rect x="145" y="16" width="30" height="18" rx="3" fill="#dce6e5"/>',columna:'<rect x="132" y="22" width="56" height="137" rx="25" fill="#9aafb2" stroke="#d7e5e6" stroke-width="3"/><path d="M136 55h48M136 85h48M136 115h48" stroke="#44636c" stroke-width="4"/><path d="M160 22V10m0 149v12" stroke="#d7e5e6" stroke-width="5"/>',bomba:'<circle cx="155" cy="90" r="46" fill="#96acb0" stroke="#e3eeea" stroke-width="3"/><circle cx="155" cy="90" r="20" fill="#425f68"/><path d="M155 45v25m45 20h-25m-20 45v-25m-45-20h25" stroke="#d8e5e5" stroke-width="5"/><rect x="206" y="69" width="52" height="42" rx="7" fill="#748d94"/>',intercambiador:'<rect x="101" y="43" width="118" height="94" rx="8" fill="#93adb1" stroke="#d7e5e6" stroke-width="3"/><path d="M118 53v74m17-74v74m17-74v74m17-74v74m17-74v74m17-74v74" stroke="#4c6c75" stroke-width="6"/>',camara:'<rect x="92" y="35" width="135" height="112" rx="8" fill="#849da4" stroke="#d7e5e6" stroke-width="3"/><path d="M106 60h107M106 85h107M106 110h107" stroke="#3e6570" stroke-width="6"/>',calor:'<rect x="108" y="30" width="104" height="120" rx="20" fill="#91a8ad" stroke="#d7e5e6" stroke-width="3"/><path d="M130 116c-10-19 12-26 5-46 28 17 39 31 24 46 21-3 29-17 22-28 22 22 7 46-23 46-16 0-24-7-28-18z" fill="#f4a867"/>',tuberia:'<path d="M80 100h60V50h60v50h45" fill="none" stroke="#a5c1c5" stroke-width="21" stroke-linejoin="round"/><circle cx="140" cy="50" r="10" fill="#e6b66e"/>',ciclo:'<rect x="70" y="45" width="70" height="40" rx="7" fill="#91acb0"/><circle cx="214" cy="65" r="23" fill="#91acb0"/><rect x="180" y="112" width="70" height="32" rx="6" fill="#91acb0"/><path d="M140 65h51m23 23v24m-34 16h-75V85" fill="none" stroke="#78ded2" stroke-width="5"/>',linea:'<path d="M78 93h165" stroke="#78ded2" stroke-width="5"/><rect x="81" y="60" width="40" height="65" rx="5" fill="#99b1b4"/><rect x="141" y="50" width="45" height="85" rx="7" fill="#99b1b4"/><rect x="206" y="61" width="38" height="64" rx="5" fill="#99b1b4"/>'};
return '<svg viewBox="0 0 320 180" role="img" aria-label="Esquema referencial del equipo">'+common+(shapes[tipo]||shapes.tanque)+'</svg>';
}
