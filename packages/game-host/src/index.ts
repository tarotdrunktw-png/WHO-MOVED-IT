import { GameCore } from '../../game-core/src/index';
// Transport must authenticate peer-to-player binding; never accept a claimed ID in a payload.
export function viewForAuthenticatedPeer(core: GameCore, authenticatedPlayerId: string) {
  const publicState=core.publicView();
  if(!publicState.players.some(p=>p.id===authenticatedPlayerId))throw new Error('Unknown peer');
  return {publicState, privateState:publicState.phase==='LOBBY'?null:core.privateView(authenticatedPlayerId), reveal:publicState.phase==='RESULT'?core.reveal():null};
}
