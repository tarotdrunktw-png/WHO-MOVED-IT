export interface Settings { name: string; horror: number; volume: number; }
export const defaults: Settings = {name:'訪客',horror:1,volume:70};
export function validateName(raw:string): string {
 const name=raw.trim().normalize('NFC');
 if(!name || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name) || [...new Intl.Segmenter('zh-Hant',{granularity:'grapheme'}).segment(name)].length>16) throw new Error('名稱須為 1～16 字元，不可包含控制字元。');
 return name;
}
export function parseSettings(raw:string|null):Settings {
 try { const v=JSON.parse(raw??'null'); return {name:validateName(v.name),horror:Number.isInteger(v.horror)&&v.horror>=0&&v.horror<=3?v.horror:1,volume:Number.isFinite(v.volume)&&v.volume>=0&&v.volume<=100?v.volume:70}; } catch {return {...defaults};}
}
export function weights(players:number,mode:string,zero:number):number[]{
 if(![4,5,6].includes(players)||!['UNKNOWN','CLASSIC','SPIRIT'].includes(mode)||!Number.isFinite(zero)||zero<0||zero>100) throw new Error('房間設定無效');
 const z=mode==='SPIRIT'?100:mode==='CLASSIC'?0:zero;
 return players===6?[z,(100-z)/2,(100-z)/2]:[z,100-z];
}
