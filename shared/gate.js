/* 招待制ゲート: #k=<鍵> 付きリンクで開くと localStorage に保存され、以後そのまま入れる。
   鍵なしでは「招待リンクから開いてください」画面を表示して遊べなくする。
   鍵そのものはコードに書かず、SHA-256ハッシュと比較する。 */
(function () {
  'use strict';
  var DIGEST = 'f39eba815d11fc8f185cda0c9ee33741ae70b56807cb311ad13ab37724aae649';
  var STORE_KEY = 'game-gate-key';

  /* 判定が終わるまで画面を見せない（一瞬ゲームが見えるのを防ぐ） */
  var cover = document.createElement('style');
  cover.id = 'gate-cover';
  cover.textContent = 'html{visibility:hidden!important}';
  (document.head || document.documentElement).appendChild(cover);

  function stored() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function store(v) {
    try { localStorage.setItem(STORE_KEY, v); } catch (e) { /* 保存できなくても今回だけ通す */ }
  }

  /* ハッシュから k パラメータを取り出す。他のハッシュ用途（部屋コード等）は残す */
  function keyFromHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h) return null;
    var parts = h.split('&');
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf('=');
      if (eq > 0 && parts[i].slice(0, eq) === 'k') {
        try { return decodeURIComponent(parts[i].slice(eq + 1)); }
        catch (e) { return parts[i].slice(eq + 1); }
      }
    }
    return null;
  }
  function removeKeyFromHash() {
    var h = location.hash.replace(/^#/, '');
    var rest = h.split('&').filter(function (p) {
      var eq = p.indexOf('=');
      return !(eq > 0 && p.slice(0, eq) === 'k');
    }).join('&');
    try {
      history.replaceState(null, '', location.pathname + location.search + (rest ? '#' + rest : ''));
    } catch (e) { /* file:// 等では失敗することがある */ }
  }

  function sha256Hex(text) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve(null);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    }).catch(function () { return null; });
  }

  var gated = false;
  function unlock() {
    gated = false;
    if (cover.parentNode) cover.parentNode.removeChild(cover);
    var ov = document.getElementById('gate-overlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    document.documentElement.style.overflow = '';
  }

  function showGate() {
    gated = true;
    document.documentElement.style.overflow = 'hidden';
    var build = function () {
      if (!gated || document.getElementById('gate-overlay')) return;
      var ov = document.createElement('div');
      ov.id = 'gate-overlay';
      ov.setAttribute('role', 'alertdialog');
      ov.setAttribute('aria-label', '招待リンクから開いてください');
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;visibility:visible;' +
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;' +
        'padding:24px;box-sizing:border-box;text-align:center;' +
        'background:linear-gradient(180deg,#5b3a8e 0%,#a04a7c 45%,#e0705f 78%,#f59a5c 100%);' +
        'font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif';
      ov.innerHTML =
        '<div style="font-weight:800;line-height:1.15;letter-spacing:.04em">' +
          '<div style="color:#fff;font-size:clamp(34px,8vw,56px);text-shadow:0 3px 0 rgba(0,0,0,.25)">みんなで</div>' +
          '<div style="color:#ffd23f;font-size:clamp(34px,8vw,56px);text-shadow:0 3px 0 rgba(0,0,0,.25)">あそび</div>' +
        '</div>' +
        '<div style="background:#fff7e6;color:#222;border:3px solid #222;border-radius:18px;' +
          'box-shadow:0 8px 0 rgba(0,0,0,.3);padding:26px 30px;max-width:min(440px,92vw)">' +
          '<div style="font-size:20px;font-weight:800;margin-bottom:10px">招待リンクから開いてください</div>' +
          '<div style="font-size:14px;line-height:1.7;color:#444">' +
            'このゲームは、招待リンクを持っている人だけが遊べます。' +
            'リンクを送ってくれた人に、もう一度送ってもらってね。</div>' +
        '</div>';
      document.body.appendChild(ov);
    };
    if (document.body) build();
    else document.addEventListener('DOMContentLoaded', build);
  }

  /* ゲート中はキー操作で裏のゲームを触れないようにする */
  document.addEventListener('keydown', function (e) {
    if (gated) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  function check() {
    var candidate = keyFromHash();
    if (candidate !== null) {
      sha256Hex(candidate).then(function (hex) {
        if (hex === DIGEST) {
          store(DIGEST);
          removeKeyFromHash();
          unlock();
        } else {
          showGate();
        }
      });
      return;
    }
    if (stored() === DIGEST) unlock();
    else showGate();
  }

  /* ゲート表示中に招待リンクのハッシュを貼られた場合にも対応 */
  window.addEventListener('hashchange', function () {
    if (gated && keyFromHash() !== null) check();
  });

  check();
})();
