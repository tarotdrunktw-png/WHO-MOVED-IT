// Phase 20: generated art filenames; public assets are relative to the deployed page.
export const ART = {hero:'ritual-hero.svg',saucer:'saucer.svg',hands:['hand-0.svg','hand-1.svg','hand-2.svg','hand-3.svg','hand-4.svg','hand-5.svg']} as const;
export const artPath=(file:string)=>'./art/'+file;
