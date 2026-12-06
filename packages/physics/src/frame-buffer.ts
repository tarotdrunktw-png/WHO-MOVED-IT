import type {Point} from './saucer';
import type {SaucerFrame} from './network-saucer';
// Presentation only. Authoritative physics, dwell and input are unchanged.
export class RemoteFrameBuffer {
  private samples:{time:number;position:Point}[]=[];
  private offset=0; private lastArrival=-Infinity; private playhead=-Infinity;
  constructor(private readonly delay=80){}
  clear(){this.samples=[];this.offset=0;this.lastArrival=-Infinity;this.playhead=-Infinity;}
  push(frame:SaucerFrame,arrival:number){
    const time=frame.sampleTime??arrival;
    const prev=this.samples.at(-1);
    if(!prev||arrival-this.lastArrival>250||time-prev.time>250||time<prev.time){this.clear();this.offset=arrival-time;}
    else this.offset=Math.min(this.offset,arrival-time);
    this.lastArrival=arrival;
    if(this.samples.at(-1)?.time===time)this.samples.pop();
    this.samples.push({time,position:{...frame.position}});
    if(this.samples.length>32)this.samples.splice(0,this.samples.length-32);
  }
  diagnostics(now:number){const latest=this.samples.at(-1);return {bufferSamples:this.samples.length,bufferDry:!!latest&&now-this.offset-this.delay>latest.time};}
  at(now:number):Point|undefined{
    if(!this.samples.length)return;
    const latest=this.samples.at(-1)!;
    // Never extrapolate or move the timeline backwards. Catch up after a long render stall.
    const target=now-this.offset-this.delay;
    this.playhead=Math.max(this.playhead,Math.min(target,latest.time));
    while(this.samples.length>2&&this.samples[1].time<=this.playhead)this.samples.shift();
    const a=this.samples[0],b=this.samples[1];
    if(!b||this.playhead<=a.time)return {...a.position};
    if(this.playhead>=b.time)return {...b.position};
    const t=(this.playhead-a.time)/(b.time-a.time);
    return {x:a.position.x+(b.position.x-a.position.x)*t,y:a.position.y+(b.position.y-a.position.y)*t};
  }
}
