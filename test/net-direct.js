// The short way: a direct line between the two computers (WebRTC). The room server helps them to find each other and stays the way back: where the direct
// line cannot be made, or breaks, everything goes through the server as before. Whatever is said here arrives, and in the same order.
const HELP=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]; // these tell a computer its own address as seen from outside, nothing more
export class Direct{
  /** on: say(message) through the room server; heard(message); up(), down() a line that was open is gone */
  constructor(on){this.on=on;this.pc=this.dc=null;this.n=0;this.early=[]}
  get open(){return this.dc?.readyState=='open'}
  /** it is being made at this moment */
  get trying(){return!!this.pc&&!this.open&&performance.now()-this.since<4000}
  stop(){const p=this.pc,d=this.dc;this.pc=this.dc=null;this.early=[];clearTimeout(this.t);if(d){d.onopen=d.onclose=d.onmessage=null;try{d.close()}catch{}}if(p){p.onicecandidate=p.ondatachannel=p.onconnectionstatechange=null;try{p.close()}catch{}}}
  make(n){this.stop();if(typeof RTCPeerConnection=='undefined')return null;let p;try{p=new RTCPeerConnection({iceServers:HELP})}catch{return null}this.pc=p;this.n=n;this.since=performance.now();
    p.onicecandidate=e=>{if(p===this.pc&&e.candidate)this.on.say({k:'ice',n,c:e.candidate})};p.onconnectionstatechange=()=>{if(p===this.pc&&p.connectionState=='failed')this.gone()};
    // it works within a few seconds or not at all
    this.t=setTimeout(()=>{if(p===this.pc&&!this.open)this.stop()},15000);return p}
  use(d){this.dc=d;d.onopen=()=>{clearTimeout(this.t);if(d===this.dc)this.on.up()};d.onclose=()=>{if(d===this.dc)this.gone()};d.onmessage=e=>{if(d!==this.dc)return;let o;try{o=JSON.parse(e.data)}catch{return}this.on.heard(o)}}
  gone(){const was=!!this.dc;this.stop();if(was)this.on.down()}
  /** one of the two calls the other */
  async call(){const p=this.make(1+Math.random()*1e9|0);if(!p)return;this.use(p.createDataChannel('kitchen'));try{await p.setLocalDescription(await p.createOffer());if(p===this.pc)this.on.say({k:'sdp',n:this.n,d:p.localDescription})}catch(e){console.warn(e);if(p===this.pc)this.stop()}}
  /** what the other computer says about how it can be reached */
  async take(m){try{
      if(m.k=='sdp'&&m.d?.type=='offer'){const p=this.make(m.n);if(!p)return;p.ondatachannel=e=>{if(p===this.pc)this.use(e.channel)};await p.setRemoteDescription(m.d);await this.late(p);await p.setLocalDescription(await p.createAnswer());if(p===this.pc)this.on.say({k:'sdp',n:m.n,d:p.localDescription});return}
      const p=this.pc;if(!p||m.n!=this.n)return;if(m.k=='sdp'){await p.setRemoteDescription(m.d);await this.late(p)}else if(p.remoteDescription)await p.addIceCandidate(m.c);else this.early.push(m.c)}catch(e){console.warn(e)}}
  async late(p){for(const c of this.early.splice(0))if(p===this.pc)await p.addIceCandidate(c)}
  say(o){try{this.dc.send(JSON.stringify(o));return true}catch{return false}}
}
