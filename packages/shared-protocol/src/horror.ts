/** Public cosmetic cues. No actual faction, mover, profile seed or hidden rage is sent. */
export const HORROR_CATALOG={
 candle:{scope:'shared',text:'桌上的燭火微微搖曳。'},
 extinguish:{scope:'shared',text:'燭光逐漸熄滅。'},
 cold:{scope:'shared',text:'四周似乎突然變冷了。'},
 vibration:{scope:'shared',text:'桌面傳來一陣細微震動。'},
 knock:{scope:'shared',text:'遠處傳來幾聲敲擊。'},
 silence:{scope:'shared',text:'周圍突然安靜了下來。'},
 shadow:{scope:'private',text:'你似乎看見桌邊掠過一道黑影。'},
 whisper:{scope:'private',text:'你感覺有人在耳邊低語。'},
 breath:{scope:'private',text:'你的身後似乎傳來呼吸聲。'},
 sigh:{scope:'private',text:'你聽見一聲遙遠的嘆息。'},
 cry:{scope:'private',text:'你彷彿聽見微弱的哭聲。'},
 chuckle:{scope:'private',text:'你似乎聽到一陣短促的笑聲。'},
 fracture:{scope:'shared',text:'儀式未能平息，空氣變得沉重。'},
 collapse:{scope:'shared',text:'儀式失控了。'},
 release:{scope:'shared',text:'儀式完成，四周漸漸恢復平靜。'},
} as const;
export type HorrorKind=keyof typeof HORROR_CATALOG;
export type HorrorScope='shared'|'private';
export type HorrorLevel=1|2|3;
export type HorrorAtmosphere='quiet'|'uneasy'|'ominous';
export type HorrorCue={id:string;round:number;kind:HorrorKind;scope:HorrorScope;level:HorrorLevel;direction:number;startedAt:number;until:number};
export const HORROR_DURATION=6500, RITUAL_HORROR_DURATION=8000, HORROR_COOLDOWN=3500;
export const ritualCue=(kind:HorrorKind)=>kind==='fracture'||kind==='collapse'||kind==='release';
export function validHorrorCue(raw:unknown):raw is HorrorCue{
 const v=raw as HorrorCue;
 return !!v&&typeof v==='object'&&typeof v.id==='string'&&/^h-\d{1,16}-\d{1,16}-\d{1,16}-(answer|speech|ritual)$/.test(v.id)&&Number.isSafeInteger(v.round)&&v.round>0&&typeof v.kind==='string'&&Object.prototype.hasOwnProperty.call(HORROR_CATALOG,v.kind)&&v.scope===HORROR_CATALOG[v.kind].scope&&[1,2,3].includes(v.level)&&Number.isInteger(v.direction)&&v.direction>=0&&v.direction<12&&Number.isSafeInteger(v.startedAt)&&v.startedAt>=0&&Number.isSafeInteger(v.until)&&v.until-v.startedAt===(ritualCue(v.kind)?RITUAL_HORROR_DURATION:HORROR_DURATION);
}
/** Copy only known fields, including when called on parsed peer data. */
export function copyHorrorCue(v:HorrorCue):HorrorCue{return {id:v.id,round:v.round,kind:v.kind,scope:v.scope,level:v.level,direction:v.direction,startedAt:v.startedAt,until:v.until};}
/** Direction is fictional table-relative azimuth, never a real player's seat or actual mover. */
export function horrorPan(direction:number,seat:number,count:number){return Math.max(-.78,Math.min(.78,Math.sin(direction*Math.PI/6-2*Math.PI*seat/Math.max(1,count))*.78));}
