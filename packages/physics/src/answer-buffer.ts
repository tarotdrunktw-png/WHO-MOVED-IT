export class AnswerBuffer {
 private words: string[] = [];
 ended=false;
 accept(word:string, literal=false): 'word'|'undo'|'continue'|'end'|'ignored' {
  if(this.ended || !word.trim() || (!literal && word==='送仙')) return 'ignored';
  if(!literal && word==='重述'){this.words.pop();return 'undo';}
  if(!literal && word==='續言')return 'continue';
  if(!literal && word==='止語'){this.ended=true;return 'end';}
  this.words.push(word);return 'word';
 }
 reset(){this.words=[];this.ended=false;}
 get tokens():readonly string[]{return [...this.words];}
 get text():string {return this.words.reduce((s,w,i)=>s+((i===0||(/^\d$/.test(w)&&/^\d$/.test(this.words[i-1])))?'':' ')+w,'');}
}
