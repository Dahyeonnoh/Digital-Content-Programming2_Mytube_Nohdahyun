/* =========================================================
   MyTube 메인 스크립트
   ---------------------------------------------------------
   [핵심 구조]
   1) state     : 모든 데이터(영상, 채널, 댓글)를 메모리(변수)에만 보관
                  → 서버가 없으므로 새로고침하면 처음 상태로 초기화된다
   2) router    : 주소의 # 뒷부분(#/, #/watch/3, #/upload)을 보고
                  알맞은 화면을 그린다 (한 페이지 안에서 화면만 교체 = SPA)
   3) render*() : 각 화면(홈 / 시청 / 업로드)을 HTML로 만들어 #app 에 넣는다
   ========================================================= */
(function () {
  "use strict";

  /* ---------------------------------------------
     0. 상태(데이터) 준비
     --------------------------------------------- */
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();

  const state = {
    videos: [],          // 영상 목록 (최신순)
    channels: {},        // 채널명 → { subs, subscribed }
    nextId: 1,
    category: "전체",     // 홈 화면 카테고리 칩
    heroClosed: false,   // 환영 배너 닫음 여부
    commenterName: "",   // 마지막으로 쓴 댓글 이름 기억
    uploadedCount: 0     // 사용자가 직접 올린 영상 수
  };

  // 샘플 채널 등록
  Object.entries(window.MYTUBE_CHANNELS).forEach(([name, ch]) => {
    state.channels[name] = { subs: ch.subs, subscribed: false };
  });

  // 샘플 영상 등록
  window.MYTUBE_SAMPLES.forEach((s) => {
    const createdAt = new Date(s.uploadedAt).getTime();
    state.videos.push({
      id: state.nextId++,
      title: s.title,
      description: s.description,
      channel: s.channel,
      category: s.category,
      src: s.src,
      thumb: s.thumb,
      duration: s.duration,
      views: s.views,
      likes: s.likes,
      liked: false,
      disliked: false,
      createdAt,
      isNew: false,
      comments: s.comments.map((c) => ({
        name: c.name, text: c.text,
        likes: c.likes, dislikes: c.dislikes || 0, liked: false, disliked: false,
        createdAt: Math.min(now, createdAt + c.daysAfter * DAY)
      })).sort((a, b) => b.createdAt - a.createdAt)
    });
  });
  // 최신순 정렬
  state.videos.sort((a, b) => b.createdAt - a.createdAt);

  // 쇼츠 등록 (일반 영상과 따로 관리)
  state.shorts = [];
  state.nextShortId = 1;
  state.shortsMuted = false;
  window.MYTUBE_SHORTS.forEach((s) => {
    const createdAt = new Date(s.uploadedAt).getTime();
    state.shorts.push({
      id: state.nextShortId++,
      title: s.title,
      channel: s.channel,
      categories: s.categories || [],
      src: s.src,
      thumb: s.thumb,
      views: s.views,
      likes: s.likes,
      liked: false,
      createdAt,
      isNew: false,
      comments: s.comments.map((c) => ({
        name: c.name, text: c.text,
        likes: c.likes, dislikes: c.dislikes || 0, liked: false, disliked: false,
        createdAt: Math.min(now, createdAt + c.daysAfter * DAY)
      })).sort((a, b) => b.likes - a.likes) // 쇼츠 댓글은 인기순
    });
  });
  state.shorts.sort((a, b) => b.createdAt - a.createdAt);

  /* ---------------------------------------------
     1. 자주 쓰는 도우미 함수
     --------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const app = $("#app");

  // 사용자가 입력한 글을 HTML로 넣을 때 태그가 실행되지 않도록 바꿔준다 (보안)
  function esc(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  // 12345 → "1.2만", 3104 → "3.1천" (유튜브 한국어 표기 방식)
  function shortCount(n) {
    if (n < 1000) return String(n);
    if (n < 10000) return trim1(n / 1000) + "천";
    if (n < 100000) return trim1(n / 10000) + "만";
    if (n < 100000000) return Math.floor(n / 10000) + "만";
    return trim1(n / 100000000) + "억";
  }
  function trim1(x) { return (Math.floor(x * 10) / 10).toFixed(1).replace(/\.0$/, ""); }

  function timeAgo(ts) {
    const sec = Math.floor((Date.now() - ts) / 1000);
    if (sec < 60) return "방금 전";
    const min = Math.floor(sec / 60); if (min < 60) return min + "분 전";
    const hr = Math.floor(min / 60); if (hr < 24) return hr + "시간 전";
    const day = Math.floor(hr / 24); if (day < 7) return day + "일 전";
    if (day < 30) return Math.floor(day / 7) + "주 전";
    if (day < 365) return Math.floor(day / 30) + "개월 전";
    return Math.floor(day / 365) + "년 전";
  }

  function fullDate(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  }

  // 초 → "0:06", "1:02:03"
  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const ss = String(s).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }

  function fmtSize(bytes) {
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + "KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + "MB";
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + "GB";
  }

  // 이름 → 항상 같은 색의 동그란 프로필 (이름 글자로 색을 계산)
  function avatar(name, size = "") {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
    const first = esc([...name.trim()][0] || "?");
    return `<span class="avatar ${size}" style="background:hsl(${h} 65% 48%)">${first}</span>`;
  }

  function getVideo(id) { return state.videos.find((v) => v.id === id); }

  function ensureChannel(name) {
    if (!state.channels[name]) state.channels[name] = { subs: 0, subscribed: false };
    return state.channels[name];
  }

  // 아래쪽에 잠깐 떴다 사라지는 알림
  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    $("#toastWrap").appendChild(el);
    setTimeout(() => el.classList.add("out"), 2200);
    setTimeout(() => el.remove(), 2500);
  }

  // 아이콘(SVG) 모음
  const ICON = {
    like: '<svg viewBox="0 0 24 24"><path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3zm0 0 4.2-7.4a1.9 1.9 0 0 1 3.5 1.3L13.8 9H19a2 2 0 0 1 2 2.3l-1.3 8A2 2 0 0 1 17.7 21H7"/></svg>',
    // 싫어요 아이콘: 엄지를 SVG 내부에서 뒤집는다.
    // (svg 자체에 transform을 주면 튀는 애니메이션이 transform을 덮어써서 잠깐 엄지가 위로 보이는 문제가 있었음)
    dislike: '<svg viewBox="0 0 24 24"><g transform="rotate(180 12 12)"><path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3zm0 0 4.2-7.4a1.9 1.9 0 0 1 3.5 1.3L13.8 9H19a2 2 0 0 1 2 2.3l-1.3 8A2 2 0 0 1 17.7 21H7"/></g></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    upload: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    shorts: '<svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 9.5v5l4-2.5z" fill="currentColor"/></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.7A8.5 8.5 0 1 1 21 11.5z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor"/></svg>',
    volume: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m16 9.5 5 5M21 9.5l-5 5"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>'
  };

  /* ---------------------------------------------
     2. 라우터 : 주소(#...)에 따라 화면 전환
     --------------------------------------------- */
  function parseHash() {
    const raw = location.hash.slice(1) || "/";
    const [path, query = ""] = raw.split("?");
    const params = new URLSearchParams(query);
    return { path, params };
  }

  function router() {
    stopPreview();
    leaveShorts();
    const { path, params } = parseHash();
    document.body.classList.remove("side-open", "on-watch", "on-shorts");

    const watchMatch = path.match(/^\/watch\/(\d+)$/);
    const shortsMatch = path.match(/^\/shorts(?:\/(\d+))?$/);
    if (watchMatch) {
      renderWatch(Number(watchMatch[1]));
    } else if (shortsMatch) {
      renderShorts(shortsMatch[1] ? Number(shortsMatch[1]) : null);
    } else if (path === "/upload") {
      renderUpload();
    } else {
      renderHome(params.get("q") || "");
    }

    // 사이드바 현재 위치 표시
    const nav = path === "/upload" ? "upload" : path === "/" ? "home" : shortsMatch ? "shorts" : "";
    $$(".side-item").forEach((a) => a.classList.toggle("active", a.dataset.nav === nav));
    window.scrollTo(0, 0);
  }

  /* ---------------------------------------------
     3. 홈 화면
     --------------------------------------------- */
  function cardHTML(v) {
    return `
      <a class="card" href="#/watch/${v.id}" data-id="${v.id}">
        <div class="thumb">
          <img src="${esc(v.thumb)}" alt="" loading="lazy">
          ${v.isNew ? '<span class="badge-new">NEW</span>' : ""}
          <span class="dur">${fmtDuration(v.duration)}</span>
        </div>
        <div class="meta">
          ${avatar(v.channel)}
          <div class="meta-text">
            <h3 class="title" title="${esc(v.title)}">${esc(v.title)}</h3>
            <div class="sub sub-ch">${esc(v.channel)}</div>
            <div class="sub">조회수 ${shortCount(v.views)}회 · ${timeAgo(v.createdAt)}</div>
          </div>
        </div>
      </a>`;
  }

  function renderHome(query) {
    $("#searchInput").value = query;
    updateClearBtn();
    const q = query.trim().toLowerCase();
    let html = "";

    if (q) {
      // 검색 결과: 제목 / 설명 / 채널명에서 찾는다
      const result = state.videos.filter((v) =>
        (v.title + " " + v.description + " " + v.channel).toLowerCase().includes(q));
      const total = result.length + state.shorts.filter((s) =>
        (s.title + " " + s.channel).toLowerCase().includes(q)).length;
      html += `<div class="section-head"><h2>'${esc(query)}' 검색 결과</h2><span>${total}개</span></div>`;
      const shortResult = state.shorts.filter((s) =>
        (s.title + " " + s.channel).toLowerCase().includes(q));
      html += result.length ? `<div class="grid">${result.map(cardHTML).join("")}</div>` : "";
      html += shortResult.length ? shelfHTML(shortResult) : "";
      html += (result.length || shortResult.length) ? ""
        : `<div class="empty"><div class="big">🔍</div><h3>검색 결과가 없어요</h3>
             <p>다른 검색어를 입력하거나 새 영상을 올려보세요.</p>
             <a class="btn-red" href="#/">홈으로</a></div>`;
      app.innerHTML = html;
      bindCards();
      return;
    }

    if (!state.heroClosed) {
      html += `
        <section class="hero">
          <svg class="hero-art" viewBox="0 0 40 32"><rect x="2" y="8" width="36" height="23" rx="8" fill="#fff" stroke="none"/><path d="M16.5 14v11l9-5.5z" fill="#ff0033" stroke="none"/></svg>
          <div>
            <h1>MyTube에 오신 걸 환영해요 👋</h1>
            <p>나만의 영상을 올리고 바로 재생해 보세요. 이 페이지는 시연용이라 새로고침하면 처음 상태로 돌아가요.</p>
          </div>
          <a class="hero-cta" href="#/upload">${ICON.upload} 첫 영상 올리기</a>
          <button class="hero-close" id="heroClose" aria-label="배너 닫기">${ICON.close}</button>
        </section>`;
    }

    // 일반 영상과 쇼츠 중 하나라도 있는 카테고리만 칩으로 보여준다
    const all = [...state.videos, ...state.shorts];
    const cats = ["전체", ...window.MYTUBE_CATEGORIES.filter((c) =>
      all.some((item) => hasCat(item, c)))];
    if (!cats.includes(state.category)) state.category = "전체";
    html += `<div class="chips">${cats.map((c) =>
      `<button class="chip ${c === state.category ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;

    // 선택한 카테고리로 일반 영상과 쇼츠를 같이 거른다
    const list = state.videos.filter((v) => hasCat(v, state.category));
    const shortList = state.shorts.filter((s) => hasCat(s, state.category));

    if (list.length) {
      html += `<div class="grid">${list.map(cardHTML).join("")}</div>`;
    } else if (!shortList.length) {
      html += `<div class="empty"><div class="big">📺</div><h3>아직 영상이 없어요</h3>
           <p>첫 번째 영상을 올려보세요!</p><a class="btn-red" href="#/upload">업로드하기</a></div>`;
    }

    // 영상 목록 아래에 쇼츠 칸
    if (shortList.length) html += shelfHTML(shortList);

    app.innerHTML = html;

    const close = $("#heroClose");
    if (close) close.onclick = () => { state.heroClosed = true; $(".hero").remove(); };
    $$(".chip").forEach((chip) => chip.onclick = () => {
      state.category = chip.dataset.cat;
      renderHome("");
    });
    bindCards();
  }

  // 카테고리 확인: 일반 영상은 category 1개, 쇼츠는 categories 여러 개를 가질 수 있다
  function hasCat(item, cat) {
    if (cat === "전체") return true;
    const list = item.categories || [item.category];
    return list.includes(cat);
  }

  // 홈 화면의 쇼츠 칸 (세로 카드)
  function shelfHTML(list) {
    return `
      <section class="shelf">
        <div class="shelf-head"><span class="shelf-icon">${ICON.shorts}</span><h2>쇼츠</h2></div>
        <div class="shelf-row">
          ${list.map((s) => `
            <a class="s-card" href="#/shorts/${s.id}">
              <div class="s-thumb">
                <img src="${esc(s.thumb)}" alt="" loading="lazy">
                ${s.isNew ? '<span class="badge-new">NEW</span>' : ""}
              </div>
              <h3 class="title">${esc(s.title)}</h3>
              <div class="sub">조회수 ${shortCount(s.views)}회</div>
            </a>`).join("")}
        </div>
      </section>`;
  }

  /* 썸네일에 마우스를 올리면 잠시 뒤 영상 미리보기 재생 */
  let previewTimer = null, previewEl = null;
  function bindCards() {
    $$(".card .thumb, .mini .thumb").forEach((thumb) => {
      const card = thumb.closest("[data-id]");
      thumb.addEventListener("mouseenter", () => {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(() => startPreview(thumb, Number(card.dataset.id)), 450);
      });
      thumb.addEventListener("mouseleave", stopPreview);
    });
  }
  function startPreview(thumb, id) {
    stopPreview();
    const v = getVideo(id);
    if (!v) return;
    const vid = document.createElement("video");
    vid.src = v.src;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    const bar = document.createElement("div");
    bar.className = "preview-bar";
    vid.addEventListener("timeupdate", () => {
      bar.style.width = (vid.currentTime / (vid.duration || 1)) * 100 + "%";
    });
    thumb.append(vid, bar);
    vid.play().catch(() => {});
    previewEl = [vid, bar];
  }
  function stopPreview() {
    clearTimeout(previewTimer);
    if (previewEl) { previewEl.forEach((el) => { if (el.pause) el.pause(); el.remove(); }); previewEl = null; }
  }

  /* ---------------------------------------------
     4. 시청 화면
     --------------------------------------------- */
  function renderWatch(id) {
    const v = getVideo(id);
    if (!v) {
      app.innerHTML = `<div class="empty"><div class="big">😢</div><h3>영상을 찾을 수 없어요</h3>
        <p>새로고침하면 직접 올린 영상은 사라져요.</p><a class="btn-red" href="#/">홈으로</a></div>`;
      return;
    }
    document.body.classList.add("on-watch");

    v.views += 1;          // 시청 페이지에 들어올 때마다 조회수 +1
    v.isNew = false;
    const ch = ensureChannel(v.channel);
    const others = state.videos.filter((o) => o.id !== v.id);

    app.innerHTML = `
      <div class="watch">
        <div class="primary">
          <div class="player">
            <video id="player" src="${esc(v.src)}" poster="${esc(v.thumb)}" controls autoplay playsinline></video>
          </div>
          <h1 class="w-title">${esc(v.title)}</h1>
          <div class="w-row">
            <div class="owner">
              ${avatar(v.channel, "lg")}
              <div>
                <div class="ch-name">${esc(v.channel)}</div>
                <div class="ch-subs" id="subCount">구독자 ${shortCount(ch.subs)}명</div>
              </div>
              <button class="sub-btn ${ch.subscribed ? "on" : ""}" id="subBtn">${ICON.bell}<span>${ch.subscribed ? "구독중" : "구독"}</span></button>
            </div>
            <div class="actions">
              <div class="like-pill">
                <button class="like-btn ${v.liked ? "on" : ""}" id="likeBtn" aria-label="좋아요">${ICON.like}<span id="likeCount">${shortCount(v.likes)}</span></button>
                <span class="sep"></span>
                <button class="dislike-btn ${v.disliked ? "on" : ""}" id="dislikeBtn" aria-label="싫어요">${ICON.dislike}</button>
              </div>
            </div>
          </div>

          <div class="desc-box" id="descBox">
            <div class="desc-meta">조회수 ${v.views.toLocaleString("ko-KR")}회 · ${fullDate(v.createdAt)} <span style="color:#065fd4">#${esc(v.category)}</span></div>
            <div class="desc-text">${esc(v.description || "설명이 없습니다.")}</div>
            <button class="desc-more" id="descMore">더보기</button>
          </div>

          <section class="comments">
            <h2 id="cTitle">댓글 ${v.comments.length}개</h2>
            <form class="c-form" id="cForm">
              ${avatar(state.commenterName || "나", "lg")}
              <div class="c-fields">
                <input class="c-name" id="cName" maxlength="20" placeholder="이름 (선택)" value="${esc(state.commenterName)}">
                <textarea class="c-input" id="cInput" rows="1" maxlength="500" placeholder="댓글 추가..."></textarea>
                <div class="c-actions">
                  <button type="button" class="btn-ghost" id="cCancel">취소</button>
                  <button class="btn-primary" id="cSubmit" disabled>댓글</button>
                </div>
              </div>
            </form>
            <ul class="c-list" id="cList">${v.comments.map(commentHTML).join("")}</ul>
          </section>
        </div>

        <aside class="secondary">
          <h3>다른 영상</h3>
          ${others.length ? others.map(miniHTML).join("") : '<p class="sub">다른 영상이 없어요. 새 영상을 올려보세요!</p>'}
        </aside>
      </div>`;

    const player = $("#player");
    player.play().catch(() => {}); // 자동재생이 막힌 브라우저면 그냥 재생 버튼을 누르면 된다

    bindWatchActions(v, ch);
    bindComments(v);
    bindCards();
  }

  function miniHTML(o) {
    return `
      <a class="mini" href="#/watch/${o.id}" data-id="${o.id}">
        <div class="thumb">
          <img src="${esc(o.thumb)}" alt="" loading="lazy">
          <span class="dur">${fmtDuration(o.duration)}</span>
        </div>
        <div class="meta-text">
          <h4 class="title">${esc(o.title)}</h4>
          <div class="sub">${esc(o.channel)}</div>
          <div class="sub">조회수 ${shortCount(o.views)}회 · ${timeAgo(o.createdAt)}</div>
        </div>
      </a>`;
  }

  function commentHTML(c, i) {
    return `
      <li class="c-item" data-i="${i}">
        ${avatar(c.name, "lg")}
        <div>
          <div class="c-head"><b>@${esc(c.name)}</b><span>${timeAgo(c.createdAt)}</span></div>
          <div class="c-body">${esc(c.text)}</div>
          <div class="c-acts">
            <button class="c-like ${c.liked ? "on" : ""}" data-i="${i}" aria-label="댓글 좋아요">${ICON.like}<span>${c.likes ? shortCount(c.likes) : ""}</span></button>
            <button class="c-dislike ${c.disliked ? "on" : ""}" data-i="${i}" aria-label="댓글 싫어요">${ICON.dislike}</button>
          </div>
        </div>
      </li>`;
  }

  // 좋아요 / 싫어요 / 구독 / 설명 더보기 (실제 저장 목록은 없고 화면 인터랙션만)
  function bindWatchActions(v, ch) {
    const likeBtn = $("#likeBtn"), dislikeBtn = $("#dislikeBtn");

    function refreshLike() {
      likeBtn.classList.toggle("on", v.liked);
      dislikeBtn.classList.toggle("on", v.disliked);
      $("#likeCount").textContent = shortCount(v.likes);
    }

    likeBtn.onclick = () => {
      v.liked = !v.liked;
      v.likes += v.liked ? 1 : -1;
      if (v.liked && v.disliked) v.disliked = false;
      refreshLike();
      if (v.liked) { bounce(likeBtn); burst(likeBtn); toast("이 동영상이 좋아요 👍"); }
      else toast("좋아요를 취소했어요");
    };
    dislikeBtn.onclick = () => {
      v.disliked = !v.disliked;
      if (v.disliked && v.liked) { v.liked = false; v.likes -= 1; }
      refreshLike();
      if (v.disliked) { bounce(dislikeBtn); toast("의견을 보내주셔서 감사합니다"); }
    };

    const subBtn = $("#subBtn");
    subBtn.onclick = () => {
      ch.subscribed = !ch.subscribed;
      ch.subs += ch.subscribed ? 1 : -1;
      subBtn.classList.toggle("on", ch.subscribed);
      subBtn.querySelector("span").textContent = ch.subscribed ? "구독중" : "구독";
      $("#subCount").textContent = `구독자 ${shortCount(ch.subs)}명`;
      toast(ch.subscribed ? `'${v.channel}' 채널을 구독했어요 🔔` : "구독을 취소했어요");
    };

    const box = $("#descBox"), more = $("#descMore");
    box.onclick = (e) => {
      if (box.classList.contains("open") && e.target !== more) return;
      box.classList.toggle("open");
      more.textContent = box.classList.contains("open") ? "간략히" : "더보기";
      e.stopPropagation();
    };
  }

  function bounce(btn) {
    btn.classList.remove("pop");
    void btn.offsetWidth; // 애니메이션을 다시 시작하기 위한 트릭
    btn.classList.add("pop");
  }

  // 좋아요를 누르면 작은 점들이 터지는 효과
  function burst(btn) {
    for (let i = 0; i < 10; i++) {
      const p = document.createElement("span");
      p.className = "particle";
      const angle = (Math.PI * 2 * i) / 10;
      p.style.setProperty("--dx", Math.cos(angle) * 26 + "px");
      p.style.setProperty("--dy", Math.sin(angle) * 26 + "px");
      p.style.background = i % 2 ? "#ff0033" : "#ff9a3d";
      btn.appendChild(p);
      setTimeout(() => p.remove(), 650);
    }
  }

  // 댓글 작성 / 댓글 좋아요
  function bindComments(v) {
    const form = $("#cForm"), input = $("#cInput"), nameInput = $("#cName"), submit = $("#cSubmit");

    input.addEventListener("focus", () => form.classList.add("focus"));
    nameInput.addEventListener("focus", () => form.classList.add("focus"));
    input.addEventListener("input", () => {
      submit.disabled = !input.value.trim();
      input.style.height = "auto";
      input.style.height = input.scrollHeight + "px"; // 줄 수에 맞게 칸이 늘어남
    });
    $("#cCancel").onclick = () => {
      input.value = "";
      input.style.height = "auto";
      submit.disabled = true;
      form.classList.remove("focus");
    };

    form.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      const name = nameInput.value.trim() || "익명";
      state.commenterName = nameInput.value.trim();
      v.comments.unshift({ name, text, likes: 0, dislikes: 0, liked: false, disliked: false, createdAt: Date.now() });

      $("#cList").innerHTML = v.comments.map(commentHTML).join("");
      $("#cList .c-item").classList.add("new");
      $("#cTitle").textContent = `댓글 ${v.comments.length}개`;
      // 입력칸 왼쪽 프로필도 방금 쓴 이름으로
      form.querySelector(".avatar").outerHTML = avatar(name, "lg");
      input.value = "";
      input.style.height = "auto";
      submit.disabled = true;
      toast("댓글을 남겼어요 💬");
    };

    $("#cList").onclick = (e) => voteComment(e, v.comments);
  }

  // 댓글 좋아요 / 싫어요 (둘 중 하나만 켜질 수 있음)
  // 일반 동영상 댓글과 쇼츠 댓글이 같이 사용한다.
  function voteComment(e, comments) {
      const btn = e.target.closest(".c-like, .c-dislike");
      if (!btn) return;
      const c = comments[Number(btn.dataset.i)];
      const isLike = btn.classList.contains("c-like");

      if (isLike) {
        c.liked = !c.liked;
        c.likes += c.liked ? 1 : -1;
        if (c.liked && c.disliked) c.disliked = false;
      } else {
        c.disliked = !c.disliked;
        if (c.disliked && c.liked) { c.liked = false; c.likes -= 1; }
      }

      const acts = btn.closest(".c-acts");
      const likeBtn = $(".c-like", acts), dislikeBtn = $(".c-dislike", acts);
      likeBtn.classList.toggle("on", c.liked);
      dislikeBtn.classList.toggle("on", c.disliked);
      likeBtn.querySelector("span").textContent = c.likes ? shortCount(c.likes) : "";
      if ((isLike && c.liked) || (!isLike && c.disliked)) bounce(btn);
  }

  /* ---------------------------------------------
     4-2. 쇼츠 화면
     - 세로 영상을 위아래로 넘기며 보는 화면
     - 화면에 보이는 영상만 재생 (IntersectionObserver)
     - 하트(좋아요), 두 번 클릭하면 하트, 댓글 창
     --------------------------------------------- */
  let shortsObserver = null;
  let activeShort = null;

  function leaveShorts() {
    if (shortsObserver) { shortsObserver.disconnect(); shortsObserver = null; }
    activeShort = null;
    const panel = $("#sPanel");
    if (panel) panel.remove();
    document.body.classList.remove("s-panel-open");
  }

  function getShort(id) { return state.shorts.find((s) => s.id === id); }

  function renderShorts(id) {
    if (!state.shorts.length) {
      app.innerHTML = `<div class="empty"><div class="big">📱</div><h3>아직 쇼츠가 없어요</h3>
        <p>세로 영상을 올리면 쇼츠로 볼 수 있어요.</p><a class="btn-red" href="#/upload">업로드하기</a></div>`;
      return;
    }
    document.body.classList.add("on-shorts");
    const start = getShort(id) || state.shorts[0];

    app.innerHTML = `
      <div class="shorts-feed" id="shortsFeed">
        ${state.shorts.map(shortHTML).join("")}
      </div>
      <div class="shorts-nav">
        <button class="s-nav-btn" id="sPrev" aria-label="이전 쇼츠">${ICON.up}</button>
        <button class="s-nav-btn" id="sNext" aria-label="다음 쇼츠">${ICON.down}</button>
      </div>`;

    // 댓글 창은 화면 오른쪽에 하나만 둔다
    const panel = document.createElement("aside");
    panel.className = "s-panel";
    panel.id = "sPanel";
    document.body.appendChild(panel);

    const feed = $("#shortsFeed");
    const startEl = $(`.short[data-id="${start.id}"]`, feed);
    feed.scrollTop = startEl.offsetTop;

    // 화면 가운데에 60% 이상 보이는 쇼츠를 '지금 보는 쇼츠'로 정한다
    shortsObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && en.intersectionRatio >= 0.6) activateShort(en.target);
      });
    }, { root: feed, threshold: [0.6] });
    $$(".short", feed).forEach((el) => shortsObserver.observe(el));

    bindShorts(feed);
  }

  function shortHTML(s) {
    const ch = ensureChannel(s.channel);
    return `
      <section class="short" data-id="${s.id}">
        <div class="short-stage">
          <div class="short-video">
            <video src="${esc(s.src)}" poster="${esc(s.thumb)}" loop playsinline preload="metadata"></video>
            <div class="short-top">
              <button class="s-round s-play" aria-label="재생/일시정지">${ICON.pause}</button>
              <button class="s-round s-mute" aria-label="소리 켜기/끄기">${state.shortsMuted ? ICON.mute : ICON.volume}</button>
            </div>
            <div class="short-flash"></div>
            <div class="short-info">
              <div class="s-owner">
                ${avatar(s.channel, "sm")}
                <b>@${esc(s.channel)}</b>
                <button class="s-sub ${ch.subscribed ? "on" : ""}">${ch.subscribed ? "구독중" : "구독"}</button>
              </div>
              <div class="s-title">${esc(s.title)}</div>
            </div>
            <div class="s-progress"><div></div></div>
          </div>
          <div class="short-actions">
            <button class="s-act s-like ${s.liked ? "on" : ""}" aria-label="좋아요">
              <span class="s-ico">${ICON.heart}</span><span class="s-num">${shortCount(s.likes)}</span>
            </button>
            <button class="s-act s-cmt" aria-label="댓글">
              <span class="s-ico">${ICON.comment}</span><span class="s-num">${shortCount(s.comments.length)}</span>
            </button>
          </div>
        </div>
      </section>`;
  }

  // 새 쇼츠가 화면에 들어왔을 때: 그것만 처음부터 재생하고 나머지는 멈춤
  function activateShort(el) {
    if (activeShort === el) return;
    activeShort = el;
    const s = getShort(Number(el.dataset.id));
    s.views += 1;
    s.isNew = false;
    history.replaceState(null, "", "#/shorts/" + s.id); // 주소만 바꾸고 화면은 다시 그리지 않음

    $$(".short video").forEach((v) => { if (v !== $("video", el)) v.pause(); });
    const vid = $("video", el);
    vid.currentTime = 0;
    vid.muted = state.shortsMuted;
    vid.play().catch(() => {
      // 소리가 있는 자동재생을 브라우저가 막으면 음소거로 재생
      state.shortsMuted = true;
      vid.muted = true;
      $$(".s-mute").forEach((b) => b.innerHTML = ICON.mute);
      vid.play().catch(() => {});
    });
    setPlayIcon(el, false);

    const panel = $("#sPanel");
    if (panel && panel.classList.contains("open")) openComments(s); // 댓글 창이 열려 있으면 내용 교체
  }

  function setPlayIcon(el, paused) {
    $(".s-play", el).innerHTML = paused ? ICON.play : ICON.pause;
  }

  function bindShorts(feed) {
    // 시간 진행 막대
    $$(".short video", feed).forEach((vid) => {
      vid.addEventListener("timeupdate", () => {
        const bar = vid.parentElement.querySelector(".s-progress div");
        bar.style.width = (vid.currentTime / (vid.duration || 1)) * 100 + "%";
      });
    });

    let clickTimer = null;
    feed.addEventListener("click", (e) => {
      const el = e.target.closest(".short");
      if (!el) return;
      const s = getShort(Number(el.dataset.id));
      const vid = $("video", el);

      if (e.target.closest(".s-play")) return togglePlay(el, vid);
      if (e.target.closest(".s-mute")) {
        state.shortsMuted = !state.shortsMuted;
        $$(".short video", feed).forEach((v) => v.muted = state.shortsMuted);
        $$(".s-mute", feed).forEach((b) => b.innerHTML = state.shortsMuted ? ICON.mute : ICON.volume);
        return;
      }
      if (e.target.closest(".s-like")) return likeShort(el, s, false);
      if (e.target.closest(".s-cmt")) return openComments(s);
      if (e.target.closest(".s-sub")) return subscribeShort(s);

      // 영상 부분을 한 번 클릭 → 재생/일시정지, 두 번 클릭 → 하트
      if (e.target.closest(".short-video")) {
        if (e.detail === 2) {
          clearTimeout(clickTimer);
          likeShort(el, s, true);
          bigHeart(el, e);
        } else if (e.detail === 1) {
          clickTimer = setTimeout(() => togglePlay(el, vid), 230);
        }
      }
    });

    $("#sPrev").onclick = () => moveShort(-1);
    $("#sNext").onclick = () => moveShort(1);
  }

  function togglePlay(el, vid) {
    if (vid.paused) { vid.play().catch(() => {}); flash(el, ICON.play); }
    else { vid.pause(); flash(el, ICON.pause); }
    setPlayIcon(el, vid.paused);
  }

  // 가운데에 재생/정지 아이콘이 잠깐 떴다 사라짐
  function flash(el, icon) {
    const f = $(".short-flash", el);
    f.innerHTML = icon;
    f.classList.remove("show");
    void f.offsetWidth;
    f.classList.add("show");
  }

  function moveShort(dir) {
    const list = $$(".short");
    const i = list.indexOf(activeShort);
    const next = list[Math.min(list.length - 1, Math.max(0, i + dir))];
    if (next) $("#shortsFeed").scrollTo({ top: next.offsetTop, behavior: "smooth" });
  }

  // 하트: 버튼은 켜기/끄기, 두 번 클릭은 켜기만 (유튜브와 같은 방식)
  function likeShort(el, s, onlyOn) {
    if (onlyOn && s.liked) return;
    s.liked = !s.liked;
    s.likes += s.liked ? 1 : -1;
    const btn = $(".s-like", el);
    btn.classList.toggle("on", s.liked);
    $(".s-num", btn).textContent = shortCount(s.likes);
    if (s.liked) { bounce(btn); burst($(".s-ico", btn)); }
  }

  function bigHeart(el, e) {
    const box = $(".short-video", el);
    const r = box.getBoundingClientRect();
    const h = document.createElement("div");
    h.className = "big-heart";
    h.innerHTML = ICON.heart;
    h.style.left = (e.clientX - r.left) + "px";
    h.style.top = (e.clientY - r.top) + "px";
    h.style.setProperty("--rot", (Math.random() * 30 - 15) + "deg");
    box.appendChild(h);
    setTimeout(() => h.remove(), 900);
  }

  function subscribeShort(s) {
    const ch = ensureChannel(s.channel);
    ch.subscribed = !ch.subscribed;
    ch.subs += ch.subscribed ? 1 : -1;
    // 같은 채널의 쇼츠 버튼은 모두 같이 바뀐다
    $$(".short").forEach((el) => {
      const other = getShort(Number(el.dataset.id));
      if (other.channel !== s.channel) return;
      const b = $(".s-sub", el);
      b.classList.toggle("on", ch.subscribed);
      b.textContent = ch.subscribed ? "구독중" : "구독";
    });
    toast(ch.subscribed ? `'${s.channel}' 채널을 구독했어요 🔔` : "구독을 취소했어요");
  }

  // 댓글 창
  function openComments(s) {
    const panel = $("#sPanel");
    panel.innerHTML = `
      <div class="sp-head">
        <h3>댓글 <span>${s.comments.length}</span></h3>
        <button class="icon-btn" id="spClose" aria-label="댓글 닫기">${ICON.close}</button>
      </div>
      <ul class="sp-list" id="spList">
        ${s.comments.length ? s.comments.map(shortCommentHTML).join("") : '<li class="sp-empty">첫 댓글을 남겨보세요 💬</li>'}
      </ul>
      <form class="sp-form" id="spForm">
        ${avatar(state.commenterName || "나", "sm")}
        <div class="sp-fields">
          <input id="spName" maxlength="20" placeholder="이름 (선택)" value="${esc(state.commenterName)}">
          <div class="sp-row">
            <input id="spInput" maxlength="300" placeholder="댓글 추가..." autocomplete="off">
            <button class="btn-primary" id="spSubmit" disabled>등록</button>
          </div>
        </div>
      </form>`;
    panel.classList.add("open");
    document.body.classList.add("s-panel-open");

    $("#spClose").onclick = closeComments;
    const input = $("#spInput"), submit = $("#spSubmit");
    input.oninput = () => submit.disabled = !input.value.trim();

    $("#spForm").onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      const name = $("#spName").value.trim() || "익명";
      state.commenterName = $("#spName").value.trim();
      s.comments.unshift({ name, text, likes: 0, dislikes: 0, liked: false, disliked: false, createdAt: Date.now() });
      openComments(s);
      $("#spList .sp-item").classList.add("new");
      // 쇼츠 오른쪽 댓글 수도 갱신
      const el = $(`.short[data-id="${s.id}"]`);
      if (el) $(".s-cmt .s-num", el).textContent = shortCount(s.comments.length);
      toast("댓글을 남겼어요 💬");
    };

    // 댓글 좋아요 / 싫어요 (일반 동영상 댓글과 같은 방식)
    $("#spList").onclick = (e) => voteComment(e, s.comments);
  }

  function shortCommentHTML(c, i) {
    return `
      <li class="sp-item">
        ${avatar(c.name, "sm")}
        <div class="sp-body">
          <div class="c-head"><b>@${esc(c.name)}</b><span>${timeAgo(c.createdAt)}</span></div>
          <div class="c-body">${esc(c.text)}</div>
          <div class="c-acts">
            <button class="c-like ${c.liked ? "on" : ""}" data-i="${i}" aria-label="댓글 좋아요">${ICON.like}<span>${c.likes ? shortCount(c.likes) : ""}</span></button>
            <button class="c-dislike ${c.disliked ? "on" : ""}" data-i="${i}" aria-label="댓글 싫어요">${ICON.dislike}</button>
          </div>
        </div>
      </li>`;
  }

  function closeComments() {
    const panel = $("#sPanel");
    if (panel) panel.classList.remove("open");
    document.body.classList.remove("s-panel-open");
  }

  /* ---------------------------------------------
     5. 업로드 화면
     --------------------------------------------- */
  let upload = null; // 업로드 중인 파일 정보 { file, url, duration, thumbs[], thumbIndex }

  function renderUpload() {
    if (upload && upload.done === false && upload.url) {
      // 업로드하다 다른 화면에 갔다 오면 선택했던 파일은 버린다
      URL.revokeObjectURL(upload.url);
    }
    upload = null;

    const catOptions = window.MYTUBE_CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("");

    app.innerHTML = `
      <div class="upload-wrap">
        <h1>동영상 업로드</h1>
        <p>영상은 서버로 전송되지 않고 이 브라우저 안에서만 재생돼요.</p>
        <div class="upload-grid">
          <div class="panel" id="leftPanel">
            <label class="dropzone" id="dropzone">
              <input type="file" id="fileInput" accept="video/*" hidden>
              <div class="dz-icon">${ICON.upload}</div>
              <h3>동영상 파일을 끌어다 놓으세요</h3>
              <p>MP4 · WebM · MOV 형식 권장</p>
              <span class="btn-red">파일 선택</span>
            </label>
          </div>

          <form class="panel" id="upForm" novalidate>
            <div class="field" id="titleField">
              <label for="upTitle">제목 <em>*</em></label>
              <input id="upTitle" maxlength="100" placeholder="영상 제목을 입력하세요">
              <div class="count"><span id="titleCount">0</span>/100</div>
            </div>
            <div class="field">
              <label for="upDesc">설명</label>
              <textarea id="upDesc" maxlength="5000" placeholder="시청자에게 영상에 대해 알려주세요"></textarea>
            </div>
            <div class="field">
              <label for="upChannel">채널 이름</label>
              <input id="upChannel" maxlength="30" placeholder="나의 채널">
            </div>
            <div class="field">
              <label for="upCat">카테고리</label>
              <select id="upCat">${catOptions}</select>
            </div>
            <div class="field">
              <label class="check"><input type="checkbox" id="upShorts"> 쇼츠로 올리기</label>
              <div class="hint">세로 영상을 고르면 자동으로 체크돼요. 쇼츠는 홈의 쇼츠 칸과 쇼츠 화면에 나와요.</div>
            </div>
            <div class="field">
              <label>썸네일</label>
              <div class="thumb-picks" id="thumbPicks">
                <div class="thumb-pick"></div><div class="thumb-pick"></div><div class="thumb-pick"></div>
              </div>
              <div class="hint">영상을 고르면 장면 3개가 자동으로 캡처돼요. 마음에 드는 걸 고르세요.</div>
            </div>
            <div class="submit-row">
              <a class="btn-ghost" href="#/" style="display:inline-flex;align-items:center">취소</a>
              <button class="btn-red" id="upSubmit" disabled>업로드</button>
            </div>
            <div class="progress" id="progress"><div></div></div>
          </form>
        </div>
      </div>`;

    const dz = $("#dropzone"), fileInput = $("#fileInput");
    fileInput.onchange = () => fileInput.files[0] && handleFile(fileInput.files[0]);

    // 드래그 앤 드롭
    ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => {
      e.preventDefault(); dz.classList.add("drag");
    }));
    ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => {
      e.preventDefault(); dz.classList.remove("drag");
    }));
    dz.addEventListener("drop", (e) => {
      const f = e.dataTransfer.files[0];
      if (f) handleFile(f);
    });

    const title = $("#upTitle");
    title.oninput = () => {
      $("#titleCount").textContent = title.value.length;
      $("#titleField").classList.remove("error");
      updateSubmit();
    };

    $("#upForm").onsubmit = (e) => { e.preventDefault(); submitUpload(); };
  }

  function updateSubmit() {
    const ok = upload && upload.ready && $("#upTitle").value.trim();
    $("#upSubmit").disabled = !ok;
  }

  // 파일을 골랐을 때: 브라우저 안에서만 쓰는 임시 주소(Blob URL)를 만들어 미리보기
  function handleFile(file) {
    if (!file.type.startsWith("video/")) {
      toast("동영상 파일만 올릴 수 있어요 🎬");
      return;
    }
    if (upload && upload.url) URL.revokeObjectURL(upload.url);
    const url = URL.createObjectURL(file);
    upload = { file, url, duration: 0, thumbs: [], thumbIndex: 0, ready: false, done: false };

    $("#leftPanel").innerHTML = `
      <video class="preview-video" id="previewVideo" src="${url}" controls playsinline muted></video>
      <div class="file-info">
        <div style="min-width:0">
          <div class="name">${esc(file.name)}</div>
          <div class="size">${fmtSize(file.size)} · <span id="durText">길이 확인 중…</span></div>
        </div>
        <button type="button" class="link-btn" id="rePick">다른 파일 선택</button>
      </div>`;
    $("#rePick").onclick = () => renderUpload();

    // 제목이 비어 있으면 파일 이름으로 채워준다
    const title = $("#upTitle");
    if (!title.value.trim()) {
      title.value = file.name.replace(/\.[^.]+$/, "").slice(0, 100);
      $("#titleCount").textContent = title.value.length;
    }

    const picks = $$(".thumb-pick");
    picks.forEach((p) => { p.innerHTML = ""; p.classList.add("loading"); });

    const preview = $("#previewVideo");
    preview.addEventListener("error", () => {
      toast("이 브라우저에서 재생할 수 없는 형식이에요. MP4 파일을 써주세요.");
      renderUpload();
    }, { once: true });
    preview.addEventListener("loadedmetadata", async () => {
      upload.duration = preview.duration;
      $("#durText").textContent = "길이 " + fmtDuration(preview.duration);
      // 세로 영상이면 쇼츠로 자동 체크
      $("#upShorts").checked = preview.videoHeight > preview.videoWidth;
      try {
        upload.thumbs = await makeThumbnails(url, preview.duration);
      } catch (err) {
        upload.thumbs = [];
      }
      showThumbPicks();
      upload.ready = true;
      updateSubmit();
    }, { once: true });
  }

  // 영상의 15%, 50%, 85% 지점을 캔버스에 그려서 썸네일 이미지로 만든다
  async function makeThumbnails(url, duration) {
    const vid = document.createElement("video");
    vid.src = url;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = "auto";
    await new Promise((res, rej) => {
      vid.onloadeddata = res;
      vid.onerror = rej;
    });
    const result = [];
    for (const ratio of [0.15, 0.5, 0.85]) {
      await seek(vid, Math.min(duration * ratio, Math.max(0, duration - 0.1)));
      // 일반 영상용(가로 16:9)과 쇼츠용(세로 9:16) 두 가지를 만든다
      result.push({ wide: drawFrame(vid, 640, 360), tall: drawFrame(vid, 360, 640) });
    }
    vid.removeAttribute("src");
    vid.load();
    return result;
  }

  function seek(vid, t) {
    return new Promise((res) => {
      vid.onseeked = () => res();
      vid.currentTime = t;
    });
  }

  // W×H 캔버스에 그리기. 영상 비율이 다르면 빈 곳을 흐린 배경으로 채운다
  function drawFrame(vid, W, H) {
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const vw = vid.videoWidth, vh = vid.videoHeight;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    const contain = Math.min(W / vw, H / vh);
    const cw = vw * contain, chh = vh * contain;
    if (Math.abs(vw / vh - W / H) > 0.05) {
      // 배경: 화면을 꽉 채우도록 확대 + 흐림
      const cover = Math.max(W / vw, H / vh);
      ctx.filter = "blur(18px) brightness(0.75)";
      ctx.drawImage(vid, (W - vw * cover) / 2, (H - vh * cover) / 2, vw * cover, vh * cover);
      ctx.filter = "none";
    }
    ctx.drawImage(vid, (W - cw) / 2, (H - chh) / 2, cw, chh);
    return canvas.toDataURL("image/jpeg", 0.82);
  }

  function showThumbPicks() {
    const box = $("#thumbPicks");
    if (!upload.thumbs.length) {
      box.innerHTML = '<div class="hint">썸네일을 만들지 못했어요. 기본 이미지로 올라가요.</div>';
      return;
    }
    box.innerHTML = upload.thumbs.map((t, i) =>
      `<button type="button" class="thumb-pick ${i === upload.thumbIndex ? "on" : ""}" data-i="${i}"><img src="${t.wide}" alt="썸네일 후보 ${i + 1}"></button>`).join("");
    $$(".thumb-pick", box).forEach((b) => b.onclick = () => {
      upload.thumbIndex = Number(b.dataset.i);
      $$(".thumb-pick", box).forEach((x) => x.classList.toggle("on", x === b));
    });
  }

  // 기본 썸네일 (캡처 실패 시)
  function fallbackThumb(title) {
    const c = document.createElement("canvas");
    c.width = 640; c.height = 360;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 640, 360);
    g.addColorStop(0, "#ff0033"); g.addColorStop(1, "#ff7a2f");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    ctx.fillStyle = "#fff"; ctx.font = "bold 34px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(title.slice(0, 18), 320, 190);
    return c.toDataURL("image/jpeg", 0.85);
  }

  function submitUpload() {
    const title = $("#upTitle").value.trim();
    if (!title) { $("#titleField").classList.add("error"); toast("제목을 입력해 주세요"); return; }
    if (!upload || !upload.ready) return;

    const btn = $("#upSubmit");
    btn.disabled = true;
    btn.textContent = "업로드 중…";
    const bar = $("#progress");
    bar.classList.add("show");

    // 실제로는 브라우저 안에서 바로 끝나지만, 업로드 느낌을 주기 위한 진행 막대
    let pct = 0;
    const timer = setInterval(() => {
      pct = Math.min(100, pct + 7 + Math.random() * 10);
      bar.firstElementChild.style.width = pct + "%";
      if (pct >= 100) {
        clearInterval(timer);
        finishUpload(title);
      }
    }, 70);
  }

  function finishUpload(title) {
    const channel = $("#upChannel").value.trim() || "나의 채널";
    ensureChannel(channel);
    const picked = upload.thumbs[upload.thumbIndex];

    // 쇼츠로 올리는 경우
    if ($("#upShorts").checked) {
      state.shorts.unshift({
        id: state.nextShortId++,
        title,
        channel,
        categories: [$("#upCat").value],
        src: upload.url,
        thumb: picked ? picked.tall : fallbackThumb(title),
        views: 0,
        likes: 0,
        liked: false,
        createdAt: Date.now(),
        isNew: true,
        comments: []
      });
      upload.done = true;
      upload = null;
      state.uploadedCount++;
      state.category = "전체";
      toast("쇼츠 업로드 완료! 홈의 쇼츠 칸에서 확인해 보세요 🎉");
      location.hash = "#/";
      return;
    }

    const v = {
      id: state.nextId++,
      title,
      description: $("#upDesc").value.trim(),
      channel,
      category: $("#upCat").value,
      src: upload.url,
      thumb: picked ? picked.wide : fallbackThumb(title),
      duration: upload.duration,
      views: 0,
      likes: 0,
      liked: false,
      disliked: false,
      createdAt: Date.now(),
      isNew: true,
      comments: []
    };
    upload.done = true;
    upload = null;
    state.videos.unshift(v);  // 맨 앞(최신)에 추가
    state.uploadedCount++;
    state.category = "전체";
    toast("업로드 완료! 홈에서 확인해 보세요 🎉");
    location.hash = "#/";
  }

  /* ---------------------------------------------
     6. 상단바 / 사이드바 / 다크 모드
     --------------------------------------------- */
  const searchInput = $("#searchInput");
  function updateClearBtn() { $("#searchClear").classList.toggle("show", !!searchInput.value); }
  searchInput.addEventListener("input", updateClearBtn);
  $("#searchClear").onclick = () => { searchInput.value = ""; updateClearBtn(); searchInput.focus(); };
  $("#searchForm").onsubmit = (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    location.hash = q ? "#/?q=" + encodeURIComponent(q) : "#/";
    searchInput.blur();
  };
  // "/" 키를 누르면 검색창으로 이동 (유튜브와 같은 단축키)
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === "/" && !typing) {
      e.preventDefault();
      searchInput.focus();
    }
    // 쇼츠 화면: ↑ ↓ 키로 이전/다음 쇼츠, Esc로 댓글 닫기
    if (document.body.classList.contains("on-shorts") && !typing) {
      if (e.key === "ArrowDown") { e.preventDefault(); moveShort(1); }
      if (e.key === "ArrowUp") { e.preventDefault(); moveShort(-1); }
    }
    if (e.key === "Escape") closeComments();
  });

  $("#menuBtn").onclick = () => {
    const narrow = window.innerWidth <= 1000 || document.body.classList.contains("on-watch");
    if (narrow) document.body.classList.toggle("side-open");
    else document.body.classList.toggle("side-collapsed");
  };
  $("#scrim").onclick = () => document.body.classList.remove("side-open");
  $("#sidebar").addEventListener("click", (e) => {
    if (e.target.closest("a")) document.body.classList.remove("side-open");
  });

  // 다크 모드: 처음엔 컴퓨터 설정을 따르고, 버튼으로 전환
  const root = document.documentElement;
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    root.dataset.theme = "dark";
  }
  $("#themeBtn").onclick = () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    toast(root.dataset.theme === "dark" ? "다크 모드 🌙" : "라이트 모드 ☀️");
  };

  // 직접 올린 영상이 있을 때 새로고침/닫기를 하면 경고 (시연 중 실수 방지)
  window.addEventListener("beforeunload", (e) => {
    if (state.uploadedCount > 0) { e.preventDefault(); e.returnValue = ""; }
  });

  /* ---------------------------------------------
     7. 시작
     --------------------------------------------- */
  window.addEventListener("hashchange", router);
  router();
})();
