export const humidity=(t,r)=>{const p=r/100*.61078*Math.exp(17.2694*t/(t+237.3));return 622*p/(101.325-p)};
export const friction=(re,e)=>re<2300?64/re:re<4000?NaN:1/(-1.8*Math.log10((e/3.7)**1.11+6.9/re))**2;
export const calculateResult=[(a,b)=>a/b,(a,b)=>a*b/3.6,(a,b)=>humidity(a,b),(a,b)=>a+b,(a,b)=>a*b/100,(a,b)=>a*4.18*b,(a,b)=>a*b/3600,(a,b)=>a*b/100,(a,b)=>friction(a,b),(a,b)=>1000*9.81*(a/3600)*b/(1000*.72),(a,b)=>a*b/1000,(a,b)=>a*b*3.6,(a,b)=>a*b/100,(a,b)=>a/b];
export const inputLimits=[Infinity,Infinity,100,Infinity,100,Infinity,Infinity,100,.05,Infinity,Infinity,Infinity,100,Infinity];
