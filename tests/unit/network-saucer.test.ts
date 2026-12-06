import {describe,it,expect} from 'vitest';
import {NetworkSaucer,type SaucerInput} from '../../packages/physics/src/network-saucer';
import {buildBoard} from '../../packages/physics/src/board';
import {hitCell} from '../../packages/physics/src/dwell';
import {arrowTip,clampPosition,TABLE,HOME} from '../../packages/physics/src/saucer';
import {RoomAuthority} from '../../packages/game-host/src/authority';
const players=Array.from({length:4},(_,i)=>({name:'P'+i,missing:false}));
const input=(seq:number,x:number,y:number,held=true,epoch=1):SaucerInput=>({kind:'saucer-input',room:'room',epoch,seq,held,x,y});
describe('network saucer',()=>{
 it('tracks a single target in one tick and stops on release',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,600,400),0);expect(s.step(17,()=>true).frame.position).toEqual({x:600,y:400});s.input('a',input(2,300,400,false),18);expect(s.step(34,()=>true).frame.position).toEqual({x:600,y:400});});
 it('averages two eligible drag targets',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,600,400),0);s.input('b',input(1,400,500),0);expect(s.step(17,()=>true).frame.position).toEqual({x:500,y:450});});
 it('ignores non-manipulators and stale epochs',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,600,500),0);s.input('b',input(1,600,500,true,0),0);s.step(50,id=>id==='b');expect(s.position).toEqual(HOME);});
 it('combines opposite forces without exposing sources',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,500,642),0);s.input('b',input(1,300,642),0);const {frame}=s.step(50,()=>true);expect(frame.position).toEqual(HOME);expect(JSON.stringify(frame)).not.toMatch(/intents|velocity|playerId/);});
 it('moves only with eligible input and expires lost releases',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,600,400),0);for(let t=50;t<=300;t+=50)s.step(t,()=>true);expect(s.position.x).toBeGreaterThan(HOME.x);for(let t=350;t<=2000;t+=50)s.step(t,()=>true);const x=s.position.x;for(let t=2050;t<=2500;t+=50)s.step(t,()=>true);expect(Math.abs(s.position.x-x)).toBeLessThan(.01);});
 it('confirms a single word after continuous dwell and ignores stale sequence',()=>{const s=new NetworkSaucer('room',1,players,0);s.position={x:150,y:145};s.input('a',input(2,150,145,false),0);s.input('a',input(1,600,500),0);let hits=0;for(let t=0;t<=3000;t+=50){const r=s.step(t,()=>true);if(t<1500)expect(r.confirmed).toBeUndefined();if(r.confirmed)hits++;}expect(hits).toBe(1);});
 it('preserves stationary dwell during short background throttling',()=>{const s=new NetworkSaucer('room',1,players,0);s.position={x:150,y:145};s.step(0,()=>true);expect(s.step(1000,()=>true).frame.elapsed).toBe(1000);expect(s.step(1499,()=>true).confirmed).toBeUndefined();expect(s.step(1500,()=>true).confirmed).toBeDefined();expect(s.step(2500,()=>true).confirmed).toBeUndefined();});
 it('resets unfinished dwell after a long gap',()=>{const s=new NetworkSaucer('room',1,players,0);s.position={x:150,y:145};s.step(0,()=>true);s.step(500,()=>true);expect(s.step(1751,()=>true).frame.elapsed).toBe(0);expect(s.step(2751,()=>true).confirmed).toBeUndefined();expect(s.step(3251,()=>true).confirmed).toBeDefined();});
 it('does not count time while host is suspended',()=>{const s=new NetworkSaucer('room',1,players,0);s.position={x:150,y:145};s.step(0,()=>true);expect(s.step(2000,()=>true).confirmed).toBeUndefined();});
 it('room authority accepts only active manipulator movement and rejects stale epoch',()=>{
  const members=players.map((p,i)=>({id:'p'+i,name:p.name}));
  const a=new RoomAuthority('room','p0',members,{mode:'UNKNOWN',manipulatorWeights:[0,1],maxRounds:2,sacrificeProbability:.5},()=>.1);
  a.receive('p0',JSON.stringify({kind:'game-command',room:'room',revision:0,action:'question',text:'Q'}));
  const initial=a.stepSaucer(0)!.frame;
  expect(initial.deck).toBeDefined();expect(initial.layoutRevision).toBe(0);
  const seeker=members.find(m=>a.view(m.id).privateState!.faction==='SEEKER')!;
  const manip=members.find(m=>a.view(m.id).privateState!.faction==='MANIPULATOR')!;
  const packet=(seq:number,epoch=initial.epoch,layoutRevision=initial.layoutRevision)=>({...input(seq,600,500,true,epoch),layoutRevision});
  a.saucerInput(seeker.id,packet(1),0);
  expect(a.stepSaucer(50)!.frame.position).toEqual(HOME);
  a.saucerInput(manip.id,input(1,600,500,true,initial.epoch),50);
  expect(a.stepSaucer(100)!.frame.position).toEqual(HOME);
  a.saucerInput(manip.id,packet(2,initial.epoch-1),100);
  expect(a.stepSaucer(150)!.frame.position).toEqual(HOME);
  a.saucerInput(manip.id,packet(3,initial.epoch,initial.layoutRevision!+1),150);
  expect(a.stepSaucer(200)!.frame.position).toEqual(HOME);
  a.saucerInput(manip.id,packet(4),200);
  expect(a.stepSaucer(250)!.frame.position).toEqual({x:600,y:500});
 });
});

describe('phase13 hotfix01 exact selection and release',()=>{
 it('every cell center and near-inner corners are reachable and select only that cell',()=>{for(const n of [4,5,6])for(const bank of [0,1,2]){const cells=buildBoard(Array.from({length:n},(_,i)=>({name:'P'+i,missing:false})),bank);for(const c of cells)for(const x of [c.x+.25,c.x+c.width/2,c.x+c.width-.25])for(const y of [c.y+.25,c.y+c.height/2,c.y+c.height-.25]){const p={x,y:y+TABLE.tipOffset};expect(clampPosition(p)).toEqual(p);expect(hitCell(cells,arrowTip(p))?.id).toBe(c.id);}}});
 it('does not count gaps or adjacent cells as the same dwell',()=>{const s=new NetworkSaucer('room',1,players,0);s.position={x:150,y:145};s.step(0,()=>true);s.position={x:184,y:145};expect(s.step(1000,()=>true).frame.target).toBeNull();s.position={x:220,y:145};expect(s.step(1500,()=>true).frame.elapsed).toBe(0);});
 it('commits the final pointer position even if pointerup precedes the host tick',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,150,145),0);s.input('a',{...input(2,220,145,false),commit:true},5);expect(s.step(16,()=>true).frame.position).toEqual({x:220,y:145});expect(s.step(32,()=>true).frame.position).toEqual({x:220,y:145});});
 it('ignores unauthorized or expired final coordinates',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',{...input(1,220,145,false),commit:true},0);expect(s.step(16,()=>false).frame.position).toEqual(HOME);s.input('a',{...input(2,220,145,false),commit:true},20);expect(s.step(400,()=>true).frame.position).toEqual(HOME);});
});

 describe('phase15 control regression',()=>{
 it('rotates input epoch on resume while preserving position and rejecting old packets',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(90,600,400),0);s.step(10,()=>true);s.resumeAfterPause(2);s.input('a',input(91,300,400),11);expect(s.step(12,()=>true).frame.position).toEqual({x:600,y:400});s.input('a',input(1,450,400,true,2),13);expect(s.step(14,()=>true).frame.position).toEqual({x:450,y:400});});
 it('does not double movement for matching targets and continues with the remaining controller',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,550,400),0);s.input('b',input(1,550,400),0);expect(s.step(10,()=>true).frame.position).toEqual({x:550,y:400});s.input('a',input(2,550,400,false),11);s.input('b',input(2,350,400),11);expect(s.step(12,()=>true).frame.position).toEqual({x:350,y:400});});
 it('ignores future timestamp input',()=>{const s=new NetworkSaucer('room',1,players,0);s.input('a',input(1,550,400),100);expect(s.step(10,()=>true).frame.position).toEqual(HOME);});
});
