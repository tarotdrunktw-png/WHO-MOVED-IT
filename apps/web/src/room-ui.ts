import type {RoomOptions} from './authority-ui';
import { mountRoom as mountManualRoom } from './room-ui-manual';
import { mountShortRoom } from './room-ui-short';
export function mountRoom(el: HTMLElement, role: 'host'|'guest', defaultName: string, capacity = 6, options:RoomOptions={mode:'UNKNOWN',zero:20}): () => void {
  el.innerHTML = '<div class="peer-actions"><button type="button" id="short-mode">8 碼邀請</button><button type="button" id="manual-mode" class="quiet">手動長碼備援</button></div><p class="hint">切換連線方式會關閉目前的房間與邀請。</p><div id="room-mode-mount"></div>' + (role === 'guest' ? '<button type="button" id="room-retry" class="quiet">取消／重新輸入邀請碼</button>' : '') + '';
  const short = el.querySelector<HTMLButtonElement>('#short-mode')!, manual = el.querySelector<HTMLButtonElement>('#manual-mode')!, mount = el.querySelector<HTMLElement>('#room-mode-mount')!;
  let dispose: (() => void) | undefined;
  let current: 'short'|'manual' = 'short';
  const retry = el.querySelector<HTMLButtonElement>('#room-retry');
  if (retry) retry.onclick = () => { select(current); mount.querySelector<HTMLInputElement>('#short-code')?.focus(); };
  function select(mode: 'short'|'manual') {
    current = mode; dispose?.(); short.disabled = mode === 'short'; manual.disabled = mode === 'manual';
    dispose = mode === 'short' ? mountShortRoom(mount, role, defaultName, capacity,options) : mountManualRoom(mount, role, defaultName, capacity,options);
  }
  short.onclick = () => select('short'); manual.onclick = () => select('manual'); select('short');
  return () => { dispose?.(); short.onclick = manual.onclick = null; if (retry) retry.onclick = null; };
}
