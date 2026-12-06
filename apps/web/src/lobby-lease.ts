// Conservative client-side fence. Cloudflare owner token remains authoritative.
export class LobbyLease {
 private until=0;
 private epoch=-1;
 constructor(private readonly now=Date.now){}
 confirm(epoch:number,ageMs:number,requestStarted:number):boolean {
  if(!Number.isSafeInteger(epoch)||epoch<0||epoch<this.epoch||!Number.isFinite(ageMs)||ageMs<0||!Number.isFinite(requestStarted))return false;
  this.epoch=epoch;
  // Charge the entire round trip against the lease; never extend on a delayed response.
  this.until=Math.min(this.now(),requestStarted)+Math.max(0,12000-ageMs);
  return this.valid();
 }
 valid(){return this.now()<this.until;}
 clear(){this.until=0;this.epoch=-1;}
}
