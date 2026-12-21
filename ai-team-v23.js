const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function ensureVidyardPreconnect(preloadPosterUrl) {
      try {
        if (!document.head) return;
        ['https://play.vidyard.com', 'https://cdn.vidyard.com'].forEach(href => {
          if (!document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
            const lk = document.createElement('link');
            lk.rel = 'preconnect';
            lk.href = href;
            lk.crossOrigin = 'anonymous';
            document.head.appendChild(lk);
          }
        });
        if (preloadPosterUrl) {
          const preImg = new window.Image();
          preImg.src = preloadPosterUrl;
        }
      } catch (_) {}
    }

    function extractCmsVideoUuid(agentId) {
      const cmsSec = findSectionByAnchors(CMS_VIDEO_ANCHORS[agentId]);
      if (!cmsSec) return '';
      const cmsPlayer = cmsSec.querySelector('pbc-vidyard-player');
      if (!cmsPlayer) return '';
      return (cmsPlayer.getAttribute('video-uuid') || DEFAULT_VIDYARD_UUID[agentId] || '').trim();
    }

    function destroyOffscreenVidyardPlayers(keepContainer) {
      try {
        const api = (window.VidyardV4 && window.VidyardV4.api) || (window.vidyardEmbed && window.vidyardEmbed.api);
        if (!api || typeof api.destroyPlayer !== 'function') return;
        Object.values(DEFAULT_VIDYARD_UUID).forEach(uuid => {
          const list = (typeof api.getPlayersByUUID === 'function' ? api.getPlayersByUUID(uuid) : []) || [];
          list.forEach(p => {
            const pEl = p && (p.container || p.iframe);
            if (!keepContainer || !pEl || !keepContainer.contains(pEl)) {
              try { api.destroyPlayer(p); } catch (_) {}
            }
          });
        });
      } catch (_) {}
    }

    function removeAllCmsVideoBlades() {
      Object.values(CMS_VIDEO_ANCHORS).flat().forEach(aid => {
        const sec = document.getElementById(aid);
        if (sec) {
          const blade = sec.closest('[data-blade-id]') || sec;
          blade.remove();
        }
      });
    }

    /* 전역 window.onVidyardAPI를 덮어쓰지 않고 Vidyard V4 API 확보 */
    function ensureVidyardV4Api(callback) {
      const getApi = () => (window.VidyardV4 && window.VidyardV4.api)
        || (window.vidyardEmbed && window.vidyardEmbed.api)
        || null;
      const immediate = getApi();
      if (immediate) {
        callback(immediate);
        return;
      }

      try {
        if (document.head && !document.querySelector('script[src*="play.vidyard.com/embed/v4"]')) {
          const sc = document.createElement('script');
          sc.async = true;
          sc.src = 'https://play.vidyard.com/embed/v4.js';
          document.head.appendChild(sc);
        }
      } catch (_) {}

      let done = false;
      let timer = null;
      let timeoutId = null;
      const finish = api => {
        if (done) return;
        done = true;
        if (timer) clearInterval(timer);
        if (timeoutId) clearTimeout(timeoutId);
        document.removeEventListener('onVidyardAPI', onCustomEvt);
        callback(api || null);
      };
      const onCustomEvt = () => {
        const found = getApi();
        if (found) finish(found);
      };

      document.addEventListener('onVidyardAPI', onCustomEvt);
      timer = setInterval(() => {
        const found = getApi();
        if (found) finish(found);
      }, 80);
      timeoutId = setTimeout(() => finish(getApi()), 4200);
    }

    /* DOM 이동 없이 슬롯 내부에서 직접 플레이어를 생성하는 렌더링 함수 */
    function mountFreshVidyardInSlot(slot, uuid, agentId, escFn) {
      if (!slot || !uuid) return;
      slot.dataset.vidUuid = uuid;
      slot.dataset.vidAgent = agentId;
      slot.dataset.vidMounted = '1';

      const posterUrl = 'https://play.vidyard.com/' + encodeURIComponent(uuid) + '.jpg';
      ensureVidyardPreconnect(posterUrl);

      slot.innerHTML = '';
      slot.classList.add('is-booting');
      slot.classList.remove('is-ready');

      const host = document.createElement('div');
      host.className = 'vid-player-host';

      try {
        if (window.customElements && customElements.get('pbc-vidyard-analytics')) {
          const analyticsEl = document.createElement('pbc-vidyard-analytics');
          analyticsEl.setAttribute('video-uuid', uuid);
          analyticsEl.setAttribute('live-video', '');
          analyticsEl.style.display = 'none';
          slot.appendChild(analyticsEl);
        }
      } catch (_) {}

      const cover = document.createElement('div');
      cover.className = 'vid-loading-cover';
      cover.setAttribute('aria-hidden', 'true');
      cover.innerHTML =
        `<img class="vid-loading-poster" src="${escFn(posterUrl)}" alt="" decoding="async">` +
        '<span class="vid-loading-scrim"></span>' +
        '<span class="vid-loading-ring"></span>';
      const posterImg = cover.querySelector('img');
      if (posterImg) {
        posterImg.addEventListener('error', () => { posterImg.style.display = 'none'; }, { once: true });
      }

      slot.appendChild(host);
      slot.appendChild(cover);

      let settled = false;
      let fallbackUsed = false;
      let mo = null;

      const markReady = () => {
        if (settled) return;
        settled = true;
        if (mo) { try { mo.disconnect(); } catch (_) {} mo = null; }
        slot.classList.remove('is-booting');
        slot.classList.add('is-ready');
        try { window.dispatchEvent(new Event('resize')); } catch (_) {}
      };

      const mountStandaloneIframeFallback = () => {
        if (settled || fallbackUsed) return;
        fallbackUsed = true;
        if (mo) { try { mo.disconnect(); } catch (_) {} mo = null; }
        host.innerHTML =
          `<div class="vid-fallback-frame">` +
            `<iframe class="vidyard_iframe" src="https://play.vidyard.com/${encodeURIComponent(uuid)}.html?" ` +
              `title="${escFn(agentId)} demo" scrolling="no" frameborder="0" ` +
              `allow="autoplay; fullscreen; picture-in-picture" allowtransparency="true" allowfullscreen>` +
            `</iframe>` +
          `</div>`;
        const fbIframe = host.querySelector('iframe');
        if (fbIframe) {
          fbIframe.addEventListener('load', () => setTimeout(markReady, 220), { once: true });
        }
        setTimeout(markReady, 1800);
      };

      ensureVidyardV4Api(api => {
        if (settled) return;
        if (!api || typeof api.renderPlayer !== 'function') {
          mountStandaloneIframeFallback();
          return;
        }

        try {
          const stale = (typeof api.getPlayersByUUID === 'function' ? api.getPlayersByUUID(uuid) : []) || [];
          stale.forEach(p => {
            const pEl = p && (p.container || p.iframe);
            if (!pEl || !host.contains(pEl)) {
              if (typeof api.destroyPlayer === 'function') api.destroyPlayer(p);
            }
          });
        } catch (_) {}

        try {
          if (typeof api.addReadyListener === 'function') {
            api.addReadyListener((_, player) => {
              if (!uuid || (player && player.uuid === uuid)) markReady();
            });
          }
        } catch (_) {}

        const bindInPlaceIframe = () => {
          const ifr = host.querySelector('iframe');
          if (!ifr || ifr.dataset.sfInPlaceBound) return;
          ifr.dataset.sfInPlaceBound = '1';
          ifr.addEventListener('load', () => setTimeout(markReady, 650), { once: true });
        };

        if (window.MutationObserver) {
          mo = new MutationObserver(bindInPlaceIframe);
          try { mo.observe(host, { childList: true, subtree: true }); } catch (_) {}
        }

        try {
          const renderPromise = api.renderPlayer({
            uuid: uuid,
            container: host,
            type: 'inline'
          });
          bindInPlaceIframe();
          if (renderPromise && typeof renderPromise.then === 'function') {
            renderPromise.then(player => {
              bindInPlaceIframe();
              try {
                if (player && typeof player.on === 'function') {
                  player.on('ready', markReady);
                }
                if (player && typeof player.ready === 'function' && player.ready()) {
                  markReady();
                }
              } catch (_) {}
            }).catch(() => {
              mountStandaloneIframeFallback();
            });
          }
        } catch (_) {
          mountStandaloneIframeFallback();
        }
      });

      setTimeout(() => {
        if (settled) return;
        if (!host.querySelector('iframe')) {
          mountStandaloneIframeFallback();
        } else {
          markReady();
        }
      }, 4600);
    }

    window.addEventListener('pageshow', e => {
      if (!e || !e.persisted) return;
      root.querySelectorAll('.vid-slot[data-vid-mounted="1"]').forEach(slot => {
        const panel = slot.closest('.dm-panel');
        if (panel && !panel.classList.contains('is-active')) return;
        const uuid = slot.dataset.vidUuid;
        const agentId = slot.dataset.vidAgent;
        if (uuid && agentId) mountFreshVidyardInSlot(slot, uuid, agentId, esc);
      });
    });

    const AGENTS = [
      {
        id: 'piper', name: 'Piper', role: 'AI 영업 전문가', msg: '영업 채용 없이\n파이프라인을 2배로', msgHl: '파이프라인을 2배로', pts: [], acc: '#5B17D6', kind: 'live',
        sts: [['스킬', '구매 의도 파악'], ['특기', '잠재 고객 미팅 예약']],
        hv: {
          t: '영업 채용 없이도 파이프라인을 2배로 키웁니다',
          hl: '파이프라인을 2배로',
          rows: [
            ['24시간 의도 파악', '웹사이트 방문자의 관심사와 질문 맥락을 실시간으로 분석합니다.'],
            ['맞춤형 제품 안내', '신규·기존 고객을 구분해 알맞은 자료로 제품을 소개합니다.'],
            ['미팅 예약 자동화', '기존 마케팅 툴은 그대로 두고 담당자 미팅 예약까지 연결합니다.']
          ]
        },
        ctaLabel: '일하는 모습 보기',
        demo: 'https://app.goconsensus.com/rs/sc/d104f220-74f2-4950-8bbb-44d06a2078a1/exp-4fad6193/',
        contact: 'https://www.salesforce.com/kr/marketing/contact/contact-us/?d=choose-ai-agent'
      },
      {
        id: 'palmata', name: 'Palmata', role: 'AI 마케터', msg: '노출을 넘어 매출을\n만드는 AEO/GEO', msgHl: 'AEO/GEO', pts: [], acc: '#C94A63', kind: 'video',
        sts: [['스킬', 'AI 답변 진단'], ['특기', 'AI 반응 시뮬레이션']],
        hv: {
          t: 'ChatGPT·Gemini·Claude는 우리 브랜드를 추천하고 있나요?',
          hl: '우리 브랜드를 추천',
          rows: [
            ['AI 답변 속 언급', '주요 AI 검색 답변에 우리 브랜드가 추천되는지 진단합니다.'],
            ['출처 인용·인식 분석', '공식 웹페이지 인용 여부와 경쟁사 대비 호감도를 비교합니다.'],
            ['개선 시뮬레이션', '우선 개선할 항목과 실행 전 예상 영향을 미리 보여 드립니다.']
          ]
        },
        ctaLabel: '일하는 모습 보기',
        demo: 'https://www.salesforce.com/ap/marketing/demos/palmata-demo/',
        contact: 'https://www.salesforce.com/kr/marketing/contact/palmata/?d=choose-ai-agent'
      },
      {
        id: 'slackbot', name: 'Slackbot', role: 'AI 팀원', msg: '토큰 걱정 없이,\n매일 쓰는 AI', msgHl: '매일 쓰는 AI',
        pts: [], acc: '#821FD0', kind: 'video',
        sts: [['스킬', '현황 요약'], ['특기', '컨텍스트 기반 보고서 초안']],
        hv: {
          t: '업무 대화와 자료가 모이는 Slack 안에서 바로 일합니다',
          hl: 'Slack 안에서 바로',
          rows: [
            ['흩어진 맥락 요약', '채널·스레드의 업무 이력을 파악해 현황을 한마디로 정리합니다.'],
            ['초안부터 업무 실행', '보고서 초안 작성, 대시보드 생성, 연결된 앱 업무까지 처리합니다.'],
            ['고정 요금으로 협업', '1인당 고정 요금으로 토큰 걱정 없이 매일 부담 없이 씁니다.']
          ]
        },
        ctaLabel: '일하는 모습 보기',
        demo: 'https://slack.com/intl/ko-kr/features/slackbot/demo-slackbot/thanks',
        contact: 'https://slack.com/intl/ko-kr/contact-sales/?d=choose-ai-agent'
      },
      {
        id: 'tableau', name: 'Tableau Studio', role: 'AI 데이터 분석가', msg: '같은 AI 분석, 다른 결과물?\n믿고 쓰는 바이브코딩!', msgHl: '믿고 쓰는 바이브코딩!', pts: [], acc: '#1635B8', kind: 'video',
        sts: [['스킬', '질문 → 차트'], ['특기', '데이터 기반 원인 해설']],
        hv: {
          t: '질문 한 줄로 믿고 보고할 수 있는 분석을 만듭니다',
          hl: '믿고 보고할 수 있는 분석',
          rows: [
            ['자연어 차트 생성', '복잡한 쿼리 없이 질문 한 줄로 시각화 대시보드를 완성합니다.'],
            ['공식 지표·권한 준수', '회사의 공식 지표 정의와 보안 권한 안에서 정확히 계산합니다.'],
            ['원인 해설 및 편집', '수치 변동 원인을 짚어주고 드래그앤드롭으로 손쉽게 수정합니다.']
          ]
        },
        ctaLabel: '일하는 모습 보기',
        demo: 'https://www.tableau.com/ko-kr/access/demos/tableau-studio',
        contact: 'https://www.salesforce.com/kr/analytics/contact/contact-us/?d=choose-ai-agent'
      }
    ];

    const ORDER = ['palmata', 'piper', 'tableau', 'slackbot'];
    AGENTS.sort((x, y) => ORDER.indexOf(x.id) - ORDER.indexOf(y.id));
    const BY = Object.fromEntries(AGENTS.map(a => [a.id, a]));

    function prepareAndSyncCtaBlades() {
      AGENTS.forEach(a => {
        const sec = findSectionByAnchors(CMS_CTA_ANCHORS[a.id]);
        if (!sec) return;
        const blade = sec.closest('[data-blade-name="sf/text"]') || sec.parentElement;
        if (blade) blade.classList.add('ai-cta-blade-host');

        const pbcBtn = sec.querySelector(':scope > .container > article > .text__blade-cta > .cta_container > pbc-button');
        if (pbcBtn) {
          pbcBtn.setAttribute('aria-hidden', 'true');
          pbcBtn.querySelectorAll('a, button').forEach(el => el.setAttribute('tabindex', '-1'));
        }

        const h2 = sec.querySelector(':scope > .container > article > .text__blade-heading h2.headline');
        if (h2) {
          const t = (h2.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) a.hv.t = t;
        }
        const lis = sec.querySelectorAll(':scope > .container > article > .text__blade-heading .blade__description li');
        if (lis.length > 0) {
          const parsedRows = [];
          lis.forEach(li => {
            const clone = li.cloneNode(true);
            const strong = clone.querySelector('strong, b');
            let label = '';
            if (strong) {
              label = (strong.textContent || '').replace(/\s+/g, ' ').trim();
              strong.remove();
            }
            const desc = (clone.textContent || '').replace(/\s+/g, ' ').trim();
            if (label || desc) parsedRows.push([label, desc]);
          });
          if (parsedRows.length > 0) a.hv.rows = parsedRows;
        }
        const ctaEl = sec.querySelector(':scope > .container > article > .text__blade-cta .cta_button');
        if (ctaEl) {
          const lbl = (ctaEl.textContent || '').replace(/\s+/g, ' ').trim();
          if (lbl) a.ctaLabel = lbl;
        }
      });
    }

    prepareAndSyncCtaBlades();

    const reqInitialId = getRequestedAgentId();
    const initialIdx = reqInitialId ? AGENTS.findIndex(a => a.id === reqInitialId) : -1;
    const st = {
      lead: loadStorage(STORAGE_KEY, null),
      opened: loadStorage(OPENED_KEY, {}),
      cur: initialIdx >= 0 ? initialIdx : 0,
      detail: true
    };

    const $ = s => root.querySelector(s);
    const $$ = s => [...root.querySelectorAll(s)];

    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.dataLayer = window.dataLayer || [];
    const track = (event, p) => window.dataLayer.push(Object.assign({ event }, p || {}));
    const what = a => a.kind === 'live' ? '라이브 데모' : '데모';
    const ctaText = a => (a && a.ctaLabel) ? a.ctaLabel : '일하는 모습 보기';
    const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
    const EXT_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>';
    const SFLOGO = '<svg viewBox="0 0 64 44" aria-hidden="true"><path d="M26 6c3-3 7-4.500 11-4.500 6 0 11 3.500 13.500 8.500 2-.8 4-1.200 6-1.200 6 0 10.500 4.800 10.500 10.700S62.500 31 56.500 31c-.9 0-1.800-.1-2.700-.3-2 4.200-6.300 7-11.300 7-2 0-4-.5-5.700-1.300-2.200 3.300-6 5.500-10.300 5.500-4.600 0-8.600-2.600-10.500-6.400-.8.200-1.600.2-2.500.2C7.500 35.700 3 31.200 3 25.700c0-3.300 1.700-6.300 4.200-8C6.500 16.500 6 15 6 13.500 6 9.400 9.400 6 13.500 6c2.300 0 4.300 1 5.700 2.600 1.800-1.700 4.300-2.600 6.800-2.600z"/></svg>';
    const SPARK = '<svg class="spark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2c2 11 9 18 22 22-13 4-20 11-22 22-2-11-9-18-22-22C15 20 22 13 24 2z" fill="#FFD54A"/></svg>';

    function pairCard(a) {
      const customBadge = CUSTOM_BADGE_IMG[a.id];
      if (customBadge) {
        return `<div class="tcard tcard-badge" style="--acc:${a.acc};--aci:${a.aci || '#fff'}"><img class="badge-full" src="${customBadge}" alt="${esc(a.name)}"></div>`;
      }
      return `<div class="tcard tcard-badge tcard-fallback" style="--acc:${a.acc};--aci:${a.aci || '#fff'}"><div class="idb"><span class="sl"></span><div class="tm">AI TEAM</div><div class="im"><img src="${IMG[a.id].i}" alt="${esc(a.name)}"></div><div class="bar">${SFLOGO}<b>salesforce</b></div></div></div>`;
    }

    function piperDemoHTML(a) {
      return `
        <a class="thumb piper-thumb" href="${esc(a.demo)}" target="_blank" rel="noopener" data-piper-go aria-label="${esc(a.name)} 인터랙티브 데모 체험하기">
          <img src="${IMG[a.id].s}" alt="${esc(a.name)} 인터랙티브 데모">
          <span class="play">${PLAY}</span>
          <span class="piper-pill">인터랙티브 데모 체험하기 ${EXT_ICON}</span>
        </a>`;
    }

    if (hasHome) {
      document.querySelectorAll('[data-blade-name="sf/offer"]').forEach(blade => {
        blade.style.cssText = 'position:fixed!important;left:-9999px!important;top:0!important;width:1px!important;height:1px!important;overflow:hidden!important;opacity:0!important;pointer-events:none!important;margin:0!important;padding:0!important;';
      });
      function formatWithHl(text, hl) {
        const safeText = esc(text);
        if (!hl) return safeText;
        const safeHl = esc(hl);
        return safeText.replace(safeHl, `<em class="dt-hl">${safeHl}</em>`);
      }
      function slideHTML(a, i) {
        const msgHtml = a.msg.split('\n').map(line => formatWithHl(line, a.msgHl)).join('<br>');
        return `<div class="slide" data-i="${i}" data-agent="${a.id}" style="--acc:${a.acc};--aci:${a.aci || '#fff'};${themeVars(a.id)}" role="group" aria-label="${i + 1} / ${AGENTS.length}">
         <h2 class="rolet"><span>${esc(a.role)}</span></h2>
         <div class="stg">
           <div class="lft"><div class="glass"><p>${msgHtml}</p></div><div class="pill">${esc(a.name)}</div><div class="sts">${a.sts.map(([k, v]) => `<div><i>${esc(k)}</i><b>${esc(v)}</b></div>`).join('')}</div></div>
           ${CUSTOM_BADGE_IMG[a.id]
             ? `<div class="idc idc-custom"><img class="custom-badge-img" src="${CUSTOM_BADGE_IMG[a.id]}" alt="${esc(a.name)}"></div>`
             : `<div class="idc"><span class="clip"></span><div class="idb"><span class="sl"></span><div class="tm">AI TEAM</div><div class="im"><img src="${IMG[a.id].i}" alt=""></div><div class="bar">${SFLOGO}<b>salesforce</b></div></div></div>`}
           ${SPARK}
         </div>
        </div>`;
      }
      $('#track').innerHTML = AGENTS.map(slideHTML).join('');
      $('#dots').innerHTML = AGENTS.map((a, i) => `<button class="dot tab-pill" type="button" data-dot="${i}" style="${themeVars(a.id)}" aria-label="${esc(a.role)} ${esc(a.name)}">${esc(a.name)}</button>`).join('');
      const slides = $$('.slide');

      function pos() {
        const n = AGENTS.length;
        slides.forEach((el, i) => {
          let d = ((i - st.cur) % n + n) % n;
          if (d === 3) d = -1;
          el.dataset.d = d;
          el.inert = d !== 0;
          el.setAttribute('aria-hidden', d !== 0);
        });
        $$('.dot').forEach((b, i) => b.setAttribute('aria-current', i === st.cur));
        fit();
      }
      function fit() {
        const c = $('.slide[data-d="0"]');
        if (c) $('#track').style.setProperty('--h', c.offsetHeight + 'px');
      }
      function swing(dir) {
        $$('.idc').forEach(el => {
          el.style.setProperty('--s', (dir > 0 ? -9 : 9) + 'deg');
          el.classList.remove('sw');
          void el.offsetWidth;
          el.classList.add('sw');
        });
      }
      function setCur(i) {
        const n = AGENTS.length, old = st.cur;
        st.cur = ((i % n) + n) % n;
        pos();
        const dd = ((st.cur - old) % n + n) % n;
        if (dd) swing(dd === n - 1 ? -1 : 1);
        if (st.detail) renderDetail(false);
        track('card_select', { agent: AGENTS[st.cur].id });
      }
      $('#prev').innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
      $('#next').innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
      $('#prev').onclick = () => setCur(st.cur - 1);
      $('#next').onclick = () => setCur(st.cur + 1);
      $('#car').addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') { setCur(st.cur - 1); e.preventDefault(); }
        if (e.key === 'ArrowRight') { setCur(st.cur + 1); e.preventDefault(); }
      });
      let sx = null, swiped = false;
      $('#stage3d').addEventListener('pointerdown', e => { sx = e.clientX; swiped = false; });
      $('#stage3d').addEventListener('pointerup', e => {
        if (sx === null) return;
        const dx = e.clientX - sx;
        sx = null;
        if (Math.abs(dx) > 45) { swiped = true; setCur(st.cur + (dx < 0 ? 1 : -1)); }
      });
      $('#stage3d').addEventListener('pointercancel', () => { sx = null; });
      $('#track').addEventListener('click', e => {
        if (swiped) { swiped = false; return; }
        const s = e.target.closest('.slide');
        if (!s) return;
        const i = +s.dataset.i;
        if (i !== st.cur) { setCur(i); return; }
        if (e.target.closest('[data-more]')) { st.detail = true; renderDetail(true); }
      });
      $('#dots').addEventListener('click', e => {
        const b = e.target.closest('[data-dot]');
        if (b) setCur(+b.dataset.dot);
      });
      window.addEventListener('resize', fit);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

      const cmsVideoUuids = {};
      Object.keys(CMS_VIDEO_ANCHORS).forEach(k => {
        const u = extractCmsVideoUuid(k);
        if (u) cmsVideoUuids[k] = u;
      });
      const explicitMode = (root.dataset && root.dataset.mode) ? root.dataset.mode.trim().toLowerCase() : '';
      const hasAnyCmsVideo = Object.keys(cmsVideoUuids).length > 0;
      const hasAnyCmsGate = Object.values(CMS_CTA_ANCHORS).some(ids => !!findSectionByAnchors(ids))
        || Object.values(CMS_FORM_ANCHORS).some(ids => !!findSectionByAnchors(ids));
      const isDirectDemo = explicitMode === 'direct-demo'
        || explicitMode === 'demo-carousel'
        || (hasAnyCmsVideo && !hasAnyCmsGate);

      if (isDirectDemo) {
        removeAllCmsVideoBlades();
        destroyOffscreenVidyardPlayers(null);
      }

      function pauseAllVidyard() {
        try {
          const apis = [
            window.VidyardV4 && window.VidyardV4.api,
            window.vidyardEmbed && window.vidyardEmbed.api
          ].filter(Boolean);
          apis.forEach(api => {
            const players = (typeof api.getPlayers === 'function' ? api.getPlayers() : null) || [];
            players.forEach(p => { try { if (p && typeof p.pause === 'function') p.pause(); } catch (_) {} });
          });
        } catch (_) {}
        try {
          root.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (_) {} });
        } catch (_) {}
      }

      function triggerVidyardResize() {
        const fire = () => { try { window.dispatchEvent(new Event('resize')); } catch (_) {} };
        requestAnimationFrame(fire);
        setTimeout(fire, 180);
        setTimeout(fire, 600);
      }

      function hvHTML(a) {
        const rows = (a.hv && a.hv.rows) || [];
        return `<ul class="dlist">${rows.map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join('')}</ul>`;
      }

      let directShellMounted = false;
      function mountDirectDemoShell() {
        if (directShellMounted) return;
        directShellMounted = true;
        if (root.classList) root.classList.add('is-direct-demo-page');

        const a0 = AGENTS[st.cur];
        const panelsHTML = AGENTS.map(a => {
          const isPiper = a.id === 'piper';
          const vUuid = cmsVideoUuids[a.id] || (explicitMode ? DEFAULT_VIDYARD_UUID[a.id] : '');
          let inner = '';
          if (isPiper) {
            inner = piperDemoHTML(a);
          } else if (vUuid) {
            inner = `<div class="vid-slot" data-vid-slot="${a.id}" data-target-uuid="${esc(vUuid)}"></div>`;
          } else {
            inner = `<a class="thumb" href="${esc(a.demo)}" target="_blank" rel="noopener" data-direct-open aria-label="${esc(a.name)} ${what(a)} 열기"><img src="${IMG[a.id].s}" alt="${esc(a.name)}"><span class="play">${PLAY}</span></a>`;
          }
          return `<div class="dm-panel" data-panel="${a.id}" style="${themeVars(a.id)}" aria-hidden="true">${inner}</div>`;
        }).join('');

        $('#detail').innerHTML = `<article class="dp dp-direct" id="dp-direct" data-agent="${a0.id}" style="--acc:${a0.acc};--aci:${a0.aci || '#fff'};${themeVars(a0.id)}">
         <div class="dm-stage" id="dm-stage">${panelsHTML}</div>
         <div class="dm-body" id="dm-body"></div>
        </article>`;
      }

      function renderDetail(scroll) {
        const a = AGENTS[st.cur];
        const titleHtml = formatWithHl(a.hv.t, a.hv.hl);

        if (isDirectDemo) {
          mountDirectDemoShell();
          pauseAllVidyard();

          const dp = $('#dp-direct');
          if (dp) {
            dp.dataset.agent = a.id;
            dp.setAttribute('style', `--acc:${a.acc};--aci:${a.aci || '#fff'};${themeVars(a.id)}`);
          }
          $$('.dm-panel').forEach(p => {
            const active = p.dataset.panel === a.id;
            p.classList.toggle('is-active', active);
            p.setAttribute('aria-hidden', !active);
          });

          const activeSlot = $('#detail').querySelector(`[data-vid-slot="${a.id}"]`);
          if (activeSlot && !activeSlot.dataset.vidMounted) {
            const targetUuid = activeSlot.dataset.targetUuid;
            if (targetUuid) mountFreshVidyardInSlot(activeSlot, targetUuid, a.id, esc);
          }

          const objJosa = a.id === 'slackbot' ? '을' : '를';
          const bodyEl = $('#dm-body');
          if (bodyEl) {
            bodyEl.innerHTML = `
             <div class="dm-info">
              <span class="dm-badge-tag">${esc(a.role)} · ${esc(a.name)}</span>
              <h3 class="dt">${titleHtml}</h3>
              <div class="hv">${hvHTML(a)}</div>
             </div>
             <div class="dm-contact-bar">
              <div class="dm-contact-copy">
               <strong>우리 팀에 <em class="dt-hl">${esc(a.name)}</em>${objJosa} 새 팀원으로 영입해 볼까요?</strong>
               <p>합류 후 어떤 업무부터 맡길 수 있을지, 담당 전문가와 영입 상담을 나눠보세요.</p>
              </div>
              <a class="btn btn-themed dm-contact-btn" href="${esc(a.contact)}" target="_blank" rel="noopener" data-contact-go>영입 문의하기 ${EXT_ICON}</a>
             </div>`;
          }

          st.opened[a.id] = true;
          saveStorage(OPENED_KEY, st.opened);
          triggerVidyardResize();
          track('demo_view', { agent: a.id, mode: 'direct_demo' });
          if (scroll) {
            $('#detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          }
          return;
        }

        const thumbSrc = DETAIL_THUMB_IMG[a.id] || IMG[a.id].s;
        const btnTxt = esc(ctaText(a));
        $('#detail').innerHTML = `<article class="dp" data-agent="${a.id}" style="--acc:${a.acc};--aci:${a.aci || '#fff'};${themeVars(a.id)}">
         <div class="dg">
          <button class="thumb sq-thumb" type="button" data-cta aria-label="${esc(a.name)} ${btnTxt}"><img src="${thumbSrc}" alt="${esc(a.name)}"><span class="play">${PLAY}</span></button>
          <div class="dside">
           <h3 class="dt">${titleHtml}</h3>
           <div class="hv">${hvHTML(a)}</div>
           <button class="btn btn-themed" type="button" data-cta>${btnTxt}</button>
          </div>
         </div></article>`;
        if (scroll) {
          track('detail_open', { agent: a.id });
          $('#detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
      }
      $('#detail').addEventListener('click', e => {
        const a = AGENTS[st.cur];
        if (e.target.closest('[data-piper-go]')) {
          track('demo_open', { agent: 'piper', mode: 'direct_demo' });
          return;
        }
        if (e.target.closest('[data-direct-open]')) {
          track('demo_open', { agent: a.id, mode: 'direct_demo' });
          return;
        }
        if (e.target.closest('[data-contact-go]')) {
          track('contact_click', { agent: a.id, mode: 'direct_demo' });
          return;
        }
        if (!e.target.closest('[data-cta]')) return;
        track('cta_click', { agent: a.id, locked: !st.lead });
        openForm(a.id);
      });

      const seatsEl = $('#seats');
      if (seatsEl) {
        seatsEl.innerHTML = AGENTS.map(a => `<span class="seat" data-seat="${a.id}"><img src="${IMG[a.id].i}" alt=""></span>`).join('');
        AGENTS.forEach(a => $(`[data-seat="${a.id}"]`).classList.toggle('on', !!st.opened[a.id]));
      }

      pos();
      renderDetail(false);
    }

    const dlg = $('#dlg');
    let activeCmsForm = null;

    function getNativeCtaTrigger(id) {
      const sec = findSectionByAnchors(CMS_CTA_ANCHORS[id]);
      if (!sec) return null;
      const offer = sec.querySelector('sf-offer');
      if (offer && !offer.getAttribute('offer-id')) return null;

      const actionId = offer && offer.getAttribute('data-action-id');
      if (actionId) {
        const safeId = (window.CSS && CSS.escape) ? CSS.escape(actionId) : actionId;
        const matched = sec.querySelector(`[data-custom-action-id="${safeId}"]`);
        if (matched) return { trigger: matched, sec };
      }
      const direct = sec.querySelector('[data-custom-action-id], [data-component="offer-modal"]');
      if (direct) return { trigger: direct, sec };

      const pbcBtn = sec.querySelector('pbc-button');
      if (pbcBtn && pbcBtn.shadowRoot) {
        const shadowBtn = pbcBtn.shadowRoot.querySelector('[data-custom-action-id], [data-component="offer-modal"], a, button');
        if (shadowBtn) return { trigger: shadowBtn, sec };
      }
      const fallback = sec.querySelector('pbc-button a, pbc-button button, a.cta_button, button.cta_button') || pbcBtn;
      return fallback ? { trigger: fallback, sec } : null;
    }

    function triggerNativeCtaModal(id) {
      sanitizeOfferSchema();
      const found = getNativeCtaTrigger(id);
      if (!found) return false;

      st.opened[id] = true;
      saveStorage(OPENED_KEY, st.opened);

      const fire = () => {
        found.trigger.click();
        requestAnimationFrame(() => cleanModalTypoNodes(found.sec));
        setTimeout(() => cleanModalTypoNodes(found.sec), 180);
        setTimeout(() => cleanModalTypoNodes(found.sec), 500);
      };

      if (window.customElements && !customElements.get('sf-offer') && found.sec.querySelector('sf-offer')) {
        Promise.race([
          customElements.whenDefined('sf-offer'),
          new Promise(r => setTimeout(r, 1200))
        ]).then(fire);
      } else {
        fire();
      }
      track('form_open', { agent: id, source: 'native_offer_modal' });
      return true;
    }

    function restoreCmsForm() {
      if (activeCmsForm && activeCmsForm.el && activeCmsForm.parent) {
        activeCmsForm.parent.appendChild(activeCmsForm.el);
      }
      activeCmsForm = null;
    }

    function getCmsFormContainer(id) {
      const sec = findSectionByAnchors(CMS_FORM_ANCHORS[id]);
      if (!sec) return null;
      const offer = sec.querySelector('sf-offer');
      if (offer && !offer.getAttribute('offer-id')) return null;
      const container = sec.querySelector('.form_container') || sec.querySelector('form');
      return container ? { el: container, parent: container.parentNode } : null;
    }

    function openForm(id) {
      if (triggerNativeCtaModal(id)) return;

      if (!dlg) { goDemoPage(id, false); return; }
      restoreCmsForm();
      const a = BY[id];
      const cmsForm = getCmsFormContainer(id);

      if (cmsForm) {
        dlg.innerHTML = `<div class="dl dl-crm" style="--acc:${a.acc}">
         <div class="fx"><button class="x" type="button" data-close aria-label="닫기">×</button></div>
         <div class="crm-form-slot" id="crm-form-slot"></div>
        </div>`;
        const slot = dlg.querySelector('#crm-form-slot');
        slot.appendChild(cmsForm.el);
        activeCmsForm = cmsForm;
        if (!dlg.open) { dlg.showModal(); document.body.style.overflow = 'hidden'; }
        dlg.scrollTop = 0;
        track('form_open', { agent: id, source: 'crm_offer' });
        return;
      }

      dlg.innerHTML = `<div class="dl" style="--acc:${a.acc}">
       <div class="fx"><button class="x" type="button" data-close aria-label="닫기">×</button></div>
       <h2 class="fh" id="dtitle">${esc(a.role)} ${esc(a.name)}</h2>
       <p class="fs">현재 신청 양식을 준비 중입니다. 잠시 후 다시 시도해 주세요.</p>
      </div>`;
      if (!dlg.open) { dlg.showModal(); document.body.style.overflow = 'hidden'; }
      dlg.scrollTop = 0;
      track('form_open', { agent: id, source: 'pending' });
    }
    if (dlg) {
      dlg.addEventListener('close', () => {
        document.body.style.overflow = '';
        restoreCmsForm();
      });
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    }
    if (hasHome && initialIdx >= 0 && shouldAutoOpenForm()) {
      setTimeout(() => openForm(AGENTS[initialIdx].id), 150);
    }

    function goDemoPage(id, stayOnCurrentPage) {
      const targetId = BY[id] ? id : ORDER[0];
      st.opened[targetId] = true;
      saveStorage(OPENED_KEY, st.opened);
      window.location.href = buildDemoUrl(targetId, stayOnCurrentPage);
    }

    const demoEl = $('#demo');
    if (demoEl && !hasHome) {
      demoEl.hidden = false;
      if (root.classList) root.classList.add('is-demo-page');

      const reqId = getRequestedAgentId();
      const activeAgent = BY[reqId] || BY[ORDER[0]];
      const others = AGENTS.filter(x => x.id !== activeAgent.id);

      st.opened[activeAgent.id] = true;
      saveStorage(OPENED_KEY, st.opened);

      const isPiper = activeAgent.id === 'piper';
      const activeVideoUuid = !isPiper
        ? (extractCmsVideoUuid(activeAgent.id) || DEFAULT_VIDYARD_UUID[activeAgent.id] || '')
        : '';
      const objJosa = activeAgent.id === 'slackbot' ? '을' : '를';

      removeAllCmsVideoBlades();
      destroyOffscreenVidyardPlayers(null);

      let mediaHTML = '';
      if (isPiper) {
        mediaHTML = piperDemoHTML(activeAgent);
      } else if (activeVideoUuid) {
        mediaHTML = `<div class="vid-slot" id="vid-slot"></div>`;
      } else {
        mediaHTML = `<button class="thumb" type="button" data-open aria-label="${esc(activeAgent.name)} ${what(activeAgent)} 열기"><img src="${IMG[activeAgent.id].s}" alt="${esc(activeAgent.name)}"><span class="play">${PLAY}</span></button>`;
      }

      demoEl.innerHTML = `
       <section class="da" data-agent="${activeAgent.id}" style="${themeVars(activeAgent.id)}">
         <div class="da-intro">
           ${pairCard(activeAgent)}
           <div class="da-copy">
             <h1>안녕하세요, 오늘 합류한<br><strong class="da-name-hl">${esc(activeAgent.name)}</strong>입니다.</h1>
             <p class="sub">${isPiper ? '아래 화면을 클릭해 실제 대화형 데모를 직접 체험해 보세요.' : '제가 실제로 어떻게 일하는지 데모로 바로 확인해 보세요.'}</p>
           </div>
         </div>
         <div class="da-stage">
           <div class="da-media">
             ${mediaHTML}
           </div>
         </div>
         <div class="da-cta-banner">
           <div class="da-cta-text">
             <h2>우리 팀에 <em class="dt-hl">${esc(activeAgent.name)}</em>${objJosa} 새 팀원으로 영입해 볼까요?</h2>
             <p>합류 후 어떤 업무부터 맡길 수 있을지, 담당 전문가와 영입 상담을 나눠보세요.</p>
           </div>
           <div class="da-cta-action">
             <a class="btn btn-themed da-contact-btn" href="${esc(activeAgent.contact)}" target="_blank" rel="noopener" data-contact-go>영입 문의하기 ${EXT_ICON}</a>
           </div>
         </div>
       </section>
       <section class="others">
         <div class="others-head">
           <h2>다음 팀원도 영입해 보세요</h2>
           <p>걸려 있는 사원증을 고르면 추가 신청 없이<br class="mo-br"> 일하는 모습을 바로 볼 수 있습니다.</p>
         </div>
         <div class="og-rack">
           <div class="og" role="list">
             ${others.map((o, idx) => `
               <button class="og-hanger" type="button" role="listitem" data-go="${o.id}" data-pos="${idx}" style="${themeVars(o.id)}" aria-label="${esc(o.role)} ${esc(o.name)} 일하는 모습 보기">
                 <span class="og-peg" aria-hidden="true"></span>
                 <span class="og-strap" aria-hidden="true"></span>
                 <div class="og-badge-wrap">
                   ${pairCard(o)}
                 </div>
                 <em class="og-link"><span class="og-lbl-pc">일하는 모습 보기 →</span><span class="og-lbl-mo">데모 보기 →</span></em>
               </button>`).join('')}
           </div>
         </div>
         <div class="da-back-wrap">
           <button class="back-pill" type="button" data-home>← 전체 팀원 보기</button>
         </div>
       </section>`;

      if (!isPiper && activeVideoUuid) {
        const slot = demoEl.querySelector('#vid-slot');
        if (slot) {
          mountFreshVidyardInSlot(slot, activeVideoUuid, activeAgent.id, esc);
        }
      }

      track('demo_page', { agent: activeAgent.id });

      demoEl.addEventListener('click', e => {
        const home = e.target.closest('[data-home]');
        const op = e.target.closest('[data-open]');
        const go = e.target.closest('[data-go]');
        const piperGo = e.target.closest('[data-piper-go]');
        if (home) {
          if (document.referrer && document.referrer.indexOf(window.location.origin) === 0 && !document.referrer.includes('choose-your-ai-agent')) {
            window.location.href = document.referrer;
          } else {
            window.history.back();
          }
        } else if (op) {
          window.open(activeAgent.demo, '_blank', 'noopener');
          track('demo_open', { agent: activeAgent.id });
        } else if (piperGo) {
          track('demo_open', { agent: 'piper' });
        } else if (e.target.closest('[data-contact-go]')) {
          track('contact_click', { agent: activeAgent.id });
        } else if (go) {
          const nextId = go.dataset.go;
          track('card_select', { agent: nextId, from: 'demo' });
          goDemoPage(nextId, true);
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAIAgentApp);
  } else {
    initAIAgentApp();
  }
})();