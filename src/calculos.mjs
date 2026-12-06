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
  return { t, omega, relative: Math.min(100,relative), pv, dew, wet: (lower+upper)/2, h, v: moistAirVolume(t,omega,pressure) };
}
