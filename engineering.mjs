// Modelos educativos, SI. No dependen del DOM.
export function friction(Re,eD){
 if(!(Re>0&&eD>=0&&eD<=.05)) throw Error("Re > 0 y 0 ≤ ε/D ≤ 0,05.");
 if(Re<2300)return 64/Re;
 if(Re<4000)return null;
 let f=.03;for(let i=0;i<40;i++)f=1/(-2*Math.log10(eD/3.7+2.51/(Re*Math.sqrt(f))))**2;
 return f;
}
export function hydraulic({Q,D,L,rho,mu,eps,K}){
 if(!(Q>0&&D>0&&L>=0&&rho>0&&mu>0&&eps>=0&&K>=0))throw Error("Comprueba las magnitudes positivas.");
 const q=Q/1000,d=D/1000,A=Math.PI*d*d/4,v=q/A,Re=rho*v*d/mu,eD=eps/D,f=friction(Re,eD),hm=K*v*v/19.62,hf=f===null?null:f*L/d*v*v/19.62;
 return {q,d,A,v,Re,eD,f,hm,hf,hL:hf===null?null:hf+hm};
}
export function psat(T){return .61121*Math.exp((18.678-T/234.5)*T/(257.14+T));}
export function humidity(T,RH,P){const pv=RH/100*psat(T);if(!(P>pv&&RH>=0&&RH<=100))throw Error("Estado de aire inválido.");return .621945*pv/(P-pv);}
export function enthalpy(T,Y){return 1.006*T+Y*(2501+1.86*T)}
export function air({T1,RH1,T2,RH2,P,m}){
 if(!(T1>=0&&T1<=55&&T2>=0&&T2<=55&&P>=70&&P<=110&&m>0))throw Error("Modelo: 0–55 °C, 70–110 kPa, caudal positivo.");
 const y1=humidity(T1,RH1,P),y2=humidity(T2,RH2,P),h1=enthalpy(T1,y1),h2=enthalpy(T2,y2),pv1=P*y1/(.621945+y1),pv2=P*y2/(.621945+y2);
 const dew=pv=>{if(pv<=0)return null;let lo=-60,hi=60;for(let i=0;i<60;i++){let mid=(lo+hi)/2;if(psat(mid)<pv)lo=mid;else hi=mid;}return (lo+hi)/2};
 return {y1,y2,h1,h2,pv1,pv2,dew1:dew(pv1),dew2:dew(pv2),water:m*(y2-y1),deltaH:m*(h2-h1)/3600};
}
export function cold({m,h1,h2,h3,Pl,Ph}){
 if(!(m>0&&Pl>0&&Ph>Pl&&h2>h1&&h1>h3))throw Error("Comprueba presiones y entalpías: P alta > P baja; h₂ > h₁ > h₃.");
 const W=m*(h2-h1),Qe=m*(h1-h3),Qc=m*(h2-h3);
 return {h4:h3,W,Qe,Qc,COP:Qe/W,residual:Qc-Qe-W};
}
