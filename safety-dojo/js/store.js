/* 記録は、この端末の中だけに保存する */
(function (G) {
'use strict';
const KEY = 'safetydojo1', blank = () => ({ v: 1, at: 0, terms: {}, last: 0, set: { snd: 1, light: '' }, ra: [], co: null });
const S = { d: blank(), full: false }; try { const t = localStorage.getItem(KEY); if (t) S.d = Object.assign(blank(), JSON.parse(t)); } catch (e) {}
let kept = false;
S.save = () => { S.d.at = Date.now(); if (!kept) { kept = true; try { navigator.storage.persist().catch(() => {}); } catch (e) {} } try { localStorage.setItem(KEY, JSON.stringify(S.d)); S.full = false; return true; } catch (e) { S.full = true; return false; } };
S.term = n => S.d.terms[n] || (S.d.terms[n] = { at: 0, ok: {} });
G.STORE = S;
})(window);
