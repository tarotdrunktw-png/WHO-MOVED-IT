/** Fictional characters only. A profile seed is authority-only, not a public clue. */
export const PERSONAS = [
 {name:'溫柔型',traits:'親切、關懷',voice:'柔和、常用安慰語',words:['孩子','別怕','放心','謝謝'],example:'別怕，我在這裡。',honesty:'通常誠實',motion:'friendly'},
 {name:'憂鬱型',traits:'悲傷、懷舊',voice:'緩慢、懷念往事',words:['孤單','思念','等待','遺憾'],example:'我還在等。',honesty:'通常誠實',motion:'quiet'},
 {name:'暴躁型',traits:'急躁、易怒',voice:'短句、命令語',words:['閉嘴','夠了','可恨','別問'],example:'不要再問。',honesty:'選擇性透露',motion:'angry'},
 {name:'狡猾型',traits:'試探、多疑',voice:'反問、暗示',words:['猜猜','秘密','也許','謊言'],example:'你真的相信嗎？',honesty:'可能說謊',motion:'deceptive'},
 {name:'怨恨型',traits:'執著、憤恨',voice:'指責、強烈措辭',words:['背叛','償還','痛苦','復仇'],example:'我還沒放下。',honesty:'選擇性透露',motion:'vengeful'},
 {name:'膽怯型',traits:'不安、戒備',voice:'猶豫、求助',words:['不要','害怕','黑暗','救我'],example:'請不要靠近。',honesty:'害怕而隱瞞',motion:'timid'},
 {name:'傲慢型',traits:'自尊、強勢',voice:'命令、冷淡',words:['無知','服從','退下','不必'],example:'你先回答我。',honesty:'選擇性透露',motion:'proud'},
 {name:'童真型',traits:'好奇、直率',voice:'簡單、活潑',words:['玩具','糖果','媽媽','遊戲'],example:'可以陪我嗎？',honesty:'通常誠實',motion:'playful'},
 {name:'理性型',traits:'冷靜、謹慎',voice:'精確、有條理',words:['原因','事實','正確','證明'],example:'先說清楚原因。',honesty:'通常誠實',motion:'rational'},
 {name:'神秘型',traits:'含蓄、隱晦',voice:'隱喻、短句',words:['命運','月亮','影子','輪迴'],example:'影子會留下答案。',honesty:'選擇性透露',motion:'mysterious'},
 {name:'冷漠型',traits:'疏離、淡漠',voice:'簡短、直接',words:['無關','隨便','不必','離開'],example:'與你無關。',honesty:'選擇性透露',motion:'distant'},
 {name:'混亂型',traits:'恍惚、記憶破碎',voice:'跳躍、偶爾矛盾',words:['碎片','忘記','昨天','重複'],example:'我記得……又忘了。',honesty:'記憶可能出錯',motion:'chaotic'},
] as const;
// Each scenario is a consistent set of facts, not independently shuffled facts.
export const SPIRIT_CASES = [
 {gender:'女',age:[22,29],year:1978,job:'裁縫',place:'河岸老屋',death:'溺水',object:'玉佩',relation:'母親',fear:'深水',like:'山茶花',wish:'找回玉佩',event:'赴約途中在河邊失足；玉佩掉入水中，母親仍在家中等她。',clue:'河岸附近曾有一場意外。'},
 {gender:'男',age:[31,45],year:1964,job:'鐘錶匠',place:'老街店舖',death:'火災',object:'懷錶',relation:'弟弟',fear:'火焰',like:'鐘聲',wish:'交還懷錶',event:'店舖失火時未能逃出；弟弟託修的懷錶尚未交還。',clue:'老街上曾有一間修理店。'},
 {gender:'女',age:[25,38],year:1987,job:'護士',place:'山區醫院',death:'疾病',object:'信件',relation:'好友',fear:'孤獨',like:'雨聲',wish:'送出信件',event:'照護病人後患病去世；原本要寄給好友的信留在抽屜。',clue:'一封未寄出的信與她有關。'},
 {gender:'男',age:[19,26],year:1993,job:'學生',place:'舊車站',death:'交通意外',object:'車票',relation:'父親',fear:'車聲',like:'星空',wish:'向父親道別',event:'返鄉途中遭遇交通意外；與父親約定見面卻未能赴約。',clue:'某張回家的車票沒有用完。'},
 {gender:'女',age:[34,49],year:1956,job:'花店店主',place:'市場巷口',death:'疾病',object:'相片',relation:'女兒',fear:'遺忘',like:'茉莉',wish:'再見女兒',event:'病逝前將女兒的相片收進木盒；最掛念遠行的女兒。',clue:'她曾在市場附近工作。'},
 {gender:'男',age:[28,42],year:1971,job:'木匠',place:'山村工坊',death:'工安意外',object:'木盒',relation:'妻子',fear:'巨響',like:'木香',wish:'完成木盒',event:'工坊意外使他未能完成送給妻子的木盒。',clue:'一件未完成的手工物品。'},
 {gender:'女',age:[18,24],year:2003,job:'圖書館員',place:'舊圖書館',death:'地震',object:'日記',relation:'姊姊',fear:'震動',like:'閱讀',wish:'尋回日記',event:'地震時館舍倒塌；記錄與姊姊回憶的日記未能取回。',clue:'她留下了重要的文字紀錄。'},
 {gender:'男',age:[45,60],year:1982,job:'漁夫',place:'海邊漁港',death:'海難',object:'羅盤',relation:'兒子',fear:'風暴',like:'海風',wish:'告知兒子真相',event:'出海時遇風暴失蹤；羅盤是兒子送的禮物。',clue:'有人曾在海港等待歸人。'},
 {gender:'女',age:[27,36],year:1999,job:'教師',place:'山城學校',death:'地震',object:'筆記本',relation:'學生',fear:'崩塌',like:'音樂',wish:'交還筆記本',event:'地震使校舍倒塌；學生的筆記本仍留在教室。',clue:'她掛念一件借來的物品。'},
 {gender:'男',age:[24,39],year:2008,job:'攝影師',place:'山間步道',death:'墜落意外',object:'相機',relation:'伴侶',fear:'高處',like:'晨霧',wish:'留下最後照片',event:'拍攝晨霧時失足墜落；原本想把照片帶給伴侶。',clue:'最後一張照片尚未交給某人。'},
 {gender:'女',age:[40,55],year:1969,job:'茶館店主',place:'巷內茶館',death:'疾病',object:'茶杯',relation:'妹妹',fear:'離別',like:'茶香',wish:'與妹妹和解',event:'生前與妹妹爭執，病逝前未能道歉；茶杯是兩人共同的紀念。',clue:'一段未能和解的家人關係。'},
 {gender:'男',age:[20,29],year:2012,job:'樂手',place:'河堤舞台',death:'交通意外',object:'樂譜',relation:'朋友',fear:'沉默',like:'琴聲',wish:'完成演奏',event:'演出途中遇意外；與朋友共同創作的樂譜尚未公開。',clue:'一首未完成演出的曲子。'},
] as const;
const surnames=['林','陳','吳','許','張','李','周','王','黃','蔡','鄭','謝'] as const;
const femaleNames=['婉兒','若晴','靜宜','素秋','小梅','映雪','玉蘭','雅文','曉雲','清荷','明珠','秋月'] as const;
const maleNames=['志遠','明德','文清','建安','阿成','子良','永明','景山','承恩','俊文','清河','阿福'] as const;
export function validProfileSeed(seed:unknown):seed is number {return typeof seed==='number'&&Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff;}
export const PROFILE_VERSION=3;
// Occupation and home form a coherent pair; the death episode, keepsake,
// relationships, likes, era and general public clue are independent pools.
export const DEATH_EVENTS={溺水:['失足','落水'],火災:['失火','被困'],疾病:['患病','病逝'],交通意外:['返鄉','車禍'],工安意外:['工作','受傷'],地震:['地震','倒塌'],海難:['出海','風暴'],墜落意外:['失足','墜落']} as const;
const DEATH_CONTEXT={溺水:{place:'河邊',story:'在河邊失足落水，未能獲救'},火災:{place:'老屋',story:'遇到火災，被困而未能逃出'},疾病:{place:'醫院',story:'患病後在醫院去世'},交通意外:{place:'馬路',story:'返鄉途中遭遇交通事故'},工安意外:{place:'工坊',story:'工作時發生意外，受傷不治'},地震:{place:'老屋',story:'地震時屋舍倒塌，未能逃出'},海難:{place:'海上',story:'出海時遇到風暴，未能歸來'},墜落意外:{place:'山間步道',story:'在山間步道失足墜落'}} as const;
export const DEATH_PLACES=Object.values(DEATH_CONTEXT).map(c=>c.place);
export const STORY_HINTS=['一件與親人有關的紀念物仍待尋回。','有個與親人有關的約定尚未完成。','與一位故人有關的物品已經遺失。','仍有一件託付之物未能交還。'] as const;
export const STORY_WISHES=SPIRIT_CASES.flatMap(c=>['找回'+c.object,'交還'+c.object]);
export const FAMILY_POOL=['母親','父親','姊姊','弟弟','妹妹','妻子','丈夫','女兒','兒子'] as const;
export const COLOR_POOL=['紅色','藍色','白色','綠色','紫色','黃色'] as const;
// Stable fictional everyday details; separate from the seeded case draws.
export const FOOD_POOL=['白飯','麵條','水餃','米粉','包子','豆花','粥','地瓜'] as const;
export const HOBBY_POOL=['散步','閱讀','畫畫','聽音樂','種花','寫字','唱歌','下棋'] as const;
export const ANIMAL_POOL=['貓','狗','鳥','兔子','蝴蝶','金魚','馬','烏龜'] as const;
// A public behavioral hint narrows only to a group of three, never a unique persona.
export const PERSONA_GROUPS=[
 {traits:'較願意交流',voice:'語氣有時親切或直述',members:[0,7,8]},
 {traits:'較為內斂',voice:'語氣有時低沉或簡短',members:[1,5,10]},
 {traits:'較為強勢',voice:'語氣有時急促或堅決',members:[2,4,6]},
 {traits:'難以捉摸',voice:'語氣有時含蓄或跳躍',members:[3,9,11]},
] as const;
export function personaGroup(traits:string){const exact=PERSONA_GROUPS.findIndex(g=>g.traits===traits);if(exact>=0)return exact;const individual=PERSONAS.findIndex(p=>p.traits===traits);return Math.max(0,PERSONA_GROUPS.findIndex(g=>(g.members as readonly number[]).includes(individual)));}
export function generateSpiritProfile(seed:number){
 if(!validProfileSeed(seed))throw Error('Invalid spirit profile seed');
 let state=seed>>>0;
 const next=(n:number)=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n);};
 const c=SPIRIT_CASES[next(SPIRIT_CASES.length)],persona=PERSONAS[next(PERSONAS.length)];
 const gender=next(2)===0?'女' as const:'男' as const,names=gender==='女'?femaleNames:maleNames;
 const name=surnames[next(surnames.length)]+names[next(names.length)];
 const age=22+next(c.job==='學生'?8:34);
 const episode=SPIRIT_CASES[next(SPIRIT_CASES.length)];
 const keepsake=SPIRIT_CASES[next(SPIRIT_CASES.length)];
 const loved=SPIRIT_CASES.filter(x=>age>=25||!['妻子','女兒','兒子'].includes(x.relation));const relation=loved[next(loved.length)].relation;
 const like=SPIRIT_CASES[next(SPIRIT_CASES.length)].like,year=1950+next(71),color=COLOR_POOL[next(COLOR_POOL.length)];
 const relatives=FAMILY_POOL.filter(x=>age>=25||!['妻子','丈夫','女兒','兒子'].includes(x));
 const family=(FAMILY_POOL as readonly string[]).includes(relation)?relation:relatives[next(relatives.length)];
 const relationship=['妻子','丈夫'].includes(family)||['妻子','丈夫'].includes(relation)?'已婚' as const:relation==='伴侶'?'有伴侶' as const:((seed>>>9)%3===0?'有伴侶' as const:'單身' as const);
 const favoriteFood=FOOD_POOL[((seed>>>3)^0x51)%FOOD_POOL.length],pastime=HOBBY_POOL[((seed>>>12)^0x37)%HOBBY_POOL.length],favoriteAnimal=ANIMAL_POOL[((seed>>>21)^0x69)%ANIMAL_POOL.length];
 const object=keepsake.object, wish=(next(2)===0?'找回':'交還')+object;
 const death=episode.death, fear=episode.fear, context=DEATH_CONTEXT[death],deathPlace=context.place;
 const event=`生前在${c.place}附近生活，從事${c.job}。${object}是與${relation}有關的紀念物；${context.story}，離世前仍希望${wish}。${wish.startsWith('找回')?'紀念物已遺失。':'託付之物尚未交還。'}`;
 const {motion,...personality}=persona;
 return {name,gender,age,year,job:c.job,place:c.place,death,deathPlace,object,relation,family,relationship,favoriteFood,pastime,favoriteAnimal,fear,like,color,wish,event,clue:STORY_HINTS[((FAMILY_POOL as readonly string[]).includes(relation)?0:2)+(wish.startsWith('交還')?1:0)],personality,motion};
}
export type SpiritProfile=ReturnType<typeof generateSpiritProfile>;
export function publicSpiritProfile(p:SpiritProfile){const g=PERSONA_GROUPS[personaGroup(p.personality.traits)];return {gender:p.gender,ageBand:`${Math.floor(p.age/10)*10}～${Math.floor(p.age/10)*10+9}歲`,era:`${Math.floor(p.year/10)*10}年代`,traits:g.traits,clue:p.clue,voice:g.voice};}

// Public vocabulary candidates across every case, never the selected secret name.
export const PROFILE_NAME_POOL=[...surnames.flatMap(s=>[...femaleNames,...maleNames].map(n=>s+n)),...surnames,...femaleNames,...maleNames];
