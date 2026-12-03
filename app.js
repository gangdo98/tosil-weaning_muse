/* 토실이 이유식 플래너 — 엄마 · 아빠 · 토실이 (출산 예정일 2027. 4. 12, 이유식 시작 2027. 10. 12)
   기존 토실이네 사이트와 같은 Firebase 프로젝트(tosil-family)의 실시간 DB를 써요.
   경로는 가족 사이트가 함께 쓰는 열린 영역 tosil_story/home/muse_weaning/ 이고,
   on('value') 로 구독해서 어느 폰·어느 브라우저에서 고쳐도 바로 반영돼요. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ── 기준일 ── */
  const DUE = new Date(2027, 3, 12); // 2027-04-12 출생
  const DUE_UTC = Date.UTC(2027, 3, 12);
  const WEAN = new Date(2027, 9, 12); // 2027-10-12 이유식 시작 (생후 6개월)
  const WEAN_UTC = Date.UTC(2027, 9, 12);

  /* ── 단계 데이터 ── */
  const STAGES = [
    { id: 'early', name: '초기', months: '6-7개월', range: '2027. 10. 12 - 2027. 12. 11', face: '🌾', color: 'pink',
      texture: '10배죽 · 곱게 간 퓨레', freq: '하루 1회', amount: '한 번에 30-80g',
      goal: '숟가락에 익숙해지기 · 새로운 맛 경험하기',
      foods: ['쌀미음', '소고기(철분)', '애호박', '청경채', '브로콜리', '감자', '고구마', '사과', '배'],
      tips: ['첫 일주일은 쌀미음 1-2숟갈부터, 오전에 먹여요', '새 재료는 한 번에 하나, 3일 동안 같은 재료로', '이 단계부터 1일 1회, 3회분씩 만들어 냉동해도 돼요'] },
    { id: 'mid', name: '중기', months: '8-9개월', range: '2027. 12. 12 - 2028. 2. 11', face: '🥕', color: 'blue',
      texture: '7배죽 · 부드럽게 으깬 형태', freq: '하루 2회', amount: '한 번에 80-120g',
      goal: '철분 음식 매일 · 손가락 음식 시작',
      foods: ['단호박', '당근', '닭고기', '두부', '오트밀', '바나나', '시금치', '양배추'],
      tips: ['혀를 위아래로 움직여 입천장에 대고 으깨는 연습을 해요', '손가락 음식(삶은 당근 스틱 등)을 작게 쥐어줘요', '수유와 이유식 비중이 비슷해지는 전환기예요'] },
    { id: 'late', name: '후기', months: '10-11개월', range: '2028. 2. 12 - 2028. 4. 11', face: '🍚', color: 'sage',
      texture: '5배죽-진밥 · 잘게 다진 부드러운 덩어리', freq: '하루 3회 + 간식', amount: '한 번에 120-160g',
      goal: '가족 식탁 합류 · 핑거푸드 본격화',
      foods: ['생선', '새우', '참깨', '버섯', '토마토', '오렌지', '치즈', '요거트'],
      tips: ['잇몸으로 씹는 연습 — 혀를 좌우로 움직여요', '어른 반찬을 싱겁게, 잘게 해서 함께 먹어요', '이유식이 주식, 모유·분유는 보조가 돼요'] },
    { id: 'done', name: '완료기', months: '12-15개월', range: '2028. 4. 12 - 2028. 7. 11', face: '🍽️', color: 'lav',
      texture: '연밥 · 잘게 자른 어른 음식', freq: '하루 3회 + 간식 1-2회', amount: '어른 1/3-1/2 분량',
      goal: '어른 식단으로의 다리 · 컵 사용 연습',
      foods: ['어른 반찬 싱겁게', '면', '빵', '견과류 가루', '계절 과일'],
      tips: ['진밥-된밥, 어른 식단의 순화 버전을 함께 먹어요', '숟가락·포크·컵 사용을 연습해요', '짠맛·단맛은 아직 피하고, 꿀은 돌 지나고 나서예요'] },
  ];

  /* ── 첫 재료 (18종) ── */
  const FOODS = [
    { id: 'rice', name: '쌀', face: '🌾', cat: '곡물', stage: 0, note: '가장 알레르기 위험이 낮은 첫 재료' },
    { id: 'beef', name: '소고기', face: '🥩', cat: '단백질', stage: 0, note: '철분 보충 — 6개월 전후 저장 철분이 바닥나요' },
    { id: 'zucchini', name: '애호박', face: '🥒', cat: '채소', stage: 0, note: '향이 가장 적어 첫 채소로 무난해요. 껍질·씨는 빼요' },
    { id: 'bokchoy', name: '청경채', face: '🥬', cat: '채소', stage: 0, note: '첫 이파리채소. 잎만, 짧게 데치고 물기를 짜요' },
    { id: 'broccoli', name: '브로콜리', face: '🥦', cat: '채소', stage: 0, note: '비타민C가 철분 흡수를 도와요. 봉오리만 써요' },
    { id: 'cucumber', name: '오이', face: '🥒', cat: '채소', stage: 0, note: '수분이 많고 맛이 연해요. 껍질·씨를 빼고 익혀요' },
    { id: 'sweetpotato', name: '고구마', face: '🍠', cat: '채소', stage: 0, note: '달달해서 잘 먹는 편. 곱게 으깨요' },
    { id: 'pumpkin', name: '단호박', face: '🎃', cat: '채소', stage: 0, note: '단맛이 있어 거부감이 적어요' },
    { id: 'potato', name: '감자', face: '🥔', cat: '채소', stage: 0, note: '포만감이 커요. 곱게 갈아요' },
    { id: 'carrot', name: '당근', face: '🥕', cat: '채소', stage: 1, note: '삶으면 달달해요. 중기부터 스틱으로도 줘요' },
    { id: 'apple', name: '사과', face: '🍎', cat: '과일', stage: 0, note: '익혀서 갈면 부드러워요' },
    { id: 'pear', name: '배', face: '🍐', cat: '과일', stage: 0, note: '수분이 많고 순해요' },
    { id: 'egg', name: '달걀', face: '🥚', cat: '알레르기 식품', stage: 0, allergen: true, note: '8대 알레르기 식품. 완숙 전란 10g으로 3일 테스트해요' },
    { id: 'wheat', name: '밀가루', face: '🌾', cat: '알레르기 식품', stage: 0, allergen: true, note: '8대 알레르기 식품. 푹 익혀서 3일 테스트해요' },
    { id: 'peanut', name: '땅콩버터', face: '🥜', cat: '알레르기 식품', stage: 1, allergen: true, note: '8대 알레르기 식품. 묽게 풀어서 소량으로 3일 테스트해요' },
    { id: 'sesame', name: '참깨', face: '🌰', cat: '알레르기 식품', stage: 1, allergen: true, note: '8대 알레르기 식품. 갈아서 소량으로 테스트해요' },
    { id: 'fish', name: '생선', face: '🐟', cat: '알레르기 식품', stage: 1, allergen: true, note: '8대 알레르기 식품. 흰살생선부터, 가시를 꼭 확인해요' },
    { id: 'shrimp', name: '새우', face: '🦐', cat: '알레르기 식품', stage: 1, allergen: true, note: '8대 알레르기 식품. 후기부터 소량으로 테스트해요' },
  ];
  const FOOD_CATS = ['곡물', '단백질', '채소', '과일', '알레르기 식품'];
  const ST_LABEL = { none: '아직', testing: '테스트 중', passed: '통과 ✅', reaction: '반응 있음 ⚠️' };

  /* ── 레시피 (재료 5가지 이하) ── */
  const RECIPES = [
    { name: '쌀미음', face: '🌾', color: 'pink', stage: '초기', tag: '첫 이유식',
      ing: ['쌀 30g', '물 300ml'],
      steps: ['쌀을 불려 곱게 갈아요.', '물 300ml(10배)와 함께 약불에서 저어가며 끓여요.', '체에 한 번 거르면 더 부드러워요.'] },
    { name: '소고기 애호박죽', face: '🥩', color: 'sage', stage: '초기', tag: '철분',
      ing: ['쌀 30g', '소고기 10g', '애호박 10g', '물 240ml'],
      steps: ['소고기는 핏물을 가볍게만 빼고 삶아 곱게 갈아요.', '애호박은 껍질·씨를 빼고 삶아요.', '쌀미음에 섞어 8배죽 농도로 끓여요.'] },
    { name: '단호박죽', face: '🎃', color: 'orange', stage: '초기-중기', tag: '달달',
      ing: ['단호박 35g', '쌀 30g', '물 210ml'],
      steps: ['단호박은 씨를 긁어내고 삶아 곱게 으깨요.', '쌀미음과 섞어 7배죽으로 끓여요.', '단맛이 있어 거부감이 적어요.'] },
    { name: '고구마죽', face: '🍠', color: 'orange', stage: '초기-중기', tag: '달달',
      ing: ['고구마 40g', '쌀 30g', '물 210ml'],
      steps: ['고구마는 껍질을 벗기고 삶아 으깨요.', '쌀미음과 섞어요.', '처음엔 곱게, 중기부터는 알갱이를 조금 남겨요.'] },
    { name: '브로콜리 닭고기죽', face: '🥦', color: 'blue', stage: '중기', tag: '철분+비타민C',
      ing: ['닭고기 15g', '브로콜리 10g', '쌀 30g', '물 210ml'],
      steps: ['닭고기는 삶아 잘게 다져요.', '브로콜리는 봉오리만 짧게 데쳐요.', '7배죽에 섞어 끓여요. 비타민C가 철분 흡수를 도와요.'] },
    { name: '당근 감자죽', face: '🥕', color: 'blue', stage: '중기', tag: '손가락 음식도 가능',
      ing: ['당근 15g', '감자 20g', '쌀 30g', '물 210ml'],
      steps: ['당근·감자는 삶아 으깨요.', '7배죽과 섞어요.', '삶은 당근을 스틱으로 썰어 쥐어줘도 좋아요.'] },
    { name: '사과 배 퓨레', face: '🍎', color: 'pink', stage: '초기', tag: '간식',
      ing: ['사과 20g', '배 20g'],
      steps: ['사과·배는 껍질을 벗기고 익혀요.', '곱게 갈아 퓨레로 만들어요.', '이유식 사이 간식이나 디저트로 좋아요.'] },
    { name: '바나나 땅콩 매시', face: '🍌', color: 'lav', stage: '중기', tag: '땅콩 테스트 통과 후',
      ing: ['바나나 30g', '땅콩버터 5g', '물 10ml'],
      steps: ['땅콩 테스트를 먼저 통과했는지 확인해요.', '땅콩버터는 물에 묽게 풀어요.', '으깬 바나나와 섞어요.'] },
    { name: '단호박 당근스틱', face: '🥕', color: 'sage', stage: '중기-후기', tag: '자기주도',
      ing: ['단호박 35g', '당근 15g', '밀가루 5g', '쌀가루 5g'],
      steps: ['단호박·당근을 삶아 으깨요.', '밀가루·쌀가루를 섞어 스틱 모양으로 만들어요.', '팬에 살짝 구워 쥐기 좋게 줘요. 밀 테스트 통과 후예요.'] },
    { name: '달걀찜', face: '🥚', color: 'lav', stage: '중기-후기', tag: '달걀 테스트 통과 후',
      ing: ['달걀 1개', '물 50ml', '당근 10g'],
      steps: ['달걀 테스트를 먼저 통과했는지 확인해요.', '달걀을 풀어 물과 섞어요.', '당근을 잘게 넣어 찜기에 쪄요.'] },
  ];

  /* ── 첫 5주 식단표 (2027-10-12 시작, 점심 1회) ── */
  const SAMPLE_WEEKS = [
    ['쌀미음 30g', '쌀미음 30g', '쌀미음 30g', '쌀미음 30g + 소고기 10g', '쌀미음 30g + 소고기 10g', '쌀미음 30g + 소고기 10g', '쌀미음 30g + 소고기 10g'],
    ['쌀미음 30g + 소고기 10g + 애호박 10g', '쌀미음 30g + 소고기 10g + 애호박 10g', '쌀미음 30g + 소고기 10g + 애호박 10g', '쌀미음 30g + 소고기 10g + 애호박 10g + 청경채 10g (8배죽)', '쌀미음 30g + 소고기 10g + 애호박 10g + 청경채 10g (8배죽)', '쌀미음 30g + 소고기 10g + 애호박 10g + 청경채 10g (8배죽)', '쌀미음 30g + 소고기 10g + 애호박 10g + 청경채 10g (8배죽)'],
    ['쌀미음 30g + 소고기 10g + 청경채 10g + 브로콜리 10g', '쌀미음 30g + 소고기 10g + 청경채 10g + 브로콜리 10g', '쌀미음 30g + 소고기 10g + 청경채 10g + 브로콜리 10g', '쌀미음 40g + 소고기 10g + 브로콜리 10g + 오이 10g', '쌀미음 40g + 소고기 10g + 브로콜리 10g + 오이 10g', '쌀미음 40g + 소고기 10g + 브로콜리 10g + 오이 10g', '쌀미음 40g + 소고기 10g + 브로콜리 10g (쉬는 날)'],
    ['쌀미음 40g + 소고기 10g + 오이 10g + 달걀 10g (달걀 테스트)', '쌀미음 40g + 소고기 10g + 오이 10g + 달걀 10g (달걀 테스트)', '쌀미음 40g + 소고기 10g + 오이 10g + 달걀 10g (달걀 테스트)', '쌀미음 50g + 소고기 10g + 애호박 10g + 달걀 10g + 밀가루 1숟갈 (밀 테스트)', '쌀미음 50g + 소고기 10g + 애호박 10g + 달걀 10g + 밀가루 1숟갈 (밀 테스트)', '쌀미음 50g + 소고기 10g + 애호박 10g + 달걀 10g + 밀가루 1숟갈 (밀 테스트)', '쌀미음 50g + 소고기 10g + 애호박 10g + 달걀 10g (쉬는 날)'],
    ['쌀미음 50g + 소고기 10g + 단호박 10g + 달걀 10g', '쌀미음 50g + 소고기 10g + 단호박 10g + 달걀 10g', '쌀미음 50g + 소고기 10g + 단호박 10g + 달걀 10g', '쌀미음 50g + 소고기 10g + 단호박 10g + 고구마 10g', '쌀미음 50g + 소고기 10g + 단호박 10g + 고구마 10g', '쌀미음 50g + 소고기 10g + 단호박 10g + 고구마 10g', '쌀미음 50g + 소고기 10g + 단호박 10g + 고구마 10g'],
  ];
  const SAMPLE_START = Date.UTC(2027, 9, 12); // 2027-10-12

  /* ── 저장소 ── */
  const LS_KEY = 'tosil.weaning_muse.v1';

  const store = {
    get(fb) { try { const v = localStorage.getItem(LS_KEY); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } },
    set(v) { try { localStorage.setItem(LS_KEY, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  let state = store.get(null) || { foods: {}, plan: {}, shop: [], meta: {} };
  state.foods = state.foods || {}; state.plan = state.plan || {}; state.shop = state.shop || []; state.meta = state.meta || {};
  const saveLocal = () => store.set(state);
  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ── 날짜 (Asia/Seoul) ── */
  function kstParts(d = new Date()) {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    const g = (t) => p.find((x) => x.type === t).value;
    return { y: +g('year'), m: +g('month'), d: +g('day') };
  }
  function dayKey(d = new Date()) { const p = kstParts(d); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; }
  function keyToDate(k) { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
  function addDays(k, n) { const dt = keyToDate(k); dt.setUTCDate(dt.getUTCDate() + n); return dt.toISOString().slice(0, 10); }
  function fmtDay(k) {
    const dt = keyToDate(k);
    const dow = ['일', '월', '화', '수', '목', '금', '토'][dt.getUTCDay()];
    return `${dt.getUTCFullYear()}년 ${dt.getUTCMonth() + 1}월 ${dt.getUTCDate()}일 ${dow}요일`;
  }
  function mondayOf(k) {
    const dt = keyToDate(k);
    const dow = (dt.getUTCDay() + 6) % 7; // 월요일=0
    dt.setUTCDate(dt.getUTCDate() - dow);
    return dt.toISOString().slice(0, 10);
  }
  function monthAge(todayUTC) {
    const ms = todayUTC - DUE_UTC;
    if (ms < 0) return -1;
    return Math.floor(ms / (1000 * 60 * 60 * 24 * 30.44));
  }
  function stageForAge(mo) {
    if (mo < 6) return -1;
    if (mo <= 7) return 0;
    if (mo <= 9) return 1;
    if (mo <= 11) return 2;
    if (mo <= 15) return 3;
    return 4; // 졸업
  }

  /* ── 토스트 · 동기화 표시 ── */
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('is-on');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('is-on'), 2200);
  }
  function paintSync(stateName, text) {
    const el = $('#syncState'); if (!el) return;
    el.dataset.state = stateName;
    $('.sync__text', el).textContent = text;
  }

  /* ── Firebase 실시간 동기화 (tosil-family · 가족 사이트가 함께 쓰는 열린 경로) ── */
  const FB_CONFIG = {
    apiKey: 'AIzaSyCvKMCwlJ-C0hgNQU_9mdWckhWciYa49js',
    authDomain: 'tosil-family.firebaseapp.com',
    databaseURL: 'https://tosil-family-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'tosil-family',
    storageBucket: 'tosil-family.firebasestorage.app',
    messagingSenderId: '1017568368990',
    appId: '1:1017568368990:web:f6a30f86556847b01957cf'
  };
  const FB_ROOT = 'tosil_story/home/muse_weaning';
  const SECTIONS = ['foods', 'plan', 'shop'];
  const SYNC_ON = '실시간 동기화 중 · 두 폰 함께 써요';
  const SYNC_ERR = '동기화 안 됨 · 지금은 이 기기에만 저장돼요';
  let db = null;
  const fbTimers = {};

  const fbRef = (path) => db.ref(FB_ROOT + (path ? '/' + path : ''));

  function initSync() {
    if (!window.firebase || typeof window.firebase.database !== 'function') { paintSync('err', SYNC_ERR); return; }
    try {
      const app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(FB_CONFIG);
      db = firebase.database(app);
    } catch (e) { paintSync('err', SYNC_ERR); return; }

    db.ref('.info/connected').on('value', (snap) => {
      const on = snap.val() === true;
      paintSync(on ? 'on' : 'off', on ? SYNC_ON : '연결 대기 중 · 곧 다시 연결돼요');
    });

    SECTIONS.forEach((section) => {
      fbRef(section).on('value', (snap) => {
        const remote = snap.val();
        if (!remote || typeof remote !== 'object') return;
        const rAt = Number(remote.updatedAt) || 0;
        const lAt = Number(state.meta[section]) || 0;
        if (rAt > lAt) {
          /* 빈 목록은 DB에서 사라지므로 null이면 비어 있는 것으로 봐요 */
          state[section] = remote.data == null ? (section === 'shop' ? [] : {}) : remote.data;
          state.meta[section] = rAt;
          saveLocal(); renderAll();
        } else if (lAt > rAt) {
          pushSection(section);
        }
      }, (err) => { console.warn('[weaning] ' + section + ' 동기화 실패', err && err.code); paintSync('err', SYNC_ERR); });
    });
  }

  function pushSection(section) {
    if (!db) return;
    state.meta[section] = Date.now();
    saveLocal();
    fbRef(section).set({ data: state[section], updatedAt: state.meta[section] })
      .catch(() => paintSync('err', SYNC_ERR));
  }
  function schedulePush(section) { clearTimeout(fbTimers[section]); fbTimers[section] = setTimeout(() => pushSection(section), 400); }

  /* ── 히어로 ── */
  function renderHero() {
    const today = kstParts();
    const todayUTC = Date.UTC(today.y, today.m - 1, today.d);
    const mo = monthAge(todayUTC);
    if (todayUTC < DUE_UTC) {
      const diff = Math.round((DUE_UTC - todayUTC) / 86400000);
      $('#heroDday').textContent = `출산 예정일 D-${diff}`;
      $('#heroSub').textContent = `2027. 4. 12 만나요 · 이유식은 2027. 10. 12부터`;
      $('#heroFill').style.width = '0%'; $('#heroTick').style.left = '0%';
      $('#heroProg').textContent = `아직 만나기 전이에요 · 이유식 시작까지 ${Math.round((WEAN_UTC - todayUTC) / 86400000)}일`;
    } else if (todayUTC < WEAN_UTC) {
      const diff = Math.round((WEAN_UTC - todayUTC) / 86400000);
      $('#heroDday').textContent = `이유식 시작 D-${diff}`;
      $('#heroSub').textContent = `생후 ${mo}개월 · 2027. 10. 12 시작 예정`;
      const done = Math.round((todayUTC - DUE_UTC) / 86400000);
      $('#heroFill').style.width = (done / 183 * 100).toFixed(1) + '%';
      $('#heroTick').style.left = (done / 183 * 100).toFixed(1) + '%';
      $('#heroProg').textContent = `생후 ${done}일 · 이유식까지 ${diff}일 · 초기 식단표를 미리 봐두세요`;
    } else {
      const si = stageForAge(mo);
      if (si === 4) {
        $('#heroDday').textContent = '이유식 졸업 🎓';
        $('#heroSub').textContent = `생후 ${mo}개월 · 이제 어른 식단으로`;
        $('#heroFill').style.width = '100%'; $('#heroTick').style.left = '100%';
        $('#heroProg').textContent = '완료기까지 마쳤어요 · 가족 식탁에서 함께 먹어요';
      } else {
        const st = STAGES[si];
        $('#heroDday').textContent = `${st.name} 이유식 · 생후 ${mo}개월`;
        $('#heroSub').textContent = `${st.range} · ${st.texture} · ${st.freq}`;
        const stageStart = [WEAN_UTC, Date.UTC(2027, 11, 12), Date.UTC(2028, 1, 12), Date.UTC(2028, 3, 12)][si];
        const stageEnd = [Date.UTC(2027, 11, 11), Date.UTC(2028, 1, 11), Date.UTC(2028, 3, 11), Date.UTC(2028, 6, 11)][si];
        const pct = Math.min(100, Math.max(0, (todayUTC - stageStart) / (stageEnd - stageStart + 86400000) * 100));
        $('#heroFill').style.width = pct.toFixed(1) + '%';
        $('#heroTick').style.left = pct.toFixed(1) + '%';
        $('#heroProg').textContent = `${st.name} ${pct.toFixed(0)}% 진행 중 · 한 번에 ${st.amount}`;
      }
    }
  }

  /* ── 탭 ── */
  let activeTab = 'stages';
  let selectedStage = null;
  function switchTab(name) {
    activeTab = name;
    $$('.tab').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === name));
    $$('.panel').forEach((p) => p.classList.toggle('is-on', p.id === 'panel-' + name));
    renderAll();
  }

  /* ── 단계 로드맵 ── */
  function renderStages() {
    const todayUTC = Date.UTC(...Object.values(kstParts()).map((v, i) => (i === 1 ? v - 1 : v)));
    const mo = monthAge(todayUTC);
    const now = stageForAge(mo);
    if (selectedStage == null) selectedStage = now >= 0 && now <= 3 ? now : 0;
    $('#stageList').innerHTML = STAGES.map((st, i) => {
      const badge = i < now ? '완료' : i === now ? '지금 단계' : '예정';
      return `<button class="stage stage--${st.color} ${i === now ? 'is-now' : ''} ${i < now ? 'is-done' : ''}" data-stage="${i}" type="button">
        <span class="stage__face">${st.face}</span>
        <span><b>${st.name} · ${st.months}</b><small>${st.range}<br>${st.texture} · ${st.freq} · ${st.amount}</small></span>
        <span class="stage__badge">${badge}</span>
      </button>`;
    }).join('');
    $$('#stageList .stage').forEach((b) => b.addEventListener('click', () => { selectedStage = +b.dataset.stage; renderStages(); }));
    const st = STAGES[selectedStage];
    $('#stageDetail').innerHTML = `<div class="stage-detail">
      <h3>${st.face} ${st.name} 이유식 · ${st.months}</h3>
      <p class="note">${st.range} · 목표: ${st.goal}</p>
      <div class="kvs">
        <div class="kv"><b>질감</b>${esc(st.texture)}</div>
        <div class="kv"><b>횟수 · 양</b>${esc(st.freq)} · ${esc(st.amount)}</div>
      </div>
      <b style="display:block;margin-top:14px">추천 식재료</b>
      <ul>${st.foods.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <b style="display:block;margin-top:12px">이 단계에서 기억할 것</b>
      <ul>${st.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>`;
  }

  /* ── 첫 재료 ── */
  function foodState(id) { return state.foods[id] || { status: 'none', start: '', note: '' }; }
  function renderFoods() {
    const passed = FOODS.filter((f) => foodState(f.id).status === 'passed').length;
    const testing = FOODS.filter((f) => foodState(f.id).status === 'testing').length;
    $('#foodsProg').textContent = `통과 ${passed}/${FOODS.length} · 테스트 중 ${testing}개`;
    $('#foodCats').innerHTML = FOOD_CATS.map((cat) => {
      const items = FOODS.filter((f) => f.cat === cat);
      return `<div class="food-cat"><h3>${cat}</h3><div class="food-grid">${items.map((f) => {
        const s = foodState(f.id);
        return `<button class="food" data-food="${f.id}" data-st="${s.status}" type="button">
          <span class="food__face">${f.face}</span>
          <span><b>${f.name}${f.allergen ? ' ⚠️' : ''}</b><small>${esc(f.note)}</small></span>
          <span class="food__st">${ST_LABEL[s.status]}</span>
        </button>`;
      }).join('')}</div></div>`;
    }).join('');
    $$('#foodCats .food').forEach((b) => b.addEventListener('click', () => openFoodSheet(b.dataset.food)));
    const today = dayKey();
    const testingList = FOODS.filter((f) => foodState(f.id).status === 'testing');
    $('#testingList').innerHTML = testingList.length ? testingList.map((f) => {
      const s = foodState(f.id);
      const day = s.start ? Math.min(3, Math.max(1, Math.round((keyToDate(today) - keyToDate(s.start)) / 86400000) + 1)) : 1;
      const dots = '●'.repeat(day) + '○'.repeat(3 - day);
      return `<div class="test"><span>${f.face}</span><b>${f.name}</b><span class="daydots" title="테스트 ${day}일차">${dots}</span><span>${day}일차 / 3일</span>
        <button data-pass="${f.id}" type="button">3일 완료 → 통과</button></div>`;
    }).join('') : '<p class="empty">테스트 중인 재료가 없어요. 새 재료 하나를 골라 테스트를 시작해요.</p>';
    $$('#testingList [data-pass]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.pass; const s = foodState(id);
      state.foods[id] = { ...s, status: 'passed' }; saveLocal(); schedulePush('foods'); renderAll(); toast('통과했어요 🎉');
    }));
  }

  function openFoodSheet(id) {
    const f = FOODS.find((x) => x.id === id);
    const s = foodState(id);
    openSheet(`${f.face} ${f.name}`, f.face, `
      <p class="note">${esc(f.note)}${f.allergen ? ' <b>알레르기 식품이에요. 3일 테스트를 꼭 지켜요.</b>' : ''}</p>
      <div class="field"><span>상태</span><div class="seg" id="foodStatus">
        ${[['none', '아직 안 먹임'], ['testing', '테스트 중'], ['passed', '통과 ✅'], ['reaction', '반응 있음 ⚠️']].map(([v, l]) => `<button data-v="${v}" class="${s.status === v ? 'is-on' : ''}" type="button">${l}</button>`).join('')}
      </div></div>
      <div class="field"><span>테스트 시작일</span><input type="date" id="foodStart" value="${esc(s.start || dayKey())}"></div>
      <div class="field"><span>반응 메모 (발진·구토·설사·잘 먹음 등)</span><textarea id="foodNote" placeholder="예) 2일차 오전, 특별한 반응 없음. 잘 먹음.">${esc(s.note || '')}</textarea></div>
      <p class="hint">발진·구토·설사·호흡 곤란이 보이면 바로 중단하고 소아과에 상담하세요.</p>
      <div class="sheet__actions"><button class="btn btn--sage" id="foodSave" type="button">저장</button></div>
    `);
    let status = s.status;
    $$('#foodStatus button').forEach((b) => b.addEventListener('click', () => {
      status = b.dataset.v;
      $$('#foodStatus button').forEach((x) => x.classList.toggle('is-on', x === b));
    }));
    $('#foodSave').addEventListener('click', () => {
      state.foods[id] = { status, start: $('#foodStart').value || '', note: $('#foodNote').value.trim() };
      saveLocal(); schedulePush('foods'); closeSheet(); renderAll(); toast('저장했어요');
    });
  }

  /* ── 주간 식단 ── */
  let viewWeek = mondayOf(dayKey());
  function dayPlan(k) { return state.plan[k] || { meals: [], updatedAt: 0 }; }
  function renderPlan() {
    const start = viewWeek;
    const end = addDays(start, 6);
    $('#weekLabel').textContent = `${fmtDay(start)} 주`;
    const today = dayKey();
    $('#planList').innerHTML = [0, 1, 2, 3, 4, 5, 6].map((off) => {
      const k = addDays(start, off);
      const d = dayPlan(k);
      const slots = ['아침', '점심', '저녁'];
      const rows = slots.map((slot) => {
        const m = d.meals.find((x) => x.slot === slot);
        return `<div class="meal"><span class="meal__tag">${slot}</span>
          <div class="meal__body">${m
            ? `<div class="meal__menu">${esc(m.menu)}</div><div class="meal__meta">${m.grams ? esc(String(m.grams)) + 'g · ' : ''}${esc(m.reaction || '')}</div>${m.note ? `<div class="meal__note">${esc(m.note)}</div>` : ''}`
            : '<div class="meal__empty">아직 없어요</div>'}
          </div>
          <button data-meal="${k}|${slot}" type="button">${m ? '수정' : '기록'}</button></div>`;
      }).join('');
      return `<div class="day ${k === today ? 'is-today' : ''}"><h3>${fmtDay(k)}${k === today ? '<span>오늘</span>' : ''}</h3>${rows}</div>`;
    }).join('');
    $$('#planList [data-meal]').forEach((b) => b.addEventListener('click', () => {
      const [k, slot] = b.dataset.meal.split('|');
      openMealSheet(k, slot);
    }));
  }
  function openMealSheet(k, slot) {
    const d = dayPlan(k);
    const m = d.meals.find((x) => x.slot === slot) || { slot, menu: '', grams: '', reaction: '잘 먹음 😋', note: '' };
    openSheet(`${fmtDay(k)} · ${slot}`, '🥣', `
      <div class="field"><span>메뉴</span><input type="text" id="mealMenu" value="${esc(m.menu)}" placeholder="예) 쌀미음 30g + 소고기 10g" maxlength="80"></div>
      <div class="field"><span>먹은 양 (g)</span><input type="number" id="mealGrams" value="${esc(String(m.grams || ''))}" min="0" max="400" placeholder="예) 50"></div>
      <div class="field"><span>반응</span><div class="seg" id="mealReaction">
        ${['잘 먹음 😋', '조금 먹음 🙂', '거부했어요 😖', '발진·이상 ⚠️'].map((r) => `<button data-v="${r}" class="${m.reaction === r ? 'is-on' : ''}" type="button">${r}</button>`).join('')}
      </div></div>
      <div class="field"><span>메모</span><textarea id="mealNote" placeholder="예) 오전 10시, 10ml만 먹고 뱉음">${esc(m.note || '')}</textarea></div>
      <div class="sheet__actions">
        ${m.menu ? '<button class="btn btn--ghost" id="mealDelete" type="button">지우기</button>' : ''}
        <button class="btn btn--sage" id="mealSave" type="button">저장</button>
      </div>
    `);
    let reaction = m.reaction || '잘 먹음 😋';
    $$('#mealReaction button').forEach((b) => b.addEventListener('click', () => {
      reaction = b.dataset.v;
      $$('#mealReaction button').forEach((x) => x.classList.toggle('is-on', x === b));
    }));
    $('#mealSave').addEventListener('click', () => {
      const menu = $('#mealMenu').value.trim();
      if (!menu) { toast('메뉴를 적어주세요'); return; }
      const rec = { slot, menu, grams: +($('#mealGrams').value || 0) || '', reaction, note: $('#mealNote').value.trim() };
      const dd = dayPlan(k);
      const i = dd.meals.findIndex((x) => x.slot === slot);
      if (i >= 0) dd.meals[i] = rec; else dd.meals.push(rec);
      dd.updatedAt = Date.now(); state.plan[k] = dd;
      saveLocal(); schedulePush('plan'); closeSheet(); renderAll(); toast('저장했어요');
    });
    const del = $('#mealDelete');
    if (del) del.addEventListener('click', () => {
      const dd = dayPlan(k);
      dd.meals = dd.meals.filter((x) => x.slot !== slot);
      dd.updatedAt = Date.now(); state.plan[k] = dd;
      saveLocal(); schedulePush('plan'); closeSheet(); renderAll(); toast('지웠어요');
    });
  }
  function fillSamplePlan() {
    let filled = 0;
    SAMPLE_WEEKS.forEach((week, wi) => {
      week.forEach((menu, di) => {
        const dt = new Date(SAMPLE_START + (wi * 7 + di) * 86400000);
        const k = dt.toISOString().slice(0, 10);
        const d = dayPlan(k);
        if (!d.meals.find((x) => x.slot === '점심')) {
          d.meals.push({ slot: '점심', menu, grams: '', reaction: '', note: '첫 5주 식단표' });
          d.updatedAt = Date.now(); state.plan[k] = d; filled++;
        }
      });
    });
    saveLocal(); schedulePush('plan');
    viewWeek = mondayOf('2027-10-12');
    renderAll();
    toast(filled ? `첫 5주 식단표 ${filled}일 채웠어요` : '이미 채워져 있어요');
  }

  /* ── 레시피 ── */
  function renderRecipes() {
    $('#recipeList').innerHTML = RECIPES.map((r) => `<article class="recipe recipe--${r.color}">
      <div class="recipe__head"><span class="recipe__face">${r.face}</span><h3>${r.name}</h3><span class="recipe__tag">${r.stage} · ${r.tag}</span></div>
      <p><b>재료 ${r.ing.length}가지:</b> ${r.ing.map(esc).join(' · ')}</p>
      <ol>${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <button class="btn btn--ghost" data-recipe-menu="${esc(r.name)}" type="button">이번 주 식단에 넣기</button>
    </article>`).join('');
    $$('#recipeList [data-recipe-menu]').forEach((b) => b.addEventListener('click', () => {
      const k = dayKey();
      const d = dayPlan(k);
      const slot = d.meals.find((x) => x.slot === '점심') ? '저녁' : '점심';
      if (d.meals.find((x) => x.slot === slot)) { toast('오늘 해당 끼니가 이미 있어요'); return; }
      d.meals.push({ slot, menu: b.dataset.recipeMenu, grams: '', reaction: '', note: '레시피에서 넣음' });
      d.updatedAt = Date.now(); state.plan[k] = d;
      saveLocal(); schedulePush('plan'); toast(`오늘 ${slot}에 “${b.dataset.recipeMenu}”를 넣었어요`);
    }));
    calcPorridge();
  }
  function calcPorridge() {
    const rice = Math.max(5, Math.min(200, +($('#calcRice').value || 30)));
    const ratio = +($('#calcRatio').value || 7);
    const water = rice * ratio;
    $('#calcOut').textContent = `쌀 ${rice}g + 물 ${water}ml → 완성 약 ${rice + water}g (${ratio}배죽)`;
  }

  /* ── 장보기 ── */
  const SHOP_KEYWORDS = ['쌀미음', '쌀', '소고기', '애호박', '청경채', '브로콜리', '오이', '달걀', '밀가루', '단호박', '고구마', '감자', '당근', '사과', '배', '땅콩버터', '참깨', '생선', '새우', '닭고기', '두부', '바나나', '오트밀'];
  function renderShop() {
    const menus = [];
    for (let off = 0; off < 7; off++) {
      const d = dayPlan(addDays(viewWeek, off));
      d.meals.forEach((m) => menus.push(m.menu));
    }
    const auto = SHOP_KEYWORDS.filter((kw) => menus.some((menu) => menu.includes(kw)));
    const manual = state.shop;
    const rows = [
      ...auto.map((name) => ({ name, tag: '이번 주 식단', done: manual.some((x) => x.name === name && x.done), auto: true })),
      ...manual.filter((x) => !auto.includes(x.name)).map((x) => ({ ...x, tag: '직접 추가', auto: false })),
    ];
    $('#shopList').innerHTML = rows.length ? rows.map((r) => `<label class="shop ${r.done ? 'is-done' : ''}">
      <input type="checkbox" data-shop="${esc(r.name)}" ${r.done ? 'checked' : ''}>
      <b>${esc(r.name)}</b><small>${r.tag}</small>
      ${!r.auto ? `<button data-shop-del="${esc(r.name)}" type="button">지우기</button>` : ''}
    </label>`).join('') : '<p class="empty">이번 주 식단에 재료가 없어요. 식단을 채우거나 직접 추가해요.</p>';
    $$('#shopList [data-shop]').forEach((cb) => cb.addEventListener('change', () => {
      const name = cb.dataset.shop;
      const i = state.shop.findIndex((x) => x.name === name);
      if (i >= 0) state.shop[i].done = cb.checked;
      else state.shop.push({ id: uid(), name, done: cb.checked });
      saveLocal(); schedulePush('shop'); renderAll();
    }));
    $$('#shopList [data-shop-del]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault();
      state.shop = state.shop.filter((x) => x.name !== b.dataset.shopDel);
      saveLocal(); schedulePush('shop'); renderAll();
    }));
  }

  /* ── 입력 시트 공통 ── */
  let sheetSave = null;
  function openSheet(title, face, bodyHTML) {
    $('#sheetTitle').textContent = title;
    $('#sheetFace').textContent = face;
    $('#sheetBody').innerHTML = bodyHTML;
    $('#sheet').hidden = false;
  }
  function closeSheet() { $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; }

  /* ── 렌더 ── */
  function renderAll() {
    renderHero(); renderStages(); renderFoods(); renderPlan(); renderRecipes(); renderShop();
  }

  /* ── 이벤트 ── */
  $$('.tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $('#sheetClose').addEventListener('click', closeSheet);
  $('#sheetDim').addEventListener('click', closeSheet);
  $('#prevWeek').addEventListener('click', () => { viewWeek = addDays(viewWeek, -7); renderPlan(); renderShop(); });
  $('#nextWeek').addEventListener('click', () => { viewWeek = addDays(viewWeek, 7); renderPlan(); renderShop(); });
  $('#thisWeekBtn').addEventListener('click', () => { viewWeek = mondayOf(dayKey()); renderPlan(); renderShop(); });
  $('#samplePlanBtn').addEventListener('click', fillSamplePlan);
  $('#clearWeekBtn').addEventListener('click', () => {
    if (!confirm('이번 주 식단을 모두 지울까요?')) return;
    for (let off = 0; off < 7; off++) {
      const k = addDays(viewWeek, off);
      if (state.plan[k]) { state.plan[k] = { meals: [], updatedAt: Date.now() }; }
    }
    saveLocal(); schedulePush('plan'); renderAll(); toast('이번 주를 지웠어요');
  });
  $('#calcRice').addEventListener('input', calcPorridge);
  $('#calcRatio').addEventListener('change', calcPorridge);
  $('#shopAddForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#shopAddInput').value.trim();
    if (!name) return;
    if (!state.shop.some((x) => x.name === name)) state.shop.push({ id: uid(), name, done: false });
    $('#shopAddInput').value = '';
    saveLocal(); schedulePush('shop'); renderAll(); toast('장보기에 추가했어요');
  });

  /* ── 시작 ── */
  viewWeek = mondayOf(dayKey());
  renderAll();
  initSync();

  /* ── 맨 위로 버튼 ── */
  const toTop = $('#toTop');
  const onScroll = () => toTop.classList.toggle('is-on', window.scrollY > 320);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
})();
