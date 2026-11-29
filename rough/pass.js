/* 사이트 비번 — 중계 서버(worker/)에 비번을 한 번 넣으면 Claude·NovelAI를 키 없이 씀
   - 키는 중계 서버(Cloudflare 비밀값)에만 있고, 이 브라우저에는 서명된 출입증만 저장(30일)
   - webtoon·planning이 같은 주소(360-degree-parallax.github.io)라 한쪽에서 들어가면 다른 쪽도 열림
   - PROXY가 비어 있으면 꺼짐 → 예전처럼 내 키를 넣어 씀
   같은 파일이 planning/site/pass.js에도 있음(둘을 같이 고침) */
(function (G) {
  'use strict';
  const PROXY = 'https://parallax-api.66everlast99.workers.dev'; // 중계 서버 주소(worker/). 비우면 꺼짐 → 내 키
  const STORE = 'parallax-pass', SENTINEL = 'pass:site';
  const ls = { get() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (_) { return null; } },
    set(v) { try { v ? localStorage.setItem(STORE, JSON.stringify(v)) : localStorage.removeItem(STORE); } catch (_) {} } };
  const listeners = new Set();
  const state = () => { const s = ls.get(); return s && s.token && s.exp > Date.now() + 60e3 ? s : null; };
  const emit = () => listeners.forEach(f => { try { f(state()); } catch (_) {} });

  async function login(password) {
    let r;
    try { r = await fetch(PROXY + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) }); }
    catch (_) { throw new Error('중계 서버에 연결하지 못했어요'); }
    let j = {}; try { j = await r.json(); } catch (_) {}
    if (!r.ok) throw new Error(j.error?.message || `비번 확인 실패 (${r.status})`);
    ls.set({ token: j.token, exp: j.exp, services: j.services || {} }); emit();
    return j.services || {};
  }
  function logout() { ls.set(null); emit(); }
  // 중계 서버로 보내는 fetch: 출입증을 붙이고, 401이면 출입증을 지움(다시 비번)
  async function pfetch(url, init = {}) {
    const s = state(); const h = new Headers(init.headers || {});
    if (s) h.set('x-site-pass', s.token);
    h.delete('authorization');
    const r = await fetch(url, { ...init, headers: h });
    if (r.status === 401 && String(url).startsWith(PROXY)) logout();
    return r;
  }

  // 비번 창(스타일 포함, 두 사이트 공통). 돌려주는 값: true(들어감) · false(내 키 쓰기/닫기)
  let open = null;
  function prompt(msg = '') {
    if (!PROXY) return Promise.resolve(false);
    if (open) return open;
    if (!document.getElementById('pass-style')) {
      const st = document.createElement('style'); st.id = 'pass-style';
      st.textContent = `.passdlg{border:0;border-radius:14px;padding:22px;max-width:360px;width:calc(100% - 32px);box-shadow:0 18px 60px rgba(0,0,0,.25);font:inherit;color:inherit;background:var(--bg,#fff)}
.passdlg::backdrop{background:rgba(0,0,0,.35)}.passdlg h3{margin:0 0 6px;font-size:17px}.passdlg p{margin:0 0 12px;font-size:13px;line-height:1.55;opacity:.8}
.passdlg input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid rgba(0,0,0,.2);border-radius:9px;font:inherit;font-size:15px}
.passdlg .perr{color:#c0392b;min-height:18px;margin:6px 0 4px;font-size:12.5px;opacity:1}.passdlg .pacts{display:flex;gap:8px;align-items:center;margin-top:8px}
.passdlg button{font:inherit;font-size:14px;padding:9px 14px;border-radius:9px;border:1px solid rgba(0,0,0,.2);background:transparent;cursor:pointer;color:inherit}
.passdlg button.go{background:#111;color:#fff;border-color:#111;margin-left:auto}.passdlg button:disabled{opacity:.5;cursor:default}`;
      document.head.appendChild(st);
    }
    const d = document.createElement('dialog'); d.className = 'passdlg';
    d.innerHTML = `<form method="dialog"><h3>사이트 비번</h3><p>비번을 넣으면 Claude·NovelAI를 키 없이 써요. 이 브라우저에 30일 동안 기억해요.</p>
      <input type="password" name="pw" autocomplete="current-password" aria-label="사이트 비번" placeholder="비번">
      <p class="perr" role="alert"></p><div class="pacts"><button type="button" data-own>내 API 키 쓰기</button><button type="submit" class="go">들어가기</button></div></form>`;
    document.body.appendChild(d);
    const f = d.querySelector('form'), inp = f.pw, err = d.querySelector('.perr'), go = d.querySelector('.go');
    err.textContent = msg;
    open = new Promise(done => {
      const end = v => { d.close(); d.remove(); open = null; done(v); };
      d.querySelector('[data-own]').onclick = () => end(false);
      d.addEventListener('cancel', e => { e.preventDefault(); end(false); });
      f.onsubmit = async e => {
        e.preventDefault(); const pw = inp.value; if (!pw) { err.textContent = '비번을 넣어 주세요'; return; }
        go.disabled = true; go.textContent = '확인 중…';
        try { await login(pw); inp.value = ''; end(true); }
        catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = '들어가기'; inp.select(); }
      };
    });
    d.showModal(); setTimeout(() => inp.focus(), 30);
    return open;
  }

  G.SitePass = {
    PROXY, SENTINEL,
    get on() { return !!PROXY; },
    valid: () => !!state(),
    has: svc => !!state()?.services?.[svc],
    token: () => state()?.token || '',
    isPass: k => k === SENTINEL,
    login, logout, prompt, fetch: pfetch,
    onChange: f => (listeners.add(f), () => listeners.delete(f)),
  };
})(typeof window !== 'undefined' ? window : globalThis);
