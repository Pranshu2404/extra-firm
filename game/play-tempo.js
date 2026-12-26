// Time scale: freezes, slow motion and the way back. Requests are envelopes in real seconds; the slowest one wins.
const {min,max}=Math;
export class Tempo{
  constructor(){this.clear()}
  clear(){this.l=[];this.cap=1;this.k=1}
  /** stay at `low` for `hold` seconds, then ease back to full speed over `ramp` seconds */
  hit(hold,low,ramp=0){this.l.push({hold,low,ramp,t:0})}
  /** no faster than k for this frame */
  floor(k){this.cap=min(this.cap,k)}
  get frozen(){return this.k<.06}
  step(rdt){let k=this.cap;this.cap=1;for(const e of this.l){e.t+=rdt;const u=e.ramp>0?min(1,max(0,(e.t-e.hold)/e.ramp)):e.t>=e.hold?1:0;k=min(k,e.low+(1-e.low)*u*u*(3-2*u))}
    this.l=this.l.filter(e=>e.t<e.hold+e.ramp);return this.k=k}
}
