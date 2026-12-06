import {createSharedRoomMiddleware} from './shared-room.mjs';
import { randomBytes, randomInt } from 'node:crypto';
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const codePattern = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]{8}$/;
const idPattern = /^[a-f0-9]{32}$/;
const secret = () => randomBytes(24).toString('hex');
const fail = (status, message) => Object.assign(new Error(message), { status });
export function newInviteCode() {
  for (;;) {
    const code = Array.from({length: 8}, () => alphabet[randomInt(alphabet.length)]).join('');
    if (codePattern.test(code)) return code;
  }
}
function envelope(value, type) {
  if (!value || value.v !== 1 || typeof value.room !== 'string' || !idPattern.test(value.room) || typeof value.seat !== 'string' || !idPattern.test(value.seat) || value.description?.type !== type || typeof value.description.sdp !== 'string' || value.description.sdp.length > 120000 || !value.description.sdp.startsWith('v=0')) throw fail(400, '連線資料格式無效');
  return {v: 1, room: value.room, seat: value.seat, description: {type, sdp: value.description.sdp}};
}
export function createInviteStore({now = () => performance.now(), wallNow = Date.now, ttl = 10 * 60_000, handshakeGrace = 90_000, limit = 512} = {}) {
  const entries = new Map(), retired = new Map();
  const instance = randomBytes(8).toString('hex');
  function retire(code, reason) {
    const item = entries.get(code); if (!item) return;
    clearTimeout(item.timer); entries.delete(code);
    retired.set(code, {reason, until: now() + 600_000});
    while (retired.size > 4096) retired.delete(retired.keys().next().value);
  }
  function prune() {
    for (const [code, item] of entries) if (item.deadline <= now()) retire(code, 'expired');
    for (const [code, item] of retired) if (item.until <= now()) retired.delete(code);
  }
  function arm(code, item) {
    clearTimeout(item.timer);
    item.timer = setTimeout(() => { if (entries.get(code) !== item) return; if (item.deadline <= now()) retire(code, 'expired'); else arm(code, item); }, Math.max(1, Math.ceil(item.deadline - now())));
    item.timer.unref();
  }
  function get(code) {
    prune();
    if (!codePattern.test(code)) throw fail(400, '邀請碼格式錯誤（區分大小寫）');
    if (!entries.has(code)) {
      const reason = retired.get(code)?.reason;
      if (reason === 'expired') throw fail(410, '邀請碼已超過有效期限');
      if (reason === 'used') throw fail(409, '此邀請碼已成功加入房間，請勿重複使用');
      if (reason === 'cancelled') throw fail(410, '此邀請碼已由房主取消');
      throw fail(404, '查無邀請碼：請核對大小寫、雙方網址及信令服務是否曾重啟');
    }
    return entries.get(code);
  }
  function authorize(item, token, field) {
    if (!token || token !== item[field]) throw fail(403, '沒有此邀請的操作權限');
  }
  const remaining = item => Math.max(0, Math.ceil(item.deadline - now()));
  const timing = item => ({expiresAt: wallNow() + remaining(item), remainingMs: remaining(item)});
  return {
    instance,
    create(value) {
      prune(); const offer = envelope(value, 'offer');
      if (entries.size >= limit) throw fail(503, '邀請服務已滿，請稍後再試');
      let code; do { code = newInviteCode(); } while (entries.has(code) || retired.has(code));
      const owner = secret(), claimDeadline = now() + ttl;
      const item = {offer, owner, claimDeadline, deadline: claimDeadline, claimant: null, answer: null, timer: undefined};
      entries.set(code, item); arm(code, item);
      return {code, owner, ...timing(item)};
    },
    claim(code) {
      const item = get(code);
      if (item.claimant) throw fail(409, '此邀請正在連線或等待房主確認；若連線失敗，請房主移除舊邀請並產生新碼');
      if (item.claimDeadline <= now()) { retire(code, 'expired'); throw fail(410, '邀請碼已超過有效期限'); }
      item.claimant = secret(); item.deadline = Math.max(item.claimDeadline, now() + handshakeGrace); arm(code, item);
      return {claimant: item.claimant, offer: item.offer, ...timing(item)};
    },
    answer(code, token, value) {
      const item = get(code); authorize(item, token, 'claimant');
      const answer = envelope(value, 'answer');
      if (answer.room !== item.offer.room || answer.seat !== item.offer.seat) throw fail(400, '回覆不屬於此邀請');
      if (item.answer) throw fail(409, '此邀請已提交回覆');
      item.answer = answer;
      // Give a throttled/background host a bounded chance to collect the answer.
      item.deadline = Math.max(item.deadline, now() + handshakeGrace); arm(code, item);
      return {ok: true};
    },
    status(code, token) {
      const item = get(code); authorize(item, token, 'owner');
      return {claimed: Boolean(item.claimant), answer: item.answer, ...timing(item)};
    },
    release(code, token) {
      const item = get(code); authorize(item, token, 'claimant');
      if (item.answer) throw fail(409, '回覆已提交，請聯絡房主');
      item.claimant = null; item.deadline = item.claimDeadline;
      if (item.deadline <= now()) retire(code, 'expired'); else arm(code, item);
      return {ok: true};
    },
    complete(code, token) {
      const item = get(code); authorize(item, token, 'owner');
      if (!item.answer) throw fail(409, '尚未收到回覆');
      retire(code, 'used'); return {ok: true};
    },
    remove(code, token) {
      const item = get(code); authorize(item, token, 'owner'); retire(code, 'cancelled'); return {ok: true};
    }
  };
}
const MAX_BODY = 140_000;
async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw fail(415, '僅接受 JSON');
  if (Number(req.headers['content-length']) > MAX_BODY) throw fail(413, '資料過長');
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > MAX_BODY) throw fail(413, '資料過長'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw fail(400, 'JSON 格式錯誤'); }
}
function send(res, status, body) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
  res.end(JSON.stringify(body));
}
export function createInviteMiddleware({store = createInviteStore(), now = () => performance.now()} = {}) {
  const shared = createSharedRoomMiddleware();
  const attempts = new Map();
  function rate(req, group, limit) {
    const t = now(), key = group + ':' + (req.socket.remoteAddress || 'unknown');
    for (const [k, v] of attempts) if (v.until <= t) attempts.delete(k);
    if (!attempts.has(key) && attempts.size >= 4096) throw fail(429, '請求過多');
    const v = attempts.get(key) || {count: 0, until: t + 60_000}; v.count++; attempts.set(key, v);
    if (v.count > limit) throw fail(429, '請求過多，請稍後再試');
  }
  return (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    if (path.startsWith('/__wmi/rooms')) { void shared(req,res); return; }
    if (path !== '/__wmi' && !path.startsWith('/__wmi/')) { next(); return; }
    void (async () => {
      try {
        if (req.headers['sec-fetch-site'] === 'cross-site' || req.headers['sec-fetch-site'] === 'same-site') throw fail(403, '僅允許同源請求');
        rate(req, 'all', 600);
        const method = req.method, token = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization || '')?.[1];
        if (path === '/__wmi/health' && method === 'GET') return send(res, 200, {ok: true, version: 1, instance: store.instance});
        if (path === '/__wmi/invites' && method === 'POST') { rate(req, 'create', 30); return send(res, 201, store.create(await readJson(req))); }
        const match = /^\/__wmi\/invites\/([A-Za-z0-9]{8})(?:\/(claim|answer|status|release|complete))?$/.exec(path);
        if (!match) throw fail(404, '找不到邀請服務');
        const [, code, action] = match;
        if (method === 'POST' && action === 'claim') { rate(req, 'claim', 30); await readJson(req); return send(res, 200, store.claim(code)); }
        if (method === 'POST' && action === 'answer') return send(res, 200, store.answer(code, token, await readJson(req)));
        if (method === 'GET' && action === 'status') return send(res, 200, store.status(code, token));
        if (method === 'POST' && action === 'release') { await readJson(req); return send(res, 200, store.release(code, token)); }
        if (method === 'POST' && action === 'complete') { await readJson(req); return send(res, 200, store.complete(code, token)); }
        if (method === 'DELETE' && !action) return send(res, 200, store.remove(code, token));
        throw fail(405, '不支援的操作');
      } catch (error) { send(res, error.status || 500, {error: error.status ? error.message : '邀請服務發生錯誤'}); }
    })();
  };
}
