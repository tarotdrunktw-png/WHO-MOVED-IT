/** Presentation-only backpressure governor. Never queues frames or touches commands. */
export class MotionPacer {
 private rate:20|30|60=60;
 private healthySince:number|undefined;
 private lastSent=-Infinity;
 private lastKey='';
 get hz(){return this.rate;}
 allow(now:number,queuedBytes:number,key:string):'send'|'pressure'|'paced'{
  // Drop obsolete unreliable data rather than build an additional queue.
  if(queuedBytes>1024){this.rate=20;this.healthySince=undefined;return 'pressure';}
  if(queuedBytes>=512){if(this.rate===60)this.rate=30;this.healthySince=undefined;}
  else if(queuedBytes<128&&this.rate<60){
   this.healthySince??=now;
   if(now-this.healthySince>=2000){this.rate=this.rate===20?30:60;this.healthySince=now;}
  }else this.healthySince=undefined;
  // New epoch/layout/target/lock edges can bypass rate pacing, but not pressure.
  if(this.rate<60&&key===this.lastKey&&now-this.lastSent<1000/this.rate-1)return 'paced';
  return 'send';
 }
 sent(now:number,key:string){this.lastSent=now;this.lastKey=key;}
}
