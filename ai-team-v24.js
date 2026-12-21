(function () {
  const DEMO_PAGE_URL = 'https://www.salesforce.com/kr/events/conf/choose-your-ai-agent/';
  const STORAGE_KEY = 'sf_ai_agent_lead_v1';
  const OPENED_KEY = 'sf_ai_agent_opened_v1';

  /* CMS 네이티브 영상 블레이드(sf/oneup)의 anchor_id 매핑 */
  const CMS_VIDEO_ANCHORS = {
    palmata: ['palmata-demo'],
    tableau: ['studio-demo', 'tableau-demo', 'tableau-studio-demo'],
    slackbot: ['slackbot-demo', 'slack-demo']
  };

  /* 신규: CMS 네이티브 텍스트+모달 CTA 블레이드(sf/text + offer-modal)의 anchor_id 매핑 */
  const CMS_CTA_ANCHORS = {
    palmata: ['palmata-cta'],
    piper: ['piper-cta'],
    tableau: ['studio-cta', 'tableau-cta', 'tableau-studio-cta'],
    slackbot: ['slackbot-cta', 'slack-cta']
  };

  /* 레거시 호환: CMS 네이티브 인라인 CRM 웹폼 블레이드(sf/offer)의 anchor_id 매핑 */
  const CMS_FORM_ANCHORS = {
    palmata: ['palmata-form'],
    piper: ['piper-form'],
    tableau: ['studio-form', 'tableau-form', 'tableau-studio-form'],
    slackbot: ['slackbot-form', 'slack-form']
  };

  function findSectionByAnchors(anchors) {
    const list = Array.isArray(anchors) ? anchors : (anchors ? [anchors] : []);
    for (const id of list) {
      const el = document.getElementById(id);
      if (el) return el;
    }
    return null;
  }

  /* CMS 오퍼 스키마(idxForm)의 '<l>' 헤드라인 오타 및 submitAriaLabel 불일치 자동 보정 */
  function sanitizeOfferSchema() {
    try {
      const roots = [];
      if (window.sfdcBase && window.sfdcBase.idxForm) roots.push(window.sfdcBase.idxForm);
      if (window.wpdata && Array.isArray(window.wpdata.blades)) {
        window.wpdata.blades.forEach(b => {
          if (b && b.pageAttrs && b.pageAttrs.idxForm) roots.push(b.pageAttrs.idxForm);
        });
      }
      roots.forEach(idx => {
        const schemas = idx && idx['gated-content'] && idx['gated-content'].schema;
        if (!schemas || typeof schemas !== 'object') return;
        Object.keys(schemas).forEach(k => {
          const form = schemas[k] && schemas[k].form;
          if (!form) return;
          if (typeof form.headline === 'string' && form.headline.trim() === '<l>') {
            form.headline = '';
          }
          if (form.submitLabel && form.submitAriaLabel === 'Palmata 보러가기' && form.submitLabel !== 'Palmata 보러가기') {
            form.submitAriaLabel = form.submitLabel;
          }
        });
      });
    } catch (_) {}
  }

  function cleanModalTypoNodes(sec) {
    if (!sec) return;
    try {
      const offer = sec.querySelector('sf-offer');
      const roots = [offer, offer && offer.shadowRoot, document.body].filter(Boolean);
      roots.forEach(r => {
        r.querySelectorAll('h1, h2, h3, h4, p, div, span').forEach(node => {
          if (node.children.length === 0 && (node.textContent || '').trim() === '<l>') {
            node.style.display = 'none';
          }
        });
      });
    } catch (_) {}
  }

  /* 제품별 커스텀 사원증 이미지 매핑 */
  const CUSTOM_BADGE_IMG = {
    palmata: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/character_mo_Palmata_8ff83e.png',
    piper: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/character_mo_Piper_8fd915.png',
    slackbot: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/character_mo_Slackbot_a4f993.png',
    tableau: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/character_mo_TableauStudio.png'
  };

  /* 신규 사원증별 컬러 테마 토큰 */
  const AGENT_THEMES = {
    palmata: {
      sts1: 'rgba(216, 94, 82, 0.88)',
      sts2: 'rgba(186, 68, 104, 0.92)',
      stsb: 'rgba(255, 222, 214, 0.54)',
      ink: '#C94A63',
      grad: 'linear-gradient(135deg, #E87D58 0%, #DC5E86 100%)',
      gradH: 'linear-gradient(135deg, #D96B45 0%, #C84B73 100%)',
      shd: 'rgba(216, 94, 118, 0.30)',
      hero: '#FFD4C8',
      heroGrad: 'linear-gradient(90deg, #FFE2CF 0%, #FFC1D5 100%)',
      strap: '#DB707C'
    },
    piper: {
      sts1: 'rgba(98, 24, 218, 0.86)',
      sts2: 'rgba(57, 10, 188, 0.92)',
      stsb: 'rgba(222, 200, 255, 0.48)',
      ink: '#5B17D6',
      grad: 'linear-gradient(135deg, #731CF3 0%, #4311D4 100%)',
      gradH: 'linear-gradient(135deg, #6112DA 0%, #350AB5 100%)',
      shd: 'rgba(91, 23, 214, 0.30)',
      hero: '#E4D0FF',
      heroGrad: 'linear-gradient(90deg, #EFE2FF 0%, #CFB8FF 100%)',
      strap: '#481099'
    },
    slackbot: {
      sts1: 'rgba(146, 34, 216, 0.86)',
      sts2: 'rgba(84, 43, 168, 0.92)',
      stsb: 'rgba(242, 206, 255, 0.50)',
      ink: '#821FD0',
      grad: 'linear-gradient(135deg, #A923F6 0%, #5B28B2 100%)',
      gradH: 'linear-gradient(135deg, #9318DC 0%, #4B1F99 100%)',
      shd: 'rgba(130, 31, 208, 0.30)',
      hero: '#F5D0FF',
      heroGrad: 'linear-gradient(90deg, #FCE0FF 0%, #E2B8FF 100%)',
      strap: '#6E28BF'
    },
    tableau: {
      sts1: 'rgba(22, 49, 178, 0.88)',
      sts2: 'rgba(15, 37, 96, 0.94)',
      stsb: 'rgba(176, 212, 255, 0.45)',
      ink: '#1635B8',
      grad: 'linear-gradient(135deg, #1E43C8 0%, #0F2559 100%)',
      gradH: 'linear-gradient(135deg, #1736AA 0%, #0A1B44 100%)',
      shd: 'rgba(22, 49, 178, 0.30)',
      hero: '#C2EEFF',
      heroGrad: 'linear-gradient(90deg, #D9F5FF 0%, #9AD9FF 100%)',
      strap: '#122F6E'
    }
  };

  function themeVars(id) {
    const t = AGENT_THEMES[id] || AGENT_THEMES.tableau;
    return `--t-sts1:${t.sts1};--t-sts2:${t.sts2};--t-stsb:${t.stsb};--t-ink:${t.ink};--t-grad:${t.grad};--t-grad-h:${t.gradH};--t-shd:${t.shd};--t-hero:${t.hero};--t-hero-grad:${t.heroGrad};--t-strap:${t.strap}`;
  }

  /* 웹폼 페이지 하단 상세 박스 정사각형 썸네일 매핑 */
  const DETAIL_THUMB_IMG = {
    palmata: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/bottom_team_thumb_Palmata.png',
    piper: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/bottom_team_thumb_Piper.png',
    slackbot: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/bottom_team_thumb_Slackbot.png',
    tableau: 'https://wp.sfdcdigital.com/ko-kr/wp-content/uploads/sites/33/2026/12/bottom_team_thumb_Tableau-Studio.png'
  };

  function loadStorage(key, fallback) {
    try {
      const raw = sessionStorage.getItem(key) || localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      const str = JSON.stringify(val);
      sessionStorage.setItem(key, str);
      localStorage.setItem(key, str);
    } catch (_) {}
  }

  function buildDemoUrl(agentId, stayOnCurrentPage) {
    const base = stayOnCurrentPage
      ? (window.location.origin + window.location.pathname + window.location.search)
      : DEMO_PAGE_URL;
    const u = new URL(base, window.location.href);
    u.searchParams.set('agent', agentId);
    return u.toString();
  }

  function normalizeAgentId(raw) {
    const k = String(raw || '').trim().toLowerCase();
    if (!k) return '';
    if (k === 'studio' || k === 'tableau-studio' || k === 'tableaustudio') return 'tableau';
    if (k === 'slack') return 'slackbot';
    return k;
  }

  function getRequestedAgentId() {
    try {
      const params = new URLSearchParams(window.location.search);
      const qAgent = normalizeAgentId(params.get('agent'));
      if (qAgent) return qAgent;
    } catch (_) {}
    return normalizeAgentId((window.location.hash || '').replace(/^#/, ''));
  }

  function shouldAutoOpenForm() {
    try {
      const params = new URLSearchParams(window.location.search);
      const v = (params.get('form') || '').trim().toLowerCase();
      return v === '1' || v === 'true' || v === 'open';
    } catch (_) {
      return false;
    }
  }

  sanitizeOfferSchema();

  function initAIAgentApp() {
    sanitizeOfferSchema();
    const root = document.querySelector('.ai-agent-app') || document;
    const hasHome = !!root.querySelector('#track');
    const hasDemo = !!root.querySelector('#demo');
    if (!hasHome && !hasDemo) return;

    const heroH1 = root.querySelector('.hero h1');
    if (heroH1 && !heroH1.querySelector('.hero-mo-br, .hero-pc-br')) {
      const plainH1 = heroH1.textContent.replace(/\s+/g, ' ').trim();
      if (/^오늘 당장 팀원으로\s*입사할 수 있는\s*4명의\s*맞춤형\s*AI\s*Agent$/i.test(plainH1)) {
        heroH1.innerHTML = '오늘 당장 팀원으로<br class="hero-mo-br"> 입사할 수 있는<br class="hero-pc-br"> 4명의<br class="hero-mo-br"> <span class="hero-hl">맞춤형 AI Agent</span>';
      } else if (!heroH1.querySelector('.hero-hl, strong, em')) {
        heroH1.innerHTML = heroH1.innerHTML.replace(/맞춤형\s*(?:&nbsp;)?\s*AI\s*(?:&nbsp;)?\s*Agent/i, '<span class="hero-hl">$&</span>');
      }
    }

    /* 기본 Vidyard 영상 UUID 매핑 (포스터 즉시 프리뷰 및 폴백 썸네일용) */
    const DEFAULT_VIDYARD_UUID = {
      palmata: 'c6T71gpWUkKYTDjz8Rkpwh',
      tableau: 'DJo9ohLJBpYLiTzadYAVc8',
      slackbot: 'ZC28A29HvTjs4SCucd64ps'
    };

    /* 경량화된 썸네일·아이콘 매핑 (기존 미사용 대용량 Base64 제거로 JS 용량 약 88% 절감, Piper 16:9 원본 시각 유지) */
    const IMG = {
      piper: { i: DETAIL_THUMB_IMG.piper, s: "data:image/webp;base64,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" },
      palmata: { i: DETAIL_THUMB_IMG.palmata, s: 'https://play.vidyard.com/' + DEFAULT_VIDYARD_UUID.palmata + '.jpg' },
      slackbot: { i: DETAIL_THUMB_IMG.slackbot, s: 'https://play.vidyard.com/' + DEFAULT_VIDYARD_UUID.slackbot + '.jpg' },
      tableau: { i: DETAIL_THUMB_IMG.tableau, s: 'https://play.vidyard.com/' + DEFAULT_VIDYARD_UUID.tableau + '.jpg' }
    };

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

    /* 전역 window.onVidyardAPI를 절대 덮어쓰지 않고 안전하게 Vidyard V4 API 확보 */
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

    /* DOM 이동(appendChild)으로 인한 iOS 인앱 웹뷰 iframe 블랙아웃을 원천 차단하는 직접 렌더링 엔진 */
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

      /* 세일즈포스 네이티브 비디오 분석 컴포넌트 호환 유지 */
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

      /* 인앱 웹뷰에서 v4.js 스크립트나 핸드셰이크가 차단될 경우 독립형 Vidyard iframe으로 자동 복구 */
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

        /* 오프스크린에 먼저 생성되었을 수 있는 동일 UUID 잔여 인스턴스 정리 */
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

        /* 제자리에서 생성된 iframe의 로드 완료 보조 감지 */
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

      /* 4.6초 내에도 iframe이 생성되지 못하면 검은 화면 대신 독립형 플레이어로 즉시 복구 */
      setTimeout(() => {
        if (settled) return;
        if (!host.querySelector('iframe')) {
          mountStandaloneIframeFallback();
        } else {
          markReady();
        }
      }, 4600);
    }

    /* iOS Safari / 슬랙 인앱 브라우저 bfcache 복원 시 검은 화면 방지 재렌더링 */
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

    /* 노출 순서: Palmata, Piper, Tableau Studio, Slackbot */
    const ORDER = ['palmata', 'piper', 'tableau', 'slackbot'];
    AGENTS.sort((x, y) => ORDER.indexOf(x.id) - ORDER.indexOf(y.id));
    const BY = Object.fromEntries(AGENTS.map(a => [a.id, a]));

    /* CMS 네이티브 sf/text 블레이드(#*-cta)가 존재하면 텍스트·CTA 라벨 동기화 및 0px 호스트 클래스 부여 */
    function prepareAndSyncCtaBlades() {
      AGENTS.forEach(a => {
        const sec = findSectionByAnchors(CMS_CTA_ANCHORS[a.id]);
        if (!sec) return;
        const blade = sec.closest('[data-blade-name="sf/text"]') || sec.parentElement;
        if (blade) blade.classList.add('ai-cta-blade-host');

        /* 숨겨진 원본 트리거 버튼으로 키보드 Tab 포커스가 이동하지 않도록 방어 */
        const pbcBtn = sec.querySelector(':scope > .container > article > .text__blade-cta > .cta_container > pbc-button');
        if (pbcBtn) {
          pbcBtn.setAttribute('aria-hidden', 'true');
          pbcBtn.querySelectorAll('a, button').forEach(el => el.setAttribute('tabindex', '-1'));
        }

        /* sf/text에 입력된 제목/불릿/버튼 라벨이 있으면 데이터에 자동 반영 */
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

    /* ───── 사람 + 에이전트 카드 ───── */
    function pairCard(a) {
      const customBadge = CUSTOM_BADGE_IMG[a.id];
      if (customBadge) {
        return `<div class="tcard tcard-badge" style="--acc:${a.acc};--aci:${a.aci || '#fff'}"><img class="badge-full" src="${customBadge}" alt="${esc(a.name)}"></div>`;
      }
      return `<div class="tcard tcard-badge tcard-fallback" style="--acc:${a.acc};--aci:${a.aci || '#fff'}"><div class="idb"><span class="sl"></span><div class="tm">AI TEAM</div><div class="im"><img src="${IMG[a.id].i}" alt="${esc(a.name)}"></div><div class="bar">${SFLOGO}<b>salesforce</b></div></div></div>`;
    }

    /* ───── Piper 전용 인터랙티브 데모 (영상 스타일 썸네일 클릭 시 이동) ───── */
    function piperDemoHTML(a) {
      return `
        <a class="thumb piper-thumb" href="${esc(a.demo)}" target="_blank" rel="noopener" data-piper-go aria-label="${esc(a.name)} 인터랙티브 데모 체험하기">
          <img src="${IMG[a.id].s}" alt="${esc(a.name)} 인터랙티브 데모">
          <span class="play">${PLAY}</span>
          <span class="piper-pill">인터랙티브 데모 체험하기 ${EXT_ICON}</span>
        </a>`;
    }

    /* ───── 메인 페이지 캐러셀 & 하이라이트 & 팀 자리 ───── */
    if (hasHome) {
      /* 하단에 배치된 레거시 인라인 CRM 웹폼 블레이드(sf/offer) 숨김 (sf/text 모달 호스트는 CSS 0px 규칙으로 보호) */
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

    /* ───── 네이티브 모달 CTA 우선 실행 & 레거시 게이트 폼 폴백 ───── */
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
      /* 1순위: CMS 네이티브 sf/text 모달 CTA(이미 정보 저장된 유저는 모달 없이 즉시 완료 페이지 이동) */
      if (triggerNativeCtaModal(id)) return;

      /* 2순위: 레거시 sf/offer 인라인 웹폼을 커스텀 <dialog>에 마운트 */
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

      /* 아직 CMS offer-id가 연결되지 않은 팀원 안내 */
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

    /* ───── 별도 데모 페이지 이동 (같은 탭) ───── */
    function goDemoPage(id, stayOnCurrentPage) {
      const targetId = BY[id] ? id : ORDER[0];
      st.opened[targetId] = true;
      saveStorage(OPENED_KEY, st.opened);
      window.location.href = buildDemoUrl(targetId, stayOnCurrentPage);
    }

    /* ───── 공용 데모 페이지 렌더링 (?agent=...) ───── */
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

      /* 오프스크린 sf/oneup 블레이드를 모두 즉시 제거해 DOM 이동(appendChild)으로 인한 iframe 재로딩·블랙아웃 원천 차단 */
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

      /* #vid-slot 제자리에서 Vidyard V4 플레이어를 신규 렌더링 (DOM 이동 없음) */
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
