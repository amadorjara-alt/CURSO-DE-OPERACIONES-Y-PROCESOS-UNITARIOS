export const friction=(re,e)=>re<2300?64/re:re<4000?NaN:1/(-1.8*Math.log10((e/3.7)**1.11+6.9/re))**2;
export const calculateResult=[(a,b)=>a/b,(a,b)=>a*b/3.6,(a,b)=>humidity(a,b),(a,b)=>a+b,(a,b)=>a*b/100,(a,b)=>a*4.18*b,(a,b)=>a*b/3600,(a,b)=>a*b/100,(a,b)=>friction(a,b),(a,b)=>1000*9.81*(a/3600)*b/(1000*.72),(a,b)=>a*b/1000,(a,b)=>a*b*3.6,(a,b)=>a*b/100,(a,b)=>a/b];
export const inputLimits=[Infinity,Infinity,100,Infinity,100,Infinity,Infinity,100,.05,Infinity,Infinity,Infinity,100,Infinity];
 

export const seaLevelPressure = 101.325;
export const saturationPressure = t => .61078 * Math.exp(17.2694 * t / (t + 237.3));
export const humidityRatio = (pv, pressure) => .621945 * pv / (pressure - pv);
export const vaporPressure = (omega, pressure) => omega * pressure / (.621945 + omega);
export const moistAirEnthalpy = (t, omega) => 1.006 * t + omega * (2501 + 1.86 * t);
export const moistAirVolume = (t, omega, pressure) => .287042 * (t + 273.15) * (1 + 1.607858 * omega) / pressure;
export const humidity = (t, rh, pressure = seaLevelPressure) =>
  humidityRatio(saturationPressure(t) * rh / 100, pressure) * 1000;

export function wetBulbHumidity(t, wet, pressure) {
  const sat = humidityRatio(saturationPressure(wet), pressure);
  return (moistAirEnthalpy(wet, sat) - 4.186 * wet * sat - 1.006 * t) /
    (2501 + 1.86 * t - 4.186 * wet);
}

export function moistAirState(t, omega, pressure = seaLevelPressure) {
  const pv = vaporPressure(omega, pressure);
  const ps = saturationPressure(t);
  const relative = pv / ps * 100;
  const h = moistAirEnthalpy(t, omega);
  if (!Number.isFinite(h) || !Number.isFinite(relative) || omega < 0 || relative > 100.00001) {
    throw Error('El estado supera la saturación o las propiedades están fuera del rango.');
  }
  const logarithm = pv > 0 ? Math.log(pv / .61078) : null;
  const dew = logarithm === null ? null : Math.min(t, 237.3 * logarithm / (17.2694 - logarithm));
  let lower = Math.max(-55, dew ?? -55), upper = t;
  for (let i = 0; i < 28; i++) {
    const mid = (lower + upper) / 2;
    if (wetBulbHumidity(t, mid, pressure) > omega) upper = mid;
    else lower = mid;
  }
  const v = moistAirVolume(t, omega, pressure);
  const omegaSat = humidityRatio(ps, pressure);
  return { t, omega, pressure, relative:Math.min(100,relative), pv, ps, dryPressure:pressure-pv,
    dew, wet:(lower+upper)/2, h, v, omegaSat, saturation:omega/omegaSat,
    absoluteHumidity:omega/v, specificHumidity:omega/(1+omega), moistDensity:(1+omega)/v, vaporDeficit:Math.max(0,ps-pv) };
}


// Saturation samples [P bar abs., T °C, hf and hg kJ/kg], R134a on the IIR reference.
// Sources: Thermoprops (CoolProp) and FluidProps saturation tables.
export const r134aSaturation = [
  [.5,-40.454,147.57,373.72],[1,-26.361,165.44,382.60],[2,-10.076,186.60,392.62],
  [2.928,0,200,398.60],[3,.672,200.90,399.00],[5,15.735,221.50,407.47],
  [5.7171,20,227.47,409.75],[10,39.388,255.50,419.16],[16.818,60,287.51,426.63],
  [21.168,70,304.28,428.65],[26.332,80,322.39,428.81],[32.442,90,342.93,425.42],
  [35.912,95,355.25,420.67],[38.152,98,364.47,415.14],[39.724,100,373.30,407.68]
];

export function classifyR134a(pressure, enthalpy) {
  if(!Number.isFinite(pressure)||!Number.isFinite(enthalpy))return {region:'Ingresa p y h válidas.'};
  const rows=r134aSaturation;
  const i=rows.findIndex(row=>row[0]>=pressure);
  if(i<0||pressure<rows[0][0])return {region:'Fuera del rango tabulado'};
  const lo=rows[Math.max(0,i-1)], hi=rows[i];
  const fraction=lo[0]===hi[0]?0:Math.log(pressure/lo[0])/Math.log(hi[0]/lo[0]);
  const [t,hf,hg]=[1,2,3].map(j=>lo[j]+fraction*(hi[j]-lo[j]));
  const limits={t,hf,hg};
  if(enthalpy<hf-.05)return {...limits,region:'Líquido subenfriado'};
  if(enthalpy>hg+.05)return {...limits,region:'Vapor sobrecalentado'};
  if(Math.abs(enthalpy-hf)<=.05)return {...limits,region:'Líquido saturado',quality:0};
  if(Math.abs(enthalpy-hg)<=.05)return {...limits,region:'Vapor saturado',quality:1};
  return {...limits,region:'Mezcla líquido–vapor',quality:(enthalpy-hf)/(hg-hf)};
}
