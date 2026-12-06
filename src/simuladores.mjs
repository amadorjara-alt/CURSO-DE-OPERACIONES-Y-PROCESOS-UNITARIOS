import { humidity, friction, moistAirState } from './calculos.mjs?v=20261206-5';
import { format } from './dom.mjs?v=20261206-5';

const f = value => format.format(value);
const field = (label, unit, value, min = 0, max = Infinity, step = 'any') =>
  ({ label, unit, value, min, max, step });
const positive = (label, unit, value) => field(label, unit, value, 0.000001);
const percent = (label, value) => field(label, '%', value, 0, 100);
const metric = (label, value, unit) => ({ label, value, unit });
const answer = (metrics, steps, streams = [], cycle = null) => ({ metrics, steps, streams, cycle });
const match = (name, detail, type) => ({ name, detail, type });

export const pumpCases = [
  {
    name: 'Bomba centrífuga', type: 'pump', source: 'S10 · diapositiva 26',
    brief: 'Dimensiona la potencia del motor para impulsar agua en el sistema de la diapositiva.',
    inputs: [positive('Caudal de agua', 'm³/h', 50), positive('Altura manométrica', 'm', 23),
      field('Rendimiento', '%', 72, 1, 100), field('Factor de servicio', '—', 1.15, 1)],
    formula: 'Pₕ = ρgQH     Pₑⱼₑ = Pₕ/η     Pmotor = Pₑⱼₑ · FS',
    check: 'En los datos base la diapositiva selecciona un motor comercial de 5,5 kW.',
    solve([q, h, efficiency, service]) {
      const flow = q / 3600, hydraulic = 1000 * 9.81 * flow * h / 1000;
      const shaft = hydraulic / (efficiency / 100);
      return answer([metric('Potencia hidráulica', hydraulic, 'kW'), metric('Potencia en el eje', shaft, 'kW'), metric('Motor mínimo por cálculo', shaft * service, 'kW')],
        ['Convierte el caudal: ' + f(q) + ' ÷ 3600 = ' + f(flow) + ' m³/s.',
         'Sustituye ρ = 1000 kg/m³ y g = 9,81 m/s². Pₕ = 1000 · 9,81 · ' + f(flow) + ' · ' + f(h) + ' ÷ 1000 = ' + f(hydraulic) + ' kW.',
         'Divide por η = ' + f(efficiency / 100) + ' y aplica el factor de servicio ' + f(service) + '.'],
        ['Agua · ' + f(q) + ' m³/h', 'Motor · ' + f(shaft * service) + ' kW', 'Altura añadida · ' + f(h) + ' m']);
    }
  },
  {
    name: 'Ventilador centrífugo', type: 'fan', source: 'S10 · diapositiva 27',
    brief: 'Suma las presiones estática y dinámica para estimar la potencia del ventilador.',
    inputs: [positive('Caudal de aire', 'm³/h', 10000), field('Presión estática', 'Pa', 250),
      field('Velocidad del aire', 'm/s', 8), field('Rendimiento', '%', 68, 1, 100), field('Factor de servicio', '—', 1.2, 1)],
    formula: 'ΔPt = ΔPe + ρv²/2     Pₑⱼₑ = QΔPt/η     Pmotor = Pₑⱼₑ · FS',
    check: 'Para el caso base, la diapositiva selecciona un motor comercial de 1,5 kW.',
    solve([q, pressure, v, efficiency, service]) {
      const dynamic = 1.2 * v ** 2 / 2, total = pressure + dynamic;
      const shaft = q / 3600 * total / (efficiency / 100) / 1000;
      return answer([metric('Presión total', total, 'Pa'), metric('Potencia en el eje', shaft, 'kW'), metric('Motor mínimo por cálculo', shaft * service, 'kW')],
        ['Con ρ = 1,2 kg/m³, ΔPd = 1,2 · ' + f(v) + '² ÷ 2 = ' + f(dynamic) + ' Pa.',
         'Suma ΔPt = ' + f(pressure) + ' + ' + f(dynamic) + ' = ' + f(total) + ' Pa.',
         'Multiplica por Q = ' + f(q / 3600) + ' m³/s, divide por η = ' + f(efficiency / 100) + ' y aplica FS = ' + f(service) + '.'],
        ['Aire · ' + f(q) + ' m³/h', 'Ventilador · ' + f(shaft) + ' kW', 'ΔPt · ' + f(total) + ' Pa']);
    }
  },
  {
    name: 'Compresor de tornillo', type: 'screw', source: 'S10 · diapositiva 28',
    brief: 'Estima la potencia de compresión politrópica usando presiones absolutas.',
    inputs: [positive('Caudal normal', 'Nm³/h', 100), field('Relación P₂/P₁', '—', 7, 1),
      positive('Temperatura de entrada', 'K', 293), field('Exponente politrópico', '—', 1.3, 1.01, 1.67),
      field('Rendimiento mecánico', '%', 85, 1, 100)],
    formula: 'Pₑⱼₑ = ṁ · [n/(n−1)] · R · T₁ · [(P₂/P₁)^((n−1)/n) − 1] / η',
    check: 'La diapositiva reporta 22 kW para el caso base. Al evaluar la ecuación con los datos indicados se obtiene otro valor.',
    solve([qn, ratio, t, n, efficiency]) {
      const mass = qn * 1.2 / 3600;
      const gasPower = mass * n / (n - 1) * 287 * t * (ratio ** ((n - 1) / n) - 1) / 1000;
      return answer([metric('Flujo másico', mass, 'kg/s'), metric('Potencia al gas', gasPower, 'kW'), metric('Potencia en el eje', gasPower / (efficiency / 100), 'kW')],
        ['Usa la densidad de la diapositiva: ṁ = ' + f(qn) + ' · 1,2 ÷ 3600 = ' + f(mass) + ' kg/s.',
         'Sustituye R = 287 J/(kg·K), T₁ = ' + f(t) + ' K, n = ' + f(n) + ' y P₂/P₁ = ' + f(ratio) + '.',
         'Divide los ' + f(gasPower) + ' kW por η = ' + f(efficiency / 100) + '.'],
        ['Aire · ' + f(mass) + ' kg/s', 'Compresión politrópica', 'P₂/P₁ · ' + f(ratio)]);
    }
  }
];


const volumetricPump = {
  name: 'Bomba volumétrica de engranajes', type: 'pump-pd', family: 'Bombas',
  source: 'S10 · diapositiva 23. Caso de práctica con datos editables.',
  brief: 'Un aceite se impulsa con una bomba volumétrica entre dos niveles de presión.',
  instructions: ['Observa la entrada, el par de engranajes y la descarga. El fluido avanza por el perímetro de la carcasa.',
    'Convierte el caudal y la presión. Calcula la potencia hidráulica y la potencia en el eje.'],
  inputs: [positive('Caudal', 'm³/h', 12), positive('Aumento de presión', 'bar', 18), field('Rendimiento global', '%', 74, 1, 100)],
  formula: 'Pₕ = Q Δp     Pₑⱼₑ = Pₕ/η',
  check: 'Aumenta la presión a caudal fijo y compara ambas potencias.',
  solve([q, dp, efficiency]) {
    const flow = q / 3600, pressure = dp * 100000, hydraulic = flow * pressure / 1000, shaft = hydraulic/(efficiency/100);
    return answer([metric('Caudal volumétrico',flow,'m³/s'), metric('Potencia hidráulica',hydraulic,'kW'), metric('Potencia en el eje',shaft,'kW')],
      ['Convierte el caudal: '+f(q)+' ÷ 3600 = '+f(flow)+' m³/s. Convierte Δp = '+f(dp)+' bar a '+f(pressure)+' Pa.',
       'Multiplica Q · Δp y divide por 1000: Pₕ = '+f(hydraulic)+' kW.',
       'Divide entre η = '+f(efficiency/100)+' para obtener '+f(shaft)+' kW en el eje.'],
      ['Aceite · '+f(q)+' m³/h','Potencia en el eje · '+f(shaft)+' kW','Aumento de presión · '+f(dp)+' bar']);
  }
};

function fanVariant(name, type, initial, geometry) {
  const parent = pumpCases[1];
  return {
    ...parent, name, type, family:'Ventiladores', source:'S10 · diapositivas 12–14. Caso de práctica con datos editables.',
    brief:'Dimensiona la potencia del '+name.toLowerCase()+' a partir del caudal y el aumento de presión estática.',
    instructions:[geometry,'Calcula la presión dinámica y súmala a la estática. Aplica el rendimiento y el factor de servicio.'],
    check:'Duplica la velocidad del aire con presión estática fija y observa cómo cambia la presión total.',
    inputs: parent.inputs.map((spec,i)=>({...spec,value:initial[i]})),
    solve(values) {
      const result = parent.solve(values);
      result.steps = result.steps.map(s => s.replace('Para el caso base, la diapositiva selecciona un motor comercial de 1,5 kW.', ''));
      return result;
    }
  };
}

function compressorVariant(name, type, initial, geometry) {
  return {
    name, type, family:'Compresores', source:'S10 · diapositivas 17–20. Caso de práctica con datos editables.',
    brief:'Compara la temperatura de descarga ideal y estimada y calcula la potencia de compresión de aire.',
    instructions:[geometry,'Usa presiones absolutas. Calcula la temperatura isentrópica, corrige por rendimiento y aplica el balance de entalpía.'],
    inputs: [
      positive('Caudal normal de aire','Nm³/h',initial[0]),
      field('Relación absoluta P₂/P₁','—',initial[1],1,30),
      positive('Temperatura de succión','K',293),
      field('Rendimiento isentrópico','%',initial[2],1,100)
    ],
    formula:'T₂s = T₁ · (P₂/P₁)^((γ−1)/γ)     T₂ = T₁ + (T₂s−T₁)/ηs     Pₑⱼₑ ≈ ṁcp(T₂−T₁)',
    check:'Sube la relación de compresión a caudal fijo y compara la potencia y la temperatura de descarga.',
    solve([qn, ratio, t, efficiency]) {
      const gamma=1.4, cp=1.005, mass=qn*1.2/3600, ideal=t*ratio**((gamma-1)/gamma);
      const actual=t+(ideal-t)/(efficiency/100), power=mass*cp*(actual-t);
      return answer([metric('Flujo másico',mass,'kg/s'),metric('Descarga isentrópica',ideal,'K'),
        metric('Descarga estimada',actual-273.15,'°C'),metric('Potencia de compresión estimada',power,'kW')],
        ['Usa aire ideal con γ = 1,4, cp = 1,005 kJ/(kg·K) y densidad de referencia 1,2 kg/m³. Convierte Q normal a ṁ = '+f(mass)+' kg/s.',
         'Sustituye T₁ y P₂/P₁ = '+f(ratio)+' para hallar T₂s = '+f(ideal)+' K.',
         'Divide el salto isentrópico de temperatura por ηs = '+f(efficiency/100)+' para estimar el salto real.',
         'Multiplica por ṁcp. El modelo toma el compresor como adiabático y omite pérdidas mecánicas adicionales.'],
        ['Aire · '+f(mass)+' kg/s','Potencia · '+f(power)+' kW','Descarga · '+f(actual-273.15)+' °C']);
    }
  };
}

const multistage = {
  name:'Compresión multietapa con enfriador', type:'compressor-multi', family:'Compresores',
  source:'S10 · diapositiva 21. Caso de práctica con datos editables.',
  brief:'Compara la compresión en una etapa con una compresión escalonada que enfría el aire entre etapas.',
  instructions:['Selecciona la primera etapa, el enfriador y la segunda etapa de la vista 3D. La vista muestra dos equipos como ejemplo.',
    'Reparte la relación de presiones entre las etapas y calcula la potencia total con enfriamiento ideal.'],
  inputs:[positive('Caudal normal de aire','Nm³/h',100),field('Relación total Pfinal/Pinicial','—',7,1,30),
    positive('Temperatura de entrada','K',293),field('Rendimiento por etapa','%',80,1,100),
    field('Número de etapas','—',2,1,6,1)],
  formula:'retapa = rtotal^(1/N)     ΔTetapa = T₁(retapa^((γ−1)/γ)−1)/ηs     Ptotal ≈ NṁcpΔTetapa',
  check:'Pon una etapa y luego dos. Con una etapa, la potencia comparada coincide. Con dos y enfriamiento ideal, la potencia baja.',
  solve([q, ratio, temperature, efficiency, stages]) {
    if(!Number.isInteger(stages))throw Error('El número de etapas debe ser un entero entre 1 y 6.');
    const gamma=1.4, cp=1.005, mass=q*1.2/3600, stageRatio=ratio**(1/stages), exponent=(gamma-1)/gamma;
    const eta=efficiency/100, rise=temperature*(stageRatio**exponent-1)/eta;
    const single=mass*cp*temperature*(ratio**exponent-1)/eta, total=stages*mass*cp*rise;
    const cooling=(stages-1)*mass*cp*rise;
    return answer([metric('Relación por etapa',stageRatio,'—'),metric('Potencia en una etapa',single,'kW'),
      metric('Potencia total escalonada',total,'kW'),metric('Calor en interenfriadores',cooling,'kW'),
      metric('Temperatura de salida de etapa',temperature+rise-273.15,'°C')],
      ['Distribuye la compresión en '+stages+' etapas iguales. Cada una tiene relación '+f(stageRatio)+'.',
       'Supón que cada enfriador devuelve el aire a '+f(temperature)+' K. Calcula ΔTetapa = '+f(rise)+' K.',
       'Multiplica ṁcpΔTetapa por '+stages+' para obtener '+f(total)+' kW. Los N−1 enfriadores extraen '+f(cooling)+' kW.',
       'Evalúa también una sola etapa usando la relación total '+f(ratio)+' como comparación.'],
      ['Aire · '+f(mass)+' kg/s','Enfriamiento entre etapas · '+f(cooling)+' kW','Potencia total · '+f(total)+' kW']);
  }
};

export const week10Equipment = [
  {...pumpCases[0],family:'Bombas'}, volumetricPump,
  {...pumpCases[1],family:'Ventiladores'},
  fanVariant('Ventilador axial','fan-axial',[14000,400,6,72,1.15],
    'Mira por el eje del conducto y sigue el aire a través del rodete. La descarga mantiene la dirección del eje.'),
  fanVariant('Ventilador helicocentrífugo','fan-mixed',[11500,650,7,70,1.15],
    'Inspecciona la entrada axial y el conjunto de álabes inclinados que guía el flujo hacia la salida.'),
  {...pumpCases[2],family:'Compresores'},
  compressorVariant('Compresor alternativo de pistón','compressor-piston',[80,3,78],
    'Selecciona el cilindro, identifica el pistón y sigue las líneas de aspiración y descarga.'),
  compressorVariant('Compresor centrífugo','compressor-centrifugal',[1500,2.1,81],
    'Sigue el aire desde la entrada axial al rodete y encuentra el difusor y la descarga radial.'),
  compressorVariant('Compresor axial','compressor-axial',[8500,1.3,85],
    'Inspecciona las filas de álabes a lo largo del eje. Las etapas guían y comprimen el flujo.'),
  multistage
];

export const lessons = [
  {
    topic: 'Introducción al curso · operaciones unitarias y procesos industriales',
    cases: [
      {
        name: 'Línea de procesamiento de quinua', type: 'quinoa',
        source: 'Sesión 01 · p. 40. Etapas de la clase con caudales y rendimientos de práctica.',
        brief: 'Recorre una planta agroalimentaria y reconoce el mecanismo predominante de cada operación.',
        routeNames: ['Limpieza', 'Acondicionamiento', 'Secado', 'Molienda'],
        inputs: [positive('Alimentación de quinua', 'kg/h', 1000), percent('Merma en limpieza', 3),
          percent('Merma neta en acondicionamiento', 2), percent('Merma por agua evaporada', 8), percent('Merma en molienda', 1)],
        formula: 'ṁᵢ = ṁᵢ₋₁(1 − mᵢ)     Rendimiento global = ṁproducto / ṁentrada',
        check: 'Identifica qué etapas son mecánicas y cuál es térmica. Aumenta la merma de secado y sigue el efecto hasta la salida.',
        solve([feed, ...losses]) {
          const stages = ['Limpieza', 'Acondicionamiento', 'Secado', 'Molienda'];
          let out = feed;
          const flows = losses.map(loss => (out *= 1 - loss / 100));
          const result = answer([metric('Producto final', out, 'kg/h'), metric('Merma total', feed - out, 'kg/h'), metric('Rendimiento global', out / feed * 100, '%')],
            stages.map((name, i) => name + ': ' + f(i ? flows[i - 1] : feed) + ' · (1 − ' + f(losses[i] / 100) + ') = ' + f(flows[i]) + ' kg/h.'),
            flows.map(flow => 'Salida · ' + f(flow) + ' kg/h'));
          result.system = {
            unit: 'kg/h', input: feed, output: out, diverted: feed - out,
            stages: flows.map((quantity, i) => {
              const inlet = i === 0 ? feed : flows[i - 1];
              return { inlet, outlet: quantity, exit: inlet - quantity, fraction: losses[i] };
            })
          };
          return result;
        }
      },
      {
        name: 'Integración térmica en refinería', type: 'exchanger',
        source: 'Sesión 01 · p. 43. El ejemplo reporta 35 % de reducción. La potencia inicial es un dato de práctica.',
        brief: 'Compara la demanda de servicios de una planta antes y después de integrar su red de intercambiadores.',
        inputs: [positive('Potencia de servicios sin integración', 'kW', 1000), percent('Reducción en la demanda', 35)],
        formula: 'Pahorro = Pbase · r     Pintegrada = Pbase − Pahorro',
        check: 'Compara los balances del sistema para reducciones de 0 %, 35 % y 50 %.',
        solve([base, reduction]) {
          const saved = base * reduction / 100;
          const result = answer([metric('Ahorro de servicios', saved, 'kW'), metric('Demanda tras integración', base - saved, 'kW')],
            ['Convierte el porcentaje en fracción: ' + f(reduction / 100) + '.',
             'Multiplica los ' + f(base) + ' kW de demanda base por la fracción de ahorro.',
             'Resta ' + f(saved) + ' kW de la demanda base para comparar ambos diseños.'],
            ['Servicios base · ' + f(base) + ' kW', 'Ahorro · ' + f(saved) + ' kW', 'Demanda final · ' + f(base - saved) + ' kW']);
          result.system = { unit: 'kW', input: base, output: base - saved, diverted: saved };
          return result;
        }
      }
    ]
  },
  {
    topic: 'Combustibles, poder calorífico y eficiencia', name: 'Caldera', type: 'boiler',
    brief: 'Separa la potencia que aporta el combustible, el calor útil y las pérdidas.',
    inputs: [positive('Consumo de combustible', 'kg/h', 80), positive('Poder calorífico inferior', 'MJ/kg', 42), percent('Eficiencia referida al PCI', 85)],
    formula: 'Pcomb = ṁ · PCI / 3,6     Pútil = ηPcomb     Ppérdida = Pcomb − Pútil',
    check: 'Reduce la eficiencia y observa cómo se reparte la misma potencia de combustible.',
    solve([mass, pci, efficiency]) {
      const input = mass * pci / 3.6, useful = input * efficiency / 100;
      return answer([metric('Potencia del combustible', input, 'kW'), metric('Potencia útil', useful, 'kW'), metric('Pérdidas', input - useful, 'kW')],
        ['Multiplica ' + f(mass) + ' kg/h por ' + f(pci) + ' MJ/kg y divide por 3,6 para pasar de MJ/h a kW.',
         'Aplica el rendimiento del ' + f(efficiency) + ' % a la potencia de entrada.',
         'Resta la potencia útil de la potencia del combustible.'],
        ['Combustible · ' + f(input) + ' kW', 'Caldera', 'Útil · ' + f(useful) + ' kW · Pérdidas · ' + f(input - useful) + ' kW']);
    }
  },
  {
    topic: 'Energía, vapor y humedad', name: 'Cámara de aire húmedo', type: 'humidifier', chart: 'air',
    brief: 'Estima la razón de humedad y la entalpía a partir del bulbo seco y la humedad relativa.',
    inputs: [field('Temperatura de bulbo seco', '°C', 25, 0, 60), percent('Humedad relativa', 50), field('Presión atmosférica absoluta', 'kPa', 101.325, 70, 110)],
    formula: 'pv = φ · psat(T)     ω = 0,622pv/(P − pv)     h ≈ 1,006T + ω(2501 + 1,86T)',
    check: 'Con la temperatura fija, aumenta la humedad relativa y sigue el punto en la carta.',
    solve([t, rh, p]) {
      const omega = humidity(t, rh, p) / 1000, state = moistAirState(t, omega, p);
      const metrics = [metric('Razón de humedad', omega * 1000, 'g/kg aire seco'),
        metric('Humedad absoluta',state.absoluteHumidity*1000,'g/m³ de aire húmedo'),
        metric('Entalpía aproximada', state.h, 'kJ/kg aire seco'), metric('Bulbo húmedo aproximado',state.wet,'°C'),
        metric('Volumen específico',state.v,'m³/kg aire seco')];
      if (state.dew !== null) metrics.push(metric('Punto de rocío aproximado',state.dew,'°C'));
      return { ...answer(metrics,
        ['Obtén la presión parcial de vapor a partir de la temperatura y la humedad relativa: pv = ' + f(state.pv) + ' kPa.',
         'Usa la presión del caso: ω = 0,622 · pv/(P − pv), con P = ' + f(p) + ' kPa.',
         'Usa ω = ' + f(omega) + ' kg/kg de aire seco en la ecuación de entalpía. En la carta, baja hacia el eje x para leer el bulbo seco y proyecta horizontalmente para leer ω.'],
        ['Aire · ' + f(t) + ' °C', 'Estado · ' + f(rh) + ' % HR', 'ω · ' + f(omega * 1000) + ' g/kg']),
        airChart: { pressure:p, points:[{ label:'A', t, omega }] } };
    }
  },
  {
    topic: 'Balance de masa', name: 'Mezclador de dos corrientes', type: 'mixer',
    brief: 'Mezcla dos corrientes de distinta concentración y verifica el balance de soluto.',
    inputs: [positive('Corriente A', 'kg/h', 120), percent('Soluto en A', 10), positive('Corriente B', 'kg/h', 80), percent('Soluto en B', 30)],
    formula: 'ṁS = ṁA + ṁB     ṁsoluto = ṁA xA + ṁB xB     xS = ṁsoluto / ṁS',
    check: 'Asigna la misma concentración a ambas entradas. Verifica que la mezcla conserve esa concentración.',
    solve([a, xa, b, xb]) {
      const total = a + b, solute = (a * xa + b * xb) / 100;
      return answer([metric('Caudal mezclado', total, 'kg/h'), metric('Soluto en la salida', solute, 'kg/h'), metric('Concentración final', solute / total * 100, '%')],
        ['Suma las entradas: ' + f(a) + ' + ' + f(b) + ' = ' + f(total) + ' kg/h.',
         'Suma los aportes de soluto: ' + f(a * xa / 100) + ' + ' + f(b * xb / 100) + ' = ' + f(solute) + ' kg/h.',
         'Divide el soluto entre la masa total y multiplica por 100.'],
        ['A · ' + f(a) + ' kg/h · B · ' + f(b) + ' kg/h', 'Mezcla', 'Salida · ' + f(total) + ' kg/h']);
    }
  },
  {
    topic: 'Balance de masa con reacción química', name: 'Reactor para A + B → C', type: 'reactor',
    brief: 'Identifica el reactivo limitante y calcula las corrientes de salida para una reacción 1:1:1.',
    inputs: [positive('Alimentación de A', 'mol/s', 10), positive('Alimentación de B', 'mol/s', 8), percent('Conversión del limitante', 75)],
    formula: 'ξ = X · min(ṅA,0, ṅB,0)     ṅi,s = ṅi,0 + νi ξ',
    check: 'Intercambia las alimentaciones de A y B y observa qué reactivo pasa a ser limitante.',
    solve([a, b, conversion]) {
      const ext = Math.min(a, b) * conversion / 100, limiter = a === b ? 'mezcla estequiométrica' : a < b ? 'A' : 'B';
      return answer([metric('A sin reaccionar', a - ext, 'mol/s'), metric('B sin reaccionar', b - ext, 'mol/s'), metric('C producido', ext, 'mol/s')],
        ['Compara las alimentaciones con sus coeficientes estequiométricos. Resultado: ' + limiter + '.',
         'Multiplica el máximo avance por ' + f(conversion / 100) + '. ξ = ' + f(ext) + ' mol/s.',
         'Resta ξ a A y B. Agrega ξ a C, suponiendo que C no entra con la alimentación.'],
        ['A · ' + f(a) + ' mol/s · B · ' + f(b) + ' mol/s', 'Reactor · ξ = ' + f(ext) + ' mol/s', 'C · ' + f(ext) + ' mol/s']);
    }
  },
  {
    topic: 'Balance de energía', name: 'Calentador de agua', type: 'heater',
    brief: 'Calcula el calor sensible y la potencia requerida con una eficiencia de calentamiento dada.',
    inputs: [positive('Flujo de agua', 'kg/s', 2), field('Temperatura de entrada', '°C', 20, 0, 95),
      field('Temperatura de salida', '°C', 40, 0, 95), field('Eficiencia del calentador', '%', 90, 1, 100)],
    formula: 'Q̇ = ṁcp(Ts − Te)     Pentrada = Q̇/η     cp ≈ 4,18 kJ/(kg·K)',
    check: 'Duplica el flujo sin cambiar temperaturas y comprueba cómo cambia la potencia.',
    solve([mass, te, ts, efficiency]) {
      if (ts < te) throw Error('La salida debe ser igual o más caliente que la entrada para este modelo de calentador.');
      const delta = ts - te, heat = mass * 4.18 * delta;
      return answer([metric('Aumento térmico', delta, 'K'), metric('Calor sensible', heat, 'kW'), metric('Potencia de entrada', heat / (efficiency / 100), 'kW')],
        ['Calcula ΔT = ' + f(ts) + ' − ' + f(te) + ' = ' + f(delta) + ' K.',
         'Multiplica ' + f(mass) + ' kg/s · 4,18 kJ/(kg·K) · ' + f(delta) + ' K.',
         'Divide el calor sensible por la eficiencia en fracción.'],
        ['Agua · ' + f(te) + ' °C', 'Calor al fluido · ' + f(heat) + ' kW', 'Agua · ' + f(ts) + ' °C']);
    }
  },
  {
    topic: 'Balances combinados de masa y energía', name: 'Evaporador de concentración', type: 'evaporator',
    brief: 'Cierra el balance de sólidos antes de estimar la carga térmica de evaporación.',
    inputs: [positive('Alimentación', 'kg/h', 1000), field('Sólidos en alimentación', '%', 10, 0.01, 100), field('Sólidos en concentrado', '%', 20, 0.01, 100),
      positive('Calor latente', 'kJ/kg', 2257)],
    formula: 'ṁF xF = ṁC xC     ṁV = ṁF − ṁC     Q̇lat = ṁV λ / 3600',
    check: 'Aumenta la concentración objetivo y observa cuánta agua adicional se evapora.',
    solve([feed, xf, xc, latent]) {
      if (xc < xf) throw Error('La concentración objetivo debe ser al menos la de la alimentación.');
      const concentrate = feed * xf / xc, vapor = feed - concentrate;
      return answer([metric('Concentrado', concentrate, 'kg/h'), metric('Vapor de agua', vapor, 'kg/h'), metric('Carga latente', vapor * latent / 3600, 'kW')],
        ['Supón sólidos no volátiles. Entran ' + f(feed * xf / 100) + ' kg/h de sólidos.',
         'Divide la masa de sólidos por xC = ' + f(xc / 100) + ' para hallar el concentrado.',
         'Resta concentrado a la alimentación. Multiplica el vapor por λ y divide por 3600. Se excluye el calentamiento sensible.'],
        ['Alimento · ' + f(feed) + ' kg/h', 'Vapor · ' + f(vapor) + ' kg/h', 'Concentrado · ' + f(concentrate) + ' kg/h']);
    }
  },
  null, // La semana 8 no forma parte del curso.
  {
    topic: 'Transporte de fluidos', name: 'Tubería con pérdidas', type: 'pipe', chart: 'moody',
    brief: 'Calcula Reynolds, lee el factor de Darcy y estima la caída de presión por fricción.',
    inputs: [positive('Velocidad media', 'm/s', 2), positive('Diámetro interior', 'm', 0.05), positive('Longitud', 'm', 30),
      field('Rugosidad absoluta', 'mm', 0.045), positive('Densidad', 'kg/m³', 1000), positive('Viscosidad dinámica', 'mPa·s', 1)],
    formula: 'Re = ρvD/μ     ε/D = εm/D     ΔP = f(L/D)(ρv²/2)',
    check: 'Aumenta la rugosidad y compara el factor de Darcy y la caída de presión en régimen turbulento.',
    solve([v, d, length, eps, rho, mu]) {
      const re = rho * v * d / (mu / 1000), ratio = eps / 1000 / d;
      if (ratio > 0.05) throw Error('Usa una rugosidad relativa de hasta 0,05 para este modelo.');
      const factor = friction(re, ratio);
      const values = [metric('Reynolds', re, '—'), metric('Rugosidad relativa', ratio, '—')];
      const steps = ['Convierte μ de mPa·s a Pa·s y ε de mm a m.',
        'Calcula Re = ' + f(re) + ' y ε/D = ' + f(ratio) + '.'];
      if (!Number.isFinite(factor)) {
        steps.push('El régimen está en transición. Este modelo no asigna un factor de Darcy ni una caída de presión.');
        return { ...answer(values, steps, ['Entrada', 'Régimen de transición', 'Salida']), chartPoint: [re, ratio] };
      }
      const dp = factor * length / d * rho * v ** 2 / 2000;
      values.push(metric('Factor de Darcy', factor, '—'), metric('Caída de presión', dp, 'kPa'));
      steps.push(re < 2300 ? 'En régimen laminar usa f = 64/Re.' : 'En régimen turbulento estima f con Haaland y ubica el punto en Moody.');
      steps.push('Sustituye f en Darcy–Weisbach y divide por 1000 para expresar ΔP en kPa.');
      return { ...answer(values, steps, ['Líquido · ' + f(v) + ' m/s', 'Tramo recto · ' + f(length) + ' m', 'Pérdida · ' + f(dp) + ' kPa']), chartPoint: [re, ratio] };
    }
  },
  { topic: 'Potencia de impulsión y compresión', cases: week10Equipment },
  {
    topic: 'Transferencia de calor', name: 'Intercambiador en contracorriente', type: 'exchanger',
    brief: 'Compara las diferencias de temperatura en ambos extremos y calcula la carga estimada.',
    inputs: [positive('Coeficiente global U', 'W/(m²·K)', 450), positive('Área de intercambio', 'm²', 12),
      field('Caliente · entrada', '°C', 80, -50), field('Caliente · salida', '°C', 55, -50),
      field('Fría · entrada', '°C', 20, -50), field('Fría · salida', '°C', 45, -50)],
    formula: 'ΔT₁ = Th,e − Tc,s     ΔT₂ = Th,s − Tc,e     ΔTml = (ΔT₁−ΔT₂)/ln(ΔT₁/ΔT₂)     Q̇ = UAΔTml',
    check: 'Cambia el área con las temperaturas de terminal fijas. Compara la carga estimada.',
    solve([u, area, he, hs, ce, cs]) {
      const d1 = he - cs, d2 = hs - ce;
      if (d1 <= 0 || d2 <= 0 || he < hs || cs < ce) throw Error('Revisa las temperaturas: la corriente caliente debe enfriarse, la fría calentarse y ambas diferencias terminales resultar positivas.');
      const lm = Math.abs(d1 - d2) < 1e-8 ? d1 : (d1 - d2) / Math.log(d1 / d2);
      const heat = u * area * lm / 1000;
      return answer([metric('Diferencia media logarítmica', lm, 'K'), metric('Carga térmica estimada', heat, 'kW')],
        ['Resta temperaturas en los terminales de contracorriente. ΔT₁ = ' + f(d1) + ' K y ΔT₂ = ' + f(d2) + ' K.',
         'Cuando las diferencias coinciden, ΔTml es igual a ellas. En los demás casos aplica el cociente logarítmico.',
         'Multiplica ' + f(u) + ' · ' + f(area) + ' · ' + f(lm) + ' y convierte de W a kW.'],
        ['Caliente · ' + f(he) + ' → ' + f(hs) + ' °C', 'Transferencia · ' + f(heat) + ' kW', 'Fría · ' + f(ce) + ' → ' + f(cs) + ' °C']);
    }
  },
  {
    topic: 'Balance de materia y energía con aire', name: 'Secador por aire', type: 'dryer', chart: 'air',
    brief: 'Sigue el agua que sale del producto y pasa a la corriente de aire.',
    inputs: [positive('Flujo de aire seco', 'kg/s', 2), field('Humedad de entrada', 'g/kg aire seco', 7, 0, 50),
      field('Humedad de salida', 'g/kg aire seco', 13, 0, 70), positive('Calor latente aproximado', 'kJ/kg', 2400),
      field('Bulbo seco a la entrada', '°C', 45, 0, 60), field('Bulbo seco a la salida', '°C', 30, 0, 60),
      field('Presión atmosférica absoluta', 'kPa', 101.325, 70, 110)],
    formula: 'ṁagua = ṁas(ωs−ωe)/1000     Q̇lat ≈ ṁagua λ     ΔḢaire = ṁas(hs−he)',
    check: 'Iguala las humedades de entrada y salida y verifica el balance de agua.',
    solve([air, wi, wo, latent, ti, to, p]) {
      if (wo < wi) throw Error('Para este secador, el aire de salida debe contener al menos tanta humedad como el aire de entrada.');
      const inlet = moistAirState(ti, wi/1000, p), outlet = moistAirState(to, wo/1000, p);
      const water = air * (wo - wi) / 1000;
      return { ...answer([metric('Agua retirada', water * 3600, 'kg/h'), metric('Carga latente aproximada', water * latent, 'kW'),
        metric('Cambio de flujo de entalpía del aire', air * (outlet.h - inlet.h), 'kW')],
        ['Resta las humedades: ' + f(wo) + ' − ' + f(wi) + ' = ' + f(wo - wi) + ' g/kg de aire seco.',
         'Convierte a kg/kg, multiplica por el flujo de aire seco y expresa el agua retirada en kg/h.',
         'Multiplica ṁagua en kg/s por λ para estimar solo la carga latente.',
         'En la carta, une A (entrada) con B (salida). Calcula ṁas(hB − hA) para obtener el cambio de entalpía del aire.'],
        ['Aire · ω = ' + f(wi) + ' g/kg', 'Agua retirada · ' + f(water * 3600) + ' kg/h', 'Aire · ω = ' + f(wo) + ' g/kg']),
        airChart: { pressure:p, points:[{label:'A',t:ti,omega:wi/1000},{label:'B',t:to,omega:wo/1000}] } };
    }
  },
  {
    topic: 'Operaciones de separación y recuperación', name: 'Columna de separación', type: 'column',
    brief: 'Usa pureza y recuperación para cerrar los balances del producto y del residuo.',
    inputs: [positive('Alimentación', 'kg/h', 1000), percent('Soluto en alimentación', 10),
      percent('Recuperación de soluto', 90), field('Pureza del producto', '%', 80, 0.01, 100)],
    formula: 'ṁsoluto,P = RṁF xF     ṁP = ṁsoluto,P/xP     ṁresiduo = ṁF − ṁP',
    check: 'Mantén fija la recuperación y cambia la pureza. Observa qué corriente cambia.',
    solve([feed, xf, recovery, xp]) {
      const solute = feed * xf / 100, saved = solute * recovery / 100;
      const product = saved / (xp / 100), waste = feed - product, lost = solute - saved;
      if (waste < -1e-9 || lost > waste + 1e-9) throw Error('La combinación de pureza y recuperación no cierra el balance de ambas especies.');
      return answer([metric('Soluto recuperado', saved, 'kg/h'), metric('Producto', product, 'kg/h'), metric('Residuo', Math.max(0, waste), 'kg/h'), metric('Soluto en residuo', lost, 'kg/h')],
        ['Calcula cuánto soluto entra: ' + f(solute) + ' kg/h.',
         'Aplica la recuperación para hallar ' + f(saved) + ' kg/h de soluto recuperado.',
         'Divide por la pureza para obtener el producto y resta ambas cantidades de sus respectivos balances.'],
        ['Alimento · ' + f(feed) + ' kg/h', 'Producto · ' + f(product) + ' kg/h', 'Residuo · ' + f(waste) + ' kg/h']);
    }
  },
  {
    topic: 'Producción de frío y aire acondicionado', name: 'Ciclo de refrigeración por compresión', type: 'chiller',
    brief: 'Introduce estados de ejemplo o valores leídos en una carta p–h de R134a y calcula el desempeño.',
    inputs: [positive('Presión de evaporación', 'bar abs.', 2), positive('Presión de condensación', 'bar abs.', 10),
      field('h₁ · salida del evaporador', 'kJ/kg', 400), field('h₂ · salida del compresor', 'kJ/kg', 430),
      field('h₃ · salida del condensador', 'kJ/kg', 250), positive('Flujo de refrigerante', 'kg/s', 0.1)],
    formula: 'h₄ = h₃     Q̇ev = ṁ(h₁−h₄)     Ẇ = ṁ(h₂−h₁)     Q̇cond = ṁ(h₂−h₃)     COP = Q̇ev/Ẇ',
    check: 'Localiza los cuatro estados en tu carta de R134a. Ajusta las entalpías para reproducir el ejercicio de clase.',
    solve([low, high, h1, h2, h3, mass]) {
      if (high <= low || h2 <= h1 || h1 <= h3) throw Error('El ciclo requiere P alta > P baja y h₂ > h₁ > h₃.');
      const cool = mass * (h1 - h3), power = mass * (h2 - h1), rejected = mass * (h2 - h3);
      return answer([metric('Capacidad frigorífica', cool, 'kW'), metric('Potencia del compresor', power, 'kW'), metric('Calor rechazado', rejected, 'kW'), metric('COP frigorífico', cool / power, '—')],
        ['Ubica 1 a baja presión. El compresor lleva el fluido a 2 con mayor presión y entalpía.',
         'En el condensador, 2 → 3 cede calor. En la válvula, 3 → 4 reduce presión con h₄ = h₃ = ' + f(h3) + ' kJ/kg.',
         'En el evaporador, 4 → 1 absorbe ' + f(cool) + ' kW. Divide por ' + f(power) + ' kW de compresión.',
         'Comprueba Q̇cond = Q̇ev + Ẇ.'],
        ['Evaporador · ' + f(cool) + ' kW', 'Compresor · ' + f(power) + ' kW', 'Condensador · ' + f(rejected) + ' kW'],
        [[h1, low], [h2, high], [h3, high], [h3, low]]);
    }
  }
];

const balance = (result, topology, streams) => ({
  ...result, balance: { topology, streams }
});
const stream = (key, label, value, unit = 'kg/h') => ({ key, label, value, unit });

const bypassCase = {
  name: 'Derivación con tratamiento parcial', type: 'bypass',
  brief: 'Parte de la alimentación evita el tratamiento. La derivación se recombina con la corriente tratada.',
  inputs: [positive('Alimentación fresca', 'kg/h', 1000), percent('Derivación', 20),
    percent('Soluto en alimentación', 10), percent('Soluto retirado en el tratamiento', 75)],
  formula: 'D = βF     T = F−D     W = T xF η     P = D + T − W     xP = (F xF − W)/P',
  check: 'Pon la derivación en 0 % y luego en 100 %. Compara la concentración del producto en ambos extremos.',
  solve([feed, bypass, concentration, recovery]) {
    const d = feed * bypass / 100, t = feed - d, waste = t * concentration / 100 * recovery / 100;
    const product = feed - waste;
    if (product <= 0) throw Error('Se necesita un caudal de producto positivo para calcular su concentración.');
    const xp = (feed * concentration / 100 - waste) / product * 100;
    return balance(answer([metric('Producto mezclado',product,'kg/h'),metric('Soluto en producto',xp,'%'),
      metric('Soluto separado',waste,'kg/h')],
      ['En el divisor, D = ' + f(feed) + ' · ' + f(bypass / 100) + ' = ' + f(d) + ' kg/h. Al tratamiento entran ' + f(t) + ' kg/h.',
       'Encuentra el soluto en la rama tratada y multiplica por la fracción retirada: W = ' + f(waste) + ' kg/h.',
       'En el mezclador suma D y T − W. El balance global da F = P + W. Para xP divide el soluto restante entre P.'],
      ['Entrada · '+f(feed)+' kg/h','Rama tratada · '+f(t)+' kg/h','Producto · '+f(product)+' kg/h']),
      'bypass',[stream('F','Alimentación fresca',feed),stream('D','Derivación',d),stream('T','Entra al tratamiento',t),
        stream('W','Soluto retirado',waste),stream('M','Sale del tratamiento',t-waste),stream('P','Producto mezclado',product)]);
  }
};

function recycleCase(hasPurge) {
  const inputs = [positive('Alimentación fresca', 'kg/h', 200), field('Fracción de producto por pasada', '%', 60, 1, 100)];
  if (hasPurge) inputs.push(percent('Fracción purgada del rechazo', 10));
  return {
    name: hasPurge ? 'Recirculación con purga' : 'Recirculación de proceso', type: hasPurge ? 'purge' : 'recycle',
    brief: 'Un mezclador combina alimentación y retorno. La salida del proceso se divide en producto y rechazo.',
    inputs, formula: hasPurge
      ? 'T = F/[1−(1−p)(1−x)]     P = xT     G = (1−x)T     V = pG     R = G−V'
      : 'T = F/x     P = xT     R = (1−x)T     F = P',
    check: hasPurge
      ? 'Iguala la purga a 0 % y compara con el caso de recirculación. Verifica el balance F = P + V.'
      : 'Reduce la fracción de producto por pasada y observa cómo aumenta el retorno.',
    solve([feed, productFraction, purgeFraction = 0]) {
      const x = productFraction / 100, p = purgeFraction / 100;
      const total = feed / (x + p * (1 - x));
      const product = x * total, reject = (1 - x) * total, purge = p * reject, recycle = reject - purge;
      const metrics = [metric('Carga al proceso',total,'kg/h'),metric('Retorno',recycle,'kg/h'),metric('Producto',product,'kg/h')];
      if (hasPurge) metrics.push(metric('Purga',purge,'kg/h'));
      return balance(answer(metrics,
        ['Plantea el mezclador: T = F + R. El proceso entrega T al separador.',
         'Calcula P = xT y G = (1 − x)T. ' + (hasPurge ? 'Se purga V = pG y regresa R = (1 − p)G.' : 'El rechazo completo regresa al mezclador.'),
         'Sustituye R en el balance del mezclador para obtener T = ' + f(total) + ' kg/h.',
         'Verifica la frontera global: ' + f(feed) + ' = ' + f(product) + (hasPurge ? ' + ' + f(purge) : '') + ' kg/h.'],
        ['Fresco · '+f(feed)+' kg/h','Retorno · '+f(recycle)+' kg/h','Producto · '+f(product)+' kg/h']),
        hasPurge ? 'purge' : 'recycle', [stream('F','Alimentación fresca',feed),stream('T','Alimentación total al proceso',total),
          stream('P','Producto',product),stream('G','Rechazo del separador',reject),stream('R','Recirculación',recycle),
          ...(hasPurge ? [stream('V','Purga',purge)] : [])]);
    }
  };
}

const absorptionCase = {
  name: 'Absorción gas–líquido', type: 'absorber',
  brief: 'Una columna transfiere un soluto del gas a un solvente líquido fresco.',
  inputs: [positive('Gas de alimentación', 'kg/h', 1000), percent('Soluto en el gas de entrada', 8),
    positive('Solvente líquido fresco', 'kg/h', 200), percent('Soluto capturado', 75)],
  formula: 'Bcapt = G₂ y₂ η     G₃ = G₂−Bcapt     L₄ = L₁+Bcapt     x₄ = Bcapt/L₄',
  check: 'Sube el caudal de solvente con captura fija. Observa cómo se diluye el líquido rico en este balance simplificado.',
  solve([gas, soluteFraction, liquid, capture]) {
    const solute = gas * soluteFraction / 100, transferred = solute * capture / 100;
    const treated = gas - transferred, rich = liquid + transferred;
    if (treated <= 0) throw Error('El caudal del gas tratado debe ser positivo para calcular su composición.');
    return balance(answer([metric('Soluto transferido',transferred,'kg/h'),metric('Gas tratado',treated,'kg/h'),
      metric('Líquido rico',rich,'kg/h'),metric('Soluto en el líquido rico',transferred/rich*100,'%')],
      ['Identifica las cuatro corrientes: L₁ y G₂ entran, G₃ y L₄ salen. El solvente y el gas inerte permanecen en sus fases.',
       'El gas trae ' + f(solute) + ' kg/h de soluto. Multiplica por la captura para hallar ' + f(transferred) + ' kg/h transferidos.',
       'Resta el soluto capturado al gas y súmalo al líquido. Cierra el balance: L₁ + G₂ = G₃ + L₄.'],
      ['Gas y solvente','Captura · '+f(transferred)+' kg/h','Gas tratado y líquido rico']),
      'absorption',[stream('L₁','Solvente fresco',liquid),stream('G₂','Gas de alimentación',gas),
        stream('G₃','Gas tratado',treated),stream('L₄','Líquido rico',rich)]);
  }
};

function crystalCase(evaporation) {
  const inputs = [positive('Alimentación de solución', 'kg/h', 1000), field('Soluto en alimentación', '%', 25, 0.01, 99),
    field('Soluto en licor madre saturado', '%', 12, 0.01, 99)];
  if (evaporation) inputs.push(field('Solvente evaporado','kg/h',150));
  return {
    name: evaporation ? 'Cristalización por evaporación' : 'Cristalización por enfriamiento', type: evaporation ? 'crystal-evap' : 'crystal-cool',
    brief: 'Separa cristales secos de soluto puro y un licor madre a la concentración de saturación indicada.',
    inputs, formula: evaporation
      ? 'A = M + C + E     A xA = M xM + C     C = [A xA − (A−E)xM]/(1−xM)'
      : 'A = M + C     A xA = M xM + C     C = A(xA−xM)/(1−xM)',
    check: evaporation
      ? 'Pon el solvente evaporado en cero y compara con el cálculo de enfriamiento para la misma concentración final.'
      : 'Aumenta la solubilidad del licor madre y observa cómo cambia la masa de cristales.',
    solve([feed, solute, saturated, evaporated = 0]) {
      const x = solute / 100, y = saturated / 100;
      if (evaporated >= feed * (1 - x)) throw Error('La evaporación debe dejar solvente disponible para formar el licor madre.');
      const crystals = (feed * x - (feed - evaporated) * y) / (1 - y);
      if (crystals < -1e-9) throw Error('Con estos datos la solución no alcanza la saturación necesaria para formar cristales.');
      const solid = Math.max(0, crystals), mother = feed - evaporated - solid;
      const metrics = [metric('Cristales secos',solid,'kg/h'),metric('Licor madre',mother,'kg/h')];
      if (evaporation) metrics.push(metric('Vapor de solvente',evaporated,'kg/h'));
      return balance(answer(metrics,
        ['Expresa la masa de soluto de entrada como A xA = ' + f(feed * x) + ' kg/h.',
         'En la salida, el soluto se reparte como M xM + C. Los cristales son puros y el vapor, cuando existe, es solvente.',
         'Sustituye M = A − C' + (evaporation ? ' − E' : '') + ' en el balance de soluto y despeja C = ' + f(solid) + ' kg/h.',
         'Recupera M = ' + f(mother) + ' kg/h y verifica ambos balances.'],
        ['Solución · '+f(feed)+' kg/h','Licor madre · '+f(mother)+' kg/h','Cristales · '+f(solid)+' kg/h']),
        evaporation ? 'crystal-evap' : 'crystal-cool',
        [stream('A','Alimentación',feed),stream('M','Licor madre',mother),stream('C','Cristales secos',solid),
          ...(evaporation ? [stream('E','Solvente evaporado',evaporated)] : [])]);
    }
  };
}


const sensibleAir = {
  name:'Calentamiento sensible de aire', type:'heater', chart:'air',
  brief:'Un calentador lleva el aire a una temperatura mayor sin añadir ni retirar vapor de agua.',
  instructions:['Sigue el aire por el calentador y ubica ambos estados en la carta.', 'Lee hA y hB y multiplica el aumento por el caudal seco.'],
  inputs:[positive('Flujo de aire seco','kg/s',1.25),field('Temperatura de entrada','°C',20,0,60),
    percent('Humedad relativa de entrada',55),field('Temperatura de salida','°C',38,0,60),
    field('Presión absoluta','kPa',101.325,70,110)],
  formula:'ωB = ωA     h = 1,006T + ω(2501 + 1,86T)     Q̇ = ṁas(hB−hA)',
  check:'Sube la temperatura de salida. En la carta, la trayectoria es horizontal: h crece, ω permanece fija y la humedad relativa baja.',
  solve([mass,ti,rh,to,p]){
    if(to<ti)throw Error('Para este calentador, usa una temperatura de salida igual o mayor a la de entrada.');
    const w=humidity(ti,rh,p)/1000, a=moistAirState(ti,w,p), b=moistAirState(to,w,p);
    return {...answer([metric('Entalpía de entrada',a.h,'kJ/kg aire seco'),metric('Entalpía de salida',b.h,'kJ/kg aire seco'),
      metric('Potencia térmica',mass*(b.h-a.h),'kW'),metric('Humedad relativa de salida',b.relative,'%')],
      ['Lee ωA en la carta. Como no se añade agua, ωB = ωA = '+f(w*1000)+' g/kg.',
       'Sigue la línea horizontal hasta '+f(to)+' °C. Lee hA = '+f(a.h)+' y hB = '+f(b.h)+' kJ/kg.',
       'Multiplica la diferencia de entalpías por '+f(mass)+' kg/s de aire seco.'],
      ['Entrada · h = '+f(a.h)+' kJ/kg','Calentamiento sensible','Salida · h = '+f(b.h)+' kJ/kg']),
      airChart:{pressure:p,points:[{label:'A',t:ti,omega:w},{label:'B',t:to,omega:w}]}};
  }
};

const mixAir = {
  name:'Mezcla adiabática de dos corrientes',type:'mixer',chart:'air',
  brief:'Dos corrientes de aire húmedo se mezclan a la misma presión sin intercambio de calor con el entorno.',
  instructions:['Sigue ambas entradas hacia el mezclador y ubica A, B y M en la carta.', 'Aplica los balances de aire seco, vapor de agua y entalpía.'],
  inputs:[positive('Flujo seco A','kg/s',1),field('Bulbo seco A','°C',20,0,60),percent('Humedad relativa A',60),
    positive('Flujo seco B','kg/s',2),field('Bulbo seco B','°C',36,0,60),percent('Humedad relativa B',45),
    field('Presión absoluta','kPa',101.325,70,110)],
  formula:'ωM = (ṁAωA+ṁBωB)/(ṁA+ṁB)     hM = (ṁAhA+ṁBhB)/(ṁA+ṁB)     TM = (hM−2501ωM)/(1,006+1,86ωM)',
  check:'Aumenta el caudal B. El punto M se desplaza hacia B y su entalpía se acerca a hB.',
  solve([m1,t1,rh1,m2,t2,rh2,p]){
    const w1=humidity(t1,rh1,p)/1000,w2=humidity(t2,rh2,p)/1000;
    const a=moistAirState(t1,w1,p),b=moistAirState(t2,w2,p),total=m1+m2;
    const w=(m1*w1+m2*w2)/total,h=(m1*a.h+m2*b.h)/total,t=(h-2501*w)/(1.006+1.86*w);
    const c=moistAirState(t,w,p);
    return {...answer([metric('Caudal seco de mezcla',total,'kg/s'),metric('Temperatura de mezcla',t,'°C'),
      metric('Entalpía de mezcla',h,'kJ/kg aire seco'),metric('Humedad relativa de mezcla',c.relative,'%')],
      ['Obtén hA = '+f(a.h)+' y hB = '+f(b.h)+' kJ/kg y lee las dos razones de humedad.',
       'Pondera cada propiedad por el caudal de aire seco. hM = '+f(h)+' kJ/kg y ωM = '+f(w*1000)+' g/kg.',
       'Despeja el bulbo seco a partir de hM y ωM: TM = '+f(t)+' °C. El alcance supone que no hay condensación.'],
      ['A + B · '+f(total)+' kg/s','Balance adiabático','Mezcla · h = '+f(h)+' kJ/kg']),
      airChart:{pressure:p,points:[{label:'A',t:t1,omega:w1},{label:'B',t:t2,omega:w2},{label:'M',t,omega:w}],segments:[[0,2],[1,2]]}};
  }
};

const coolingAir = {
  name:'Enfriamiento y deshumidificación',type:'exchanger',chart:'air',
  brief:'Un serpentín enfría aire húmedo. Si cruza el punto de rocío, drena condensado.',
  instructions:['Identifica el enfriador y observa cómo el recorrido en la carta cruza el punto de rocío.', 'Calcula la disminución de entalpía del aire y la salida de condensado.'],
  inputs:[positive('Flujo de aire seco','kg/s',1.2),field('Bulbo seco de entrada','°C',30,0,60),percent('Humedad relativa de entrada',70),
    field('Bulbo seco de salida','°C',14,0,60),field('Presión absoluta','kPa',101.325,70,110)],
  formula:'ωB = min(ωA, ωsat(TB))     ṁcond = ṁas(ωA−ωB)     Q̇ ≈ ṁas(hA−hB) − ṁcond cp,agua TB',
  check:'Sube la temperatura de salida por encima del punto de rocío y comprueba que desaparezca el condensado.',
  solve([mass,ti,rh,to,p]){
    if(to>ti)throw Error('Para este serpentín, usa una temperatura de salida igual o menor a la de entrada.');
    const w=humidity(ti,rh,p)/1000, a=moistAirState(ti,w,p);
    const wb=Math.min(w,humidity(to,100,p)/1000), b=moistAirState(to,wb,p);
    const condensate=mass*(w-wb), load=mass*(a.h-b.h)-condensate*4.186*to;
    const points=[{label:'A',t:ti,omega:w}];
    if(condensate>0&&a.dew!==null)points.push({label:'R',t:a.dew,omega:w});
    points.push({label:'B',t:to,omega:wb});
    return {...answer([metric('Entalpía de entrada',a.h,'kJ/kg aire seco'),metric('Entalpía de salida',b.h,'kJ/kg aire seco'),
      metric('Condensado',condensate*3600,'kg/h'),metric('Carga térmica de enfriamiento',load,'kW')],
      ['Lee el punto de rocío. Si el serpentín enfría por debajo de él, aproxima la salida como aire saturado a la temperatura indicada.',
       'Calcula la diferencia de humedad: ωA − ωB = '+f((w-wb)*1000)+' g/kg. Multiplica por el caudal seco para hallar el condensado.',
       'Multiplica hA − hB por el caudal seco y resta la entalpía del condensado líquido a TB, referida a 0 °C.'],
      ['Aire de entrada · '+f(a.h)+' kJ/kg','Condensado · '+f(condensate*3600)+' kg/h','Aire de salida · '+f(b.h)+' kJ/kg']),
      airChart:{pressure:p,points,segments:points.slice(1).map((_,i)=>[i,i+1])}};
  }
};


const tap = (title,detail,tone='material') => ({title,detail,tone});
const show = (value,unit)=>f(value)+' '+unit;
const thermal = (title,detail)=>tap(title,detail,'energy');
const overview = (result,inlets,outlets,eq) => ({...result,overview:{inlets,outlets,eq}});

const waterEvaporation={
  name:'Calentamiento y vaporización de agua',type:'water-boiler',
  brief:'Se calienta un lote de agua hasta 100 °C a presión atmosférica y luego se vaporiza una parte.',
  instructions:['Sigue la entrada de calor desde la base del tanque y la descarga superior de vapor.','Separa el calor sensible de la vaporización y cierra el balance del lote.'],
  inputs:[positive('Masa inicial de agua','kg',100),field('Temperatura inicial','°C',20,0,100),
    percent('Fracción vaporizada',15),positive('Calor latente a la ebullición','kJ/kg',2257)],
  formula:'m_v = m_0 · x   m_l = m_0 − m_v   Q_s = m_0 c_p(100−T_i)   Q_v = m_v λ',
  check:'Pon la fracción vaporizada en 0 %. Queda el calor sensible y el balance de masa da la masa líquida inicial.',
  solve([feed,t,percentV,latent]){
    const vapor=feed*percentV/100,liquid=feed-vapor,qs=feed*4.18*(100-t),qv=vapor*latent;
    return overview(answer([metric('Agua líquida restante',liquid,'kg'),metric('Vapor formado',vapor,'kg'),metric('Calor sensible',qs,'kJ'),
      metric('Calor latente',qv,'kJ'),metric('Calor total',qs+qv,'kJ')],
      ['Multiplica la masa inicial por la fracción vaporizada: '+show(vapor,'kg')+'.',
       'Usa cp ≈ 4,18 kJ/(kg·K) y ΔT = '+f(100-t)+' K. Calor sensible: '+show(qs,'kJ')+'.',
       'Añade el calor latente del vapor, '+show(qv,'kJ')+', y comprueba m inicial = m líquida + m vapor.']),
      [tap('Agua inicial',show(feed,'kg')),thermal('Calor suministrado',show(qs+qv,'kJ'))],
      [tap('Vapor',show(vapor,'kg')),tap('Líquido en el tanque',show(liquid,'kg'))],'m_0 = m_l + m_v   Q = Q_s + Q_v');
  }
};

function binaryCase(name,type,defaultValues,first,second){
  const filtration=['filterpress','rotary-filter'].includes(type),distillation=type==='distillation';
  return {
    name,type,brief:filtration?'Separa una suspensión en torta húmeda y filtrado.':
      distillation?'Una columna separa una alimentación binaria en destilado y fondos.':
      type==='settler'?'Una suspensión se separa por sedimentación en lodo y líquido clarificado.':
      type==='centrifuge'?'Una suspensión se separa por acción centrífuga en concentrado y líquido clarificado.':'Reparte una alimentación entre dos corrientes con composiciones conocidas.',
    instructions:[filtration?'Identifica el medio filtrante y sigue por separado la torta y el líquido.':
      distillation?'Localiza la entrada central, el destilado superior y la corriente de fondos.':
      ['settler','centrifuge'].includes(type)?'Ubica la alimentación y sigue por separado las corrientes de concentrado y líquido clarificado.':'Sigue la alimentación hasta el divisor y ubica ambas salidas.',
      'Plantea el balance global y el balance de un componente. Sustituye las fracciones másicas y despeja los caudales.'],
    inputs:[positive('Alimentación','kg/h',defaultValues[0]),percent('Componente en la alimentación',defaultValues[1]),
      percent('Componente en '+first.toLowerCase(),defaultValues[2]),percent('Componente en '+second.toLowerCase(),defaultValues[3])],
    formula:'F = P + R   F x_F = P x_P + R x_R   P = F(x_F−x_R)/(x_P−x_R)',
    check:'Con la composición de entrada fija, cambia la pureza de la primera salida y observa cómo se redistribuye el caudal.',
    solve([feed,xf,xp,xr]){
      if(xp<=xr||xf<xr||xf>xp)throw Error('La salida enriquecida debe tener una composición mayor a la segunda salida. La alimentación debe quedar entre ambas.');
      const product=feed*(xf-xr)/(xp-xr),reject=feed-product;
      return overview(answer([metric(first,product,'kg/h'),metric(second,reject,'kg/h'),metric('Componente recuperado en '+first.toLowerCase(),product*xp/100,'kg/h')],
        ['Define F = '+show(feed,'kg/h')+'. El balance total es F = P + R.',
         'Sustituye las composiciones en el balance del componente: xF = '+f(xf/100)+', xP = '+f(xp/100)+' y xR = '+f(xr/100)+'.',
         'Despeja P = '+show(product,'kg/h')+' y usa R = F − P. Comprueba que salen '+show(product*xp/100+reject*xr/100,'kg/h')+' del componente.']),
        [tap('F · Alimentación',show(feed,'kg/h')+' · '+show(xf,'%'))],
        [tap('P · '+first,show(product,'kg/h')+' · '+show(xp,'%')),tap('R · '+second,show(reject,'kg/h')+' · '+show(xr,'%'))],
        'F = P + R   F x_F = P x_P + R x_R');
    }
  };
}
const batchDryer={
  name:'Secador de bandejas · humedad en base húmeda',type:'traydryer',
  brief:'Un lote de producto húmedo pierde agua. La masa de sólidos secos se conserva.',
  instructions:['Sigue el aire por las bandejas. El agua deja el sólido y se incorpora a la corriente de aire.','Calcula la masa seca, el producto final y el agua retirada usando humedad en base húmeda.'],
  inputs:[positive('Masa de producto húmedo','kg',450),field('Humedad inicial, base húmeda','%',60,0,99.99),
    field('Humedad final, base húmeda','%',12,0,99.99)],
  formula:'m_s = m_i(1−X_i)   m_f = m_s/(1−X_f)   m_ev = m_i − m_f',
  check:'Pon la humedad final en 0 %. El producto pesa lo mismo que los sólidos secos.',
  solve([initial,xi,xf]){
    if(xf>xi)throw Error('La humedad final debe ser igual o menor a la inicial en este secado.');
    const dry=initial*(1-xi/100),product=dry/(1-xf/100),water=initial-product;
    return overview(answer([metric('Sólidos secos',dry,'kg'),metric('Producto final',product,'kg'),metric('Agua evaporada',water,'kg'),
      metric('Agua residual',product-dry,'kg')],
      ['Multiplica la masa inicial por la fracción seca: '+f(initial)+' · (1−'+f(xi/100)+') = '+show(dry,'kg')+'.',
       'Divide por la fracción seca final, '+f(1-xf/100)+', para obtener '+show(product,'kg')+'.',
       'Resta la masa final de la inicial. La diferencia es agua evaporada.']),
      [tap('Sólido húmedo',show(initial,'kg')+' · '+show(xi,'%')),tap('Aire caliente','Aporta energía y transporta humedad')],
      [tap('Producto final',show(product,'kg')+' · '+show(xf,'%')),tap('Aire húmedo','Agua ganada: '+show(water,'kg'))],
      'm_s = m_i(1−X_i) = m_f(1−X_f)   m_i = m_f + m_ev');
  }
};

const methane={
  name:'Combustión de metano con aire · balance molar',type:'reactor-combustion',
  brief:'Calcula la combustión completa de la fracción convertida de metano en un reactor continuo. Se modela aire seco con 3,76 mol de N₂ por mol de O₂.',
  instructions:['Identifica las líneas de metano y aire hacia el reactor y la salida común de gases.','Calcula el limitante, el avance y el flujo molar de cada especie.'],
  inputs:[positive('CH₄ alimentado','mol/s',5),positive('O₂ alimentado con el aire','mol/s',15),percent('Conversión del limitante',100)],
  formula:'CH₄ + 2O₂ → CO₂ + 2H₂O   ξ = X · min(ṅCH₄, ṅO₂/2)   ṅ_i,s = ṅ_i,e + ν_i ξ',
  check:'Reduce el oxígeno por debajo del doble del metano. Comprueba cómo cambia el limitante y aparece metano sin reaccionar.',
  solve([fuel,oxygen,conversion]){
    const xi=Math.min(fuel,oxygen/2)*conversion/100,n2=3.76*oxygen,unused=fuel-xi,o2=oxygen-2*xi;
    const limiter=fuel===oxygen/2?'La mezcla es estequiométrica.':fuel<oxygen/2?'Limita CH₄.':'Limita O₂.';
    return overview(answer([metric('CH₄ remanente',unused,'mol/s'),metric('O₂ remanente',o2,'mol/s'),
      metric('CO₂ producido',xi,'mol/s'),metric('H₂O producida',2*xi,'mol/s'),metric('N₂ inerte',n2,'mol/s')],
      ['Divide cada alimentación por su coeficiente estequiométrico. '+limiter,
       'Multiplica el avance máximo por la conversión para obtener ξ = '+show(xi,'mol/s')+'.',
       'Aplica los coeficientes −1, −2, +1 y +2 para calcular las salidas. El nitrógeno permanece inerte.']),
      [tap('Metano',show(fuel,'mol/s')),tap('Aire seco','O₂: '+show(oxygen,'mol/s')+' · N₂: '+show(n2,'mol/s'))],
      [tap('Gases de salida','CO₂: '+show(xi,'mol/s')+' · H₂O: '+show(2*xi,'mol/s')),tap('Reactivos remanentes','CH₄: '+f(unused)+' · O₂: '+show(o2,'mol/s'))],
      'ṅ_i,s = ṅ_i,e + ν_i ξ   ṅN₂,s = ṅN₂,e');
  }
};

const wall={
  name:'Pared plana con aislamiento',type:'wall',
  brief:'El calor cruza dos capas de material por conducción y pasa al aire por convección en ambos lados.',
  instructions:['Inspecciona las capas y las dos caras expuestas al aire.','Suma las resistencias en serie y usa la diferencia de temperatura total.'],
  inputs:[positive('Área de transferencia','m²',10),positive('Espesor de pared','m',.16),
    positive('Conductividad de pared','W/(m·K)',.72),positive('Espesor de aislante','m',.05),
    positive('Conductividad de aislante','W/(m·K)',.035),field('Aire caliente','°C',80,-100),
    field('Aire frío','°C',24,-100),positive('Coeficiente de convección en ambas caras','W/(m²·K)',12)],
  formula:'R = 2/(hA) + L_p/(k_pA) + L_a/(k_aA)   Q̇ = (T_c−T_f)/R',
  check:'Duplica el espesor del aislante. Observa cuánto aumenta la resistencia y cuánto cae el flujo de calor.',
  solve([area,lp,kp,la,ka,hot,cold,h]){
    const rp=lp/(kp*area),ra=la/(ka*area),rt=2/(h*area)+rp+ra,heat=(hot-cold)/rt;
    return overview(answer([metric('Resistencia de pared',rp,'K/W'),metric('Resistencia de aislante',ra,'K/W'),
      metric('Resistencia total',rt,'K/W'),metric('Calor de lado caliente a lado frío',heat/1000,'kW')],
      ['Calcula R de cada capa = L/(kA).', 'Agrega las dos películas convectivas: 2/(hA). Total: '+show(rt,'K/W')+'.',
       'Divide el salto térmico entre la resistencia total. Un signo negativo identifica el sentido inverso.']),
      [thermal('Aire a un lado',show(hot,'°C'))],[thermal('Aire al otro lado',show(cold,'°C')),thermal('Flujo de calor',show(Math.abs(heat)/1000,'kW'))],
      'ṁa través de la pared = 0   Q̇ = (T_c−T_f)/R');
  }
};

export const scenarios = lessons.map((lesson, index) => {
  const alternatives = {
    2: [sensibleAir, mixAir, waterEvaporation],
    3: [bypassCase,binaryCase('Separador binario','splitter',[250,32,75,10],'Producto enriquecido','Residuo')],
    4: [methane],
    6: [recycleCase(false), recycleCase(true)],
    10: [wall],
    11: [coolingAir,batchDryer],
    12: [absorptionCase, crystalCase(false), crystalCase(true),lessons[6],
      binaryCase('Columna de destilación','distillation',[1000,35,90,10],'Destilado','Fondos'),
      binaryCase('Filtro prensa','filterpress',[300,10,35,.5],'Torta','Filtrado'),
      binaryCase('Filtro rotatorio al vacío','rotary-filter',[300,10,35,.5],'Torta','Filtrado'),
      binaryCase('Espesador por sedimentación','settler',[400,12,40,1],'Lodo','Clarificado'),
      binaryCase('Centrífuga de separación','centrifuge',[400,12,40,1],'Concentrado','Clarificado')]
  }[index];
  return alternatives ? { ...lesson, cases: [lesson, ...alternatives] } : lesson;
});


// Lesson notes indexed by the original week number.
export const weeklyTheory = [
  [
    "Operaciones y procesos industriales",
    "Una operación unitaria modifica propiedades físicas como el tamaño, la temperatura o la composición de una mezcla. Un proceso industrial encadena operaciones y puede incluir reacciones. La frontera indica qué equipos quedan dentro del análisis.",
    "dM/dt = Σṁe − Σṁs   ṁentrada = ṁproducto + ṁmermas",
    "M en kg. Los caudales se expresan en kg/s o kg/h sobre una misma base.",
    [
      "Dibuja los bloques en el orden del proceso.",
      "Identifica la alimentación, el producto y las mermas que cruzan la frontera.",
      "Si el inventario es constante, comprueba que entradas y salidas coincidan."
    ]
  ],
  [
    "Combustión y eficiencia",
    "El poder calorífico inferior (PCI) toma el agua producida por la combustión como vapor. La eficiencia indica qué parte de esa energía llega al uso previsto. Para el balance de masa, el aire también cuenta como corriente de entrada.",
    "P_comb = ṁcomb · PCI   η = P_útil/P_comb   ṁcomb + ṁaire = ṁgases",
    "ṁ en kg/s y PCI en kJ/kg dan kW. Con kg/h y MJ/kg, divide el producto entre 3,6. El balance de gases supone régimen estacionario y ausencia de residuos sólidos.",
    [
      "Elige una base de PCI y convierte las unidades.",
      "Calcula la potencia de entrada a partir del consumo.",
      "Aplica la eficiencia y obtiene las pérdidas por diferencia."
    ]
  ],
  [
    "Vapor y aire húmedo",
    "La humedad relativa compara la presión del vapor con la de saturación a la misma temperatura. La razón de humedad se expresa por masa de aire seco, mientras que la humedad absoluta aquí se expresa por volumen de mezcla. En un calentamiento sensible, ω permanece constante si no entra ni sale agua.",
    "φ = p_v/p_sat   ω = 0,622p_v/(P−p_v)   h = 1,006T + ω(2501 + 1,86T)   ρ_v = ω/v",
    "Presiones absolutas en kPa, T en °C, ω en kg/kg de aire seco, h en kJ/kg de aire seco y v en m³/kg de aire seco.",
    [
      "Fija la presión y ubica el punto mediante el bulbo seco y la humedad relativa.",
      "Lee ω y h. Si comparas dos corrientes, conserva por separado el aire seco y el agua.",
      "En un lote de agua que hierve, suma el calor sensible y el calor latente."
    ]
  ],
  [
    "Balance de masa sin reacción",
    "En estado estacionario no cambia el inventario. En un mezclador, separador o derivación se conserva tanto la masa total como la de cada componente. Una corriente interna cambia de sentido o se divide sin cruzar necesariamente la frontera global.",
    "Σṁe = Σṁs   Σṁe x_e = Σṁs x_s",
    "ṁ en kg/h o kg/s y x como fracción másica. Convierte, por ejemplo, 10 % en 0,10.",
    [
      "Elige el componente que permite cerrar el problema.",
      "Aplica el balance total y el de componente para calcular los caudales o composiciones desconocidos.",
      "En una derivación, haz un balance en el divisor y otro en el mezclador final."
    ]
  ],
  [
    "Balances con reacción",
    "El avance de reacción relaciona el consumo y la formación de especies mediante los coeficientes estequiométricos. El reactivo limitante fija el avance máximo. Una reacción conserva la masa global, aunque pueda cambiar el número total de moles.",
    "ṅ_i,s = ṅ_i,e + ν_i ξ̇   X_A = (ṅ_A,e − ṅ_A,s)/ṅ_A,e",
    "ṅ y ξ̇ en mol/s. ν es negativo para reactivos y positivo para productos.",
    [
      "Balancea primero la ecuación química.",
      "Divide la alimentación de cada reactivo entre su coeficiente para hallar el limitante.",
      "Aplica la conversión al avance máximo. Conserva los inertes y calcula los flujos de salida."
    ]
  ],
  [
    "Primera ley y balance de energía",
    "El calor y el trabajo cruzan la frontera del sistema. En un calentador continuo, la energía transportada por el fluido se calcula con entalpía. Si los cambios de velocidad y altura son pequeños, el aumento de entalpía domina el balance.",
    "dE/dt = Q̇ − Ẇ + Σṁe θe − Σṁs θs   θ = h + v²/2 + gz   Q̇ = ṁ c_p (T_s−T_e)",
    "Usa una base energética común: v²/2 y gz suelen obtenerse en J/kg. Con ṁ en kg/s y cp en kJ/(kg·K), el calor sensible resulta en kW.",
    [
      "Dibuja las corrientes de materia, calor y trabajo.",
      "Indica el signo del trabajo y los términos despreciados.",
      "Calcula el cambio de entalpía. Si hay pérdidas, distingue el calor al fluido de la potencia suministrada."
    ]
  ],
  [
    "Balances combinados",
    "En un evaporador se conserva el soluto no volátil, mientras que parte del solvente sale como vapor. El balance de masa determina cuánto se evapora y el de energía estima el calor necesario. En circuitos con recirculación, el retorno cambia el caudal de los equipos y la purga cruza la frontera global.",
    "F = L + V   F x_F = L x_L   Q̇_lat = ṁ_V λ   F_fresca = P + V_purga",
    "F, L y V como caudales de masa. Para la carga latente, λ en kJ/kg y ṁV en kg/s producen kW.",
    [
      "Resuelve primero la masa total y los sólidos o el componente elegido.",
      "Usa la masa evaporada en el balance térmico. La carga latente por sí sola excluye el calentamiento sensible.",
      "En un lazo, elige una frontera que deje el retorno dentro y comprueba el balance global."
    ]
  ],
  null,
  [
    "Continuidad y pérdidas de carga",
    "La continuidad relaciona densidad, velocidad y área. Reynolds compara la inercia con la viscosidad. En tuberías, el factor de Darcy depende del régimen y, en flujo turbulento, de la rugosidad relativa. Moody muestra esa relación.",
    "ṁ = ρAv   Re = ρvD/μ   Δp = f(L/D)ρv²/2",
    "ρ en kg/m³, v en m/s, μ en Pa·s y longitudes en m. Δp resulta en Pa. El factor f es de Darcy.",
    [
      "Convierte la viscosidad y la rugosidad a unidades coherentes.",
      "Calcula Re y ε/D. Lee o estima f según el régimen.",
      "Calcula la pérdida en el tramo y distingue las pérdidas por accesorios en un balance de Bernoulli."
    ]
  ],
  [
    "Bombas, ventiladores y compresores",
    "Una bomba añade energía a un líquido. Un ventilador mueve aire con un aumento de presión moderado, y un compresor requiere tener en cuenta la variación del estado del gas. La eficiencia y el factor de servicio cumplen funciones distintas en el dimensionamiento.",
    "P_h = ρgQH   P_eje = P_h/η   P_vent = QΔp_t/η   r = P_2/P_1",
    "Q volumétrico en m³/s, H en m, Δpt en Pa y potencia en W. La relación del compresor usa presiones absolutas.",
    [
      "Identifica qué equipo corresponde al fluido y al aumento de presión.",
      "Calcula la potencia transferida al fluido o el salto de entalpía del gas.",
      "Distingue el eje, el motor y el margen de servicio. Para varias etapas, compara con y sin enfriamiento intermedio."
    ]
  ],
  [
    "Conducción, convección y radiación",
    "La conducción ocurre a través de un material, la convección intercambia calor entre una superficie y un fluido, y la radiación depende de la temperatura absoluta. En un intercambiador, las corrientes intercambian energía sin mezclarse en el modelo.",
    "Q̇_cond = kAΔT/L   Q̇_conv = hAΔT   Q̇_rad = εσA(T_s⁴−T_ent⁴)   Q̇ = UAΔT_ml",
    "k en W/(m·K), h y U en W/(m²·K). En radiación usa temperaturas en K. La potencia queda en W.",
    [
      "Identifica el mecanismo y los límites térmicos.",
      "En una pared multicapa, suma las resistencias en serie.",
      "En un intercambiador, vincula correctamente los extremos de ambas corrientes y calcula la diferencia media logarítmica."
    ]
  ],
  [
    "Secado y acondicionamiento de aire",
    "En un secador se conserva la masa seca del producto y el agua pasa al aire. La humedad en base húmeda divide la masa de agua entre la masa total del sólido húmedo. Al enfriar aire por debajo de su rocío, se forma condensado.",
    "m_s = m_i(1−X_i)   m_f = m_s/(1−X_f)   ṁ_agua = ṁ_as(ω_s−ω_e)   ΔḢ_aire = ṁ_as(h_s−h_e)",
    "X en fracción másica base húmeda. ṁas en kg/s de aire seco, ω en kg de vapor/kg de aire seco y h en kJ/kg de aire seco.",
    [
      "Define qué se mantiene constante: sólidos secos o flujo de aire seco.",
      "Balancea el agua y usa la carta para ubicar entrada y salida del aire.",
      "Distingue el cambio de entalpía del aire de la carga total del secador, que puede incluir el sólido y las pérdidas."
    ]
  ],
  [
    "Separación y recuperación",
    "El separador distribuye componentes entre corrientes. En destilación se aprovecha la volatilidad, en absorción el soluto pasa del gas al líquido y en filtración se retienen sólidos. En cristalización, la solubilidad de la solución de salida condiciona la formación de cristales.",
    "F = P + R   F x_F = P x_P + R x_R   A = M + C + E   A x_A = M x_M + C",
    "Usa caudales en kg/h y composiciones en fracción másica. En el modelo de cristalización, C es soluto puro y E es vapor de solvente.",
    [
      "Identifica el mecanismo y las corrientes pertinentes.",
      "Elige un componente conservado y cierra los balances con las composiciones de las salidas.",
      "Distingue la pureza del producto de la recuperación del componente de interés."
    ]
  ],
  [
    "Refrigeración por compresión",
    "El mismo flujo de refrigerante recorre evaporador, compresor, condensador y válvula. En el diagrama presión–entalpía, la válvula se aproxima como isoentálpica. El COP relaciona el calor absorbido con la potencia de compresión.",
    "h_4 = h_3   Q̇_e = ṁ(h_1−h_4)   Ẇ_c = ṁ(h_2−h_1)   Q̇_c = Q̇_e + Ẇ_c   COP = Q̇_e/Ẇ_c",
    "h en kJ/kg, ṁ en kg/s, potencias en kW y presiones en bar absolutos. Usa una referencia de entalpía común para los cuatro estados.",
    [
      "Lee los estados 1 a 4 en el Mollier p–h del refrigerante.",
      "Calcula la capacidad frigorífica, el trabajo de compresión y el calor rechazado.",
      "Comprueba el balance del ciclo y calcula el COP. Revisa la región de fase de cada estado."
    ]
  ]
];

export const theoryExamples = [
  [
    "Sigue 500 kg/h de materia prima a través de una línea con 40 kg/h de mermas.",
    "ṁ_producto = 500−40 = 460 kg/h",
    "¿Qué caudal cuenta como entrada en el balance global?",
    "Cuenta los 500 kg/h de materia prima. Las corrientes entre operaciones quedan dentro de la frontera.",
    "ref-costa"
  ],
  [
    "Un quemador consume 36 kg/h con PCI de 40 MJ/kg. La eficiencia es 80 %.",
    "P_comb = (36·40)/3,6 = 400 kW   P_útil = 0,80·400 = 320 kW",
    "¿Cómo cierras el balance térmico simplificado?",
    "Resta la potencia útil a la de entrada. Las pérdidas suman 80 kW sobre la base del PCI.",
    "ref-costa"
  ],
  [
    "El aire a 25 °C tiene ω = 0,010 kg/kg de aire seco. Calcula su entalpía.",
    "h = 1,006·25 + 0,010(2501+1,86·25) ≈ 50,6 kJ/kg",
    "¿Puedes sustituir 10 directamente si la carta muestra 10 g/kg?",
    "Convierte primero a 0,010 kg/kg. La ecuación multiplica ω por la entalpía de un kilogramo de vapor.",
    "ref-costa"
  ],
  [
    "Mezcla 100 kg/h al 20 % de soluto con 50 kg/h de agua pura.",
    "x_s = (100·0,20+50·0)/(100+50) ≈ 0,1333",
    "¿Qué operación permite calcular la composición sin promediar directamente los porcentajes?",
    "Suma el soluto de ambas entradas y divídelo por el caudal total. La mezcla contiene 13,33 % de soluto.",
    "ref-mccabe-1"
  ],
  [
    "Para A + 2B → C entran 5 mol/s de A y 8 mol/s de B. Reacciona el 75 % del limitante.",
    "ξ̇ = 0,75·min(5;8/2) = 3 mol/s",
    "¿Qué sale si C estaba ausente en la alimentación?",
    "Salen 2 mol/s de A, 2 mol/s de B y 3 mol/s de C. B limita porque permite un avance máximo de 4 mol/s.",
    "ref-levenspiel"
  ],
  [
    "Calienta 2 kg/s de agua de 20 a 35 °C con cp ≈ 4,18 kJ/(kg·K).",
    "Q̇ = 2·4,18·(35−20) = 125,4 kW",
    "¿En qué condiciones se aplica directamente este cálculo?",
    "Con agua líquida, calor específico aproximadamente constante y cambios despreciables de energía cinética y potencial.",
    "ref-costa"
  ],
  [
    "Concentra 600 kg/h de solución del 10 % al 30 % en sólidos, sin arrastrar sólidos al vapor.",
    "L = (600·0,10)/0,30 = 200 kg/h   V = 600−200 = 400 kg/h",
    "¿Por qué se resuelve primero la masa de vapor?",
    "Porque el calor latente depende de esa masa. Si λ = 2257 kJ/kg, la carga latente es aproximadamente 251 kW.",
    "ref-mccabe-1"
  ],
  null,
  [
    "Agua con ρ = 1000 kg/m³ y μ = 0,001 Pa·s circula a 2 m/s en una tubería de 0,05 m.",
    "Re = (1000·2·0,05)/0,001 = 100000",
    "¿Debes usar 64/Re para el factor de fricción?",
    "Con ese Reynolds estás en régimen turbulento. Usa la rugosidad relativa y la carta de Moody o una correlación equivalente.",
    "ref-mccabe-1"
  ],
  [
    "Una bomba mueve agua a 0,010 m³/s y añade 20 m de altura. Su eficiencia es 70 %.",
    "P_h = 1000·9,81·0,010·20 ≈ 1,96 kW   P_eje = 1,96/0,70 ≈ 2,80 kW",
    "¿Cuál de las dos potencias usas como base para dimensionar el motor?",
    "Usa la potencia en el eje y aplica el margen de servicio, considerando las condiciones de operación.",
    "ref-mccabe-1"
  ],
  [
    "Un intercambiador tiene U = 300 W/(m²·K), A = 5 m² y una diferencia media logarítmica de 20 K.",
    "Q̇ = 300·5·20 = 30000 W = 30 kW",
    "¿Qué diferencia de temperatura debes usar?",
    "Usa la media logarítmica construida con las diferencias de ambos extremos según cómo circulen los fluidos.",
    "ref-mccabe-1"
  ],
  [
    "Seca un lote de 100 kg de 40 % a 10 % de humedad en base húmeda.",
    "m_s = 100(1−0,40) = 60 kg   m_f = 60/(1−0,10) ≈ 66,67 kg",
    "¿Cuánta agua se retira?",
    "Se retiran 33,33 kg. Los 60 kg de sólidos secos conservados dan la base para calcular la masa final.",
    "ref-correa-lab"
  ],
  [
    "Una alimentación de 100 kg/h contiene 20 % de soluto. El producto va al 50 % y el residuo al 5 %.",
    "P = 100(0,20−0,05)/(0,50−0,05) ≈ 33,33 kg/h",
    "¿Qué diferencia hay entre pureza y recuperación en este caso?",
    "La pureza es 50 %. La recuperación es aproximadamente 83,33 %, porque el producto lleva 16,67 kg/h de los 20 kg/h de soluto alimentado.",
    "ref-correa"
  ],
  [
    "El refrigerante fluye a 0,10 kg/s con h₁ = 400, h₂ = 430 y h₃ = h₄ = 250 kJ/kg.",
    "Q̇_e = 0,10(400−250) = 15 kW   Ẇ_c = 0,10(430−400) = 3 kW   COP = 15/3 = 5",
    "¿Cuánto calor rechaza el condensador?",
    "Rechaza 18 kW: suma los 15 kW absorbidos en el evaporador y los 3 kW aportados por el compresor.",
    "ref-costa"
  ]
];
