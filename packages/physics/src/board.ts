import type {AnswerCell} from './dwell';
import {validateName} from '../../ui/src/settings';
export type BoardCell = AnswerCell & {kind:'base'|'number'|'dynamic'|'player'|'control'; missing?:boolean};
export type BoardPlayer = {name:string; missing:boolean};
import {WORD_BANKS,BASE_WORDS} from '../../semantic-engine/src/lexicon';
export {WORD_BANKS} from '../../semantic-engine/src/lexicon';
export function buildBoard(players:readonly BoardPlayer[], bank=0):BoardCell[]{
 if(![4,5,6].includes(players.length))throw new RangeError('Invalid player count');
 const names=players.map(p=>validateName(p.name));
 if(new Set(names).size!==names.length)throw new Error('玩家名稱不可重複');
 const cells:BoardCell[]=[];
 const row=(words:readonly string[],y:number,kind:BoardCell['kind'],offset=0,missing:readonly boolean[]=[])=>{
  const step=576/words.length;
  words.forEach((text,i)=>cells.push({id:kind+'-'+(offset+i),kind,text,x:112+i*step+4,y,width:step-8,height:34,...(kind==='player'?{missing:missing[i]}:{})}));
 };
 row(BASE_WORDS,94,'base');
 row(['0','1','2','3','4'],150,'number');row(['5','6','7','8','9'],188,'number',5);
 const words=WORD_BANKS[((bank%WORD_BANKS.length)+WORD_BANKS.length)%WORD_BANKS.length];
 for(let i=0;i<3;i++)row(words.slice(i*4,i*4+4),246+i*38,'dynamic',i*4);
 for(let i=0;i<Math.ceil(names.length/2);i++)row(names.slice(i*2,i*2+2),380+i*38,'player',i*2,players.slice(i*2,i*2+2).map(p=>p.missing));
 row(['重述','續言','止語'],550,'control');
 return cells;
}
export function fittedFontSize(measured:number,maxWidth:number,baseSize:number):number {
 return measured>maxWidth?baseSize*maxWidth/measured:baseSize;
}
