import {AuthorityRuntime,type AuthorityRequest,type AuthorityEvent} from '../../../packages/game-host/src/worker-runtime';
// Avoid importing the DOM and WebWorker ambient libraries together. This file
// is bundled by Vite as a dedicated module worker, never executed on Window.
const scope=self as unknown as {
 postMessage:(event:AuthorityEvent)=>void;
 onmessage:((event:MessageEvent<AuthorityRequest>)=>void)|null;
};
const runtime=new AuthorityRuntime(event=>scope.postMessage(event),{
 mono:()=>performance.now(),wall:()=>Date.now(),origin:performance.timeOrigin,
});
scope.onmessage=event=>runtime.receive(event.data);
setInterval(()=>runtime.step(),1000/60);
