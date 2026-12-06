import { DurableObject } from 'cloudflare:workers';
import worker, { RoomDirectory as Directory } from './worker.mjs';
export class RoomDirectory extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.directory=new Directory(ctx);}
 fetch(request){return this.directory.fetch(request);}
}
export default worker;
