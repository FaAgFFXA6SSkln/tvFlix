// ==UserScript==
// @name        tvFlixUserScirpt
// @include     /^https?:\/\/[^/]*(tvwiki|tvmon||hoohootv)[^/]*\/.*$/
// @grant        GM_xmlhttpRequest
// ==/UserScript==
//
// ==============================================================================================================
// 본 스크립트의 목적
// ==============================================================================================================
// 1. 웹사이트 내 불필요한 요소 포커스 비활성화
// 2. 웹사이트 요소 제거
// 3. 웹사이트 요소 추가
// 4. 웹사이트 요소 변경
// 5. 네이티브 인터랙션
// 6. 기타
// 7. 스마트폰 PIP 지원
// 8. 검색어 자동완성 기능: TMDB(The Move Database) Api 적용
// 9. 검색창, 카테고리 필터 관련 키 입력 오버라이드
// ==============================================================================================================
const isRunningOnTv = (navigator.userAgent.toLowerCase().includes("tv"));
const isWebBrowser = (typeof NativeApp == 'undefined');
var nextEpisodeLink = "";
var isOnlyVideo = false;
var videoThumbUrl = "";
var isVideoLoaded = false;
const pathname = window.location.pathname;
const pathSegments = pathname.split('/').filter(seg => seg !== '');
const pageNumber = pathSegments.length;
var thisEpisodeTitle = "";
var mainUrl = "https://hoohootv3.org";
const TMDB_API_KEY = '8c0ffa89de81017aeee4dba11012b5d6';

function removeByClassName(className) {
	const el = document.querySelector(className);
	if (el) el.remove();
}
function removeById(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}
function disableFocusById(id) {
	const el = document.getElementById(id);
	if (el) el.setAttribute('tabIndex', '-1');
}
function disableFocusByClassName(className) {
	const el = document.querySelector(className);
	if (el) el.setAttribute('tabindex', '-1');
}
function hideByClassName(className) {
	const el = document.querySelector(className);
	if (el) el.style.setProperty('display', 'none', 'important');
}
function hideById(id) {
	const el = document.getElementById(id);
	if (el) el.style.setProperty('display', 'none', 'important');
}

// ==============================================================================================================
// 2. 웹사이트 요소 제거
// ==============================================================================================================
(function() {


	//재생 페이지에서 회차가 하나밖에 없는 경우, 회차 영역 전체를 제거
	//재생 페이지에서 회차가 여러개인 경우, 다음화 자동재생을 위해 에피소드 제목을 목록 배열에 추가  
	if (pageNumber > 1) {  
		const target = document.querySelector('.episode-list');
		if (target) {
		const items = target.querySelectorAll('a');
		if ( items.length <= 1) {			
			target.remove();
			isOnlyVideo = true;
		}	
	}	  
  }


	//광고 제거
	
    const selectors = [
        "#siteHeader",
        "#sideMenu",
        ".site-banner-strip",
        ".site-footer",
        ".video-banner-area",
        ".watch-actions",
        ".filter-bar",
        ".watch-meta",
        ".watch-block:nth-of-type(3)",
        ".watch-block-head",
        ".watch-detail-list",
        ".rail-section.related-section",
        "#catalog-head",
        ".watch-backdrop",
        ".genre-tags",
        ".catalog-head",
        ".poster-info > span"
    ];

    function removeElements() {
        selectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(element => {
                element.remove();
            });
        });
    }

    // 최초 실행
    removeElements();

    // 동적으로 추가되는 요소도 감시
    const observer = new MutationObserver(removeElements);

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

})();
// ==============================================================================================================
// ==============================================================================================================

// ==============================================================================================================
// 네이티브 인터랙션
// ==============================================================================================================
//네이티브 호출 함수
(function() {
  'use strict'
  //네이티브에서 ESC혹은 뒤로가기 실행시 호출할 함수
  window.handleBackButton = function() {
    // 1. 검색창에서 ESC, 뒤로가기 눌렀을 때 동작
const searchLayer = document.getElementById('userscript-search');

if (searchLayer) {

    // 검색창 제거
    searchLayer.remove();

    // 검색창 CSS 제거
    document.getElementById('userscript-search-style')?.remove();

    // 현재 포커스 제거
    if (document.activeElement) {
        document.activeElement.blur();
    }

    return;
}

    // 2. 드롭다운 선택중 ESC, 뒤로가기 눌렀을 때 동작
    const layer2 = document.querySelector('.filter2_layer');
    if (layer2) {
      const computed = window.getComputedStyle(layer2);
      const hasActiveClass = layer2.classList && layer2.classList.contains('active');
      const displayVisible = (layer2.style.display && layer2.style.display !== 'none') || (computed.display && computed.display !== 'none');
      const visibilityVisible = (layer2.style.visibility && layer2.style.visibility !== 'hidden') || (computed.visibility && computed.visibility !== 'hidden');
      const offscreen = layer2.style.left && (layer2.style.left === '-9999px' || layer2.style.left.indexOf('-') === 0);
      const isOpen = hasActiveClass || (displayVisible && visibilityVisible && !offscreen);
      if (isOpen) {
        layer2.classList.remove('active');// 닫기: 사이트가 어떤 방식으로 열어놨든 안전하게 닫도록 여러 속성 설정
        // 원래 버튼으로 포커스 복귀
        var btn = document.querySelector('.filter2 .btn_filter')
        if (!btn) btn = document.querySelector('.filter2 .btn_filter2')
        btn.focus();
        btn.click();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }

    const layer = document.querySelector('.filter_layer');
    if (layer) {
      const computed = window.getComputedStyle(layer);
      const hasActiveClass = layer.classList && layer.classList.contains('active');
      const displayVisible = (layer.style.display && layer.style.display !== 'none') || (computed.display && computed.display !== 'none');
      const visibilityVisible = (layer.style.visibility && layer.style.visibility !== 'hidden') || (computed.visibility && computed.visibility !== 'hidden');
      const offscreen = layer.style.left && (layer.style.left === '-9999px' || layer.style.left.indexOf('-') === 0);
      const isOpen = hasActiveClass || (displayVisible && visibilityVisible && !offscreen);
      if (isOpen) {
        layer.classList.remove('active');// 닫기: 사이트가 어떤 방식으로 열어놨든 안전하게 닫도록 여러 속성 설정
        // 원래 버튼으로 포커스 복귀
        const btn = document.querySelector('.filter .btn_filter');
        btn.focus();
        btn.click();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }

    //3. 검색창이나 드롭다운 활성화 상태가 아닌 경우
    const host = location.hostname.replace(/^www\./, "");
    const path = window.location.pathname.replace(/\/$/, ""); // 끝의 / 제거
    NativeApp.showNativeMenu();
  }
})();
//네이티브로 변수 전송:TV(O)::Phone(O)::Web(X)
(function() {
  if (typeof NativeApp !== 'undefined') {
    NativeApp.setWebVar("iframe", "iframe");
  }

})();
//네이티브로 시청목록 정보 보내기: TV(O)::Phone(O)::Web(X)
(function() {
  if (isWebBrowser) return;
  function cleanTitle(str) {
    let s = str;

    // ---------------------------------------------------------
    // 0) "숫자 + 화" 로 끝나는지 검사하고 사전 처리
    // 예: "드라마 12화" → "드라마 12화"
    //     하지만 "드라마 12화 OST" 는 로직 적용 X (마지막이 "화"일 때만)
    // ---------------------------------------------------------
    // 패턴: 마지막 단어가 숫자+화 인지
    const lastWordMatch = s.match(/(\d+)화$/);
    if (lastWordMatch) {
        // 마지막 공백을 찾는다
        const lastSpaceIdx = s.lastIndexOf(" ");
        if (lastSpaceIdx !== -1) {
            s = s.substring(0, lastSpaceIdx);
        }
    }

    // ---------------------------------------------------------
    // 1) " 시즌" 포함 시, 해당 위치부터 뒤 모두 제거
    // ---------------------------------------------------------
    const idx = s.indexOf(" 시즌");
    if (idx !== -1) {
        s = s.substring(0, idx);
    }

    // ---------------------------------------------------------
    // 2) "(무자막)" 제거
    // ---------------------------------------------------------
    s = s.replace(/\(무자막\)/g, "");

    // ---------------------------------------------------------
    // 최종 정리
    // ---------------------------------------------------------
    return s.trim();
}
window.sendWatchListAddSignToNative = async function() {

    // ==========================================
    // 기본 정보
    // ==========================================

    const videoLink = window.location.href;

    const backdropImgTitle = thisEpisodeTitle
        .replace(/\s*시즌\s*\d+\s*/g, '')
        .replace(/\s*\d+\s*화\s*/g, '')
        .replace(/\s*\((?:무자막|자막)\)/g, '')
        .trim();

    NativeApp?.jsLog?.("[Userscript.js] 비디오 제목: " + thisEpisodeTitle);
    NativeApp?.jsLog?.("[Userscript.js] 백드롭 검색 제목: " + backdropImgTitle);


    // ==========================================
    // TMDB 설정
    // ==========================================
    const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w300';


    // ==========================================
    // TMDB 백드롭 검색
    // ==========================================

    async function getBackdropImage() {

        try {

            // 제목으로 검색
            const searchUrl =
                `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}` +
                `&language=ko-KR&query=${encodeURIComponent(backdropImgTitle)}`;

            const searchResponse = await fetch(searchUrl);
            const searchData = await searchResponse.json();

            // 검색 결과 중 백드롭 이미지가 있는 작품 선택
            const matchedItem = searchData.results?.find(item =>
                item.backdrop_path
            );

            if (matchedItem) {
                return TMDB_IMAGE_BASE + matchedItem.backdrop_path;
            }

            NativeApp?.jsLog?.("[Userscript.js] 검색 결과에 백드롭 이미지 없음");


            // ==========================================
            // 대체 이미지: 인기 콘텐츠 백드롭
            // ==========================================

            const fallbackUrl =
                `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_API_KEY}`;

            const fallbackResponse = await fetch(fallbackUrl);
            const fallbackData = await fallbackResponse.json();

            const fallbackItems = fallbackData.results?.filter(item =>
                item.backdrop_path
            );

            if (fallbackItems?.length) {

                const randomItem = fallbackItems[
                    Math.floor(Math.random() * fallbackItems.length)
                ];

                NativeApp?.jsLog?.("[Userscript.js] 대체 백드롭 이미지 사용");

                return TMDB_IMAGE_BASE + randomItem.backdrop_path;
            }

        } catch (error) {

            NativeApp?.jsLog?.("[Userscript.js] TMDB 이미지 검색 오류: " + error);

        }

        // TMDB 검색 실패 시 기존 썸네일 사용
        return videoThumbUrl || '';
    }


    // ==========================================
    // 이미지 검색 후 Native 전달
    // ==========================================

    const backdropImageUrl = await getBackdropImage();

    NativeApp?.jsLog?.("[Userscript.js] 최종 백드롭 URL: " + backdropImageUrl);

    if (typeof NativeApp !== 'undefined') {
        NativeApp.receiveVideoTitleLinkImage(
            thisEpisodeTitle,
            videoLink,
            backdropImageUrl
        );
    }

};
})();
// ==============================================================================================================
// ==============================================================================================================

// ==========================================
// 페이지 디자인
//// 전역 페이지
//////검색기능TMDB 자동완성 기능

(function () {
    'use strict';

    let autocompleteItems = [];
    let autocompleteIndex = -1;
    let autocompleteTimer = null;
    let lastSearchQuery = '';

    // ============================================
    // Kotlin에서 호출
    // ============================================

    window.openSearch = function () {

        // 이미 검색창이 열려 있으면 input에 포커스
        if (document.getElementById('userscript-search')) {
            document.getElementById('userscript-search-input')?.focus();
            return;
        }

        // ============================================
        // 이전 검색창 잔여 데이터 및 요소 초기화
        // ============================================

        clearTimeout(autocompleteTimer);

        autocompleteTimer = null;
        autocompleteItems = [];
        autocompleteIndex = -1;
        lastSearchQuery = '';

        document.getElementById('userscript-autocomplete')?.remove();
        document.getElementById('userscript-search-style')?.remove();

        // ============================================
        // CSS
        // ============================================

        const style = document.createElement('style');
        style.id = 'userscript-search-style';

        style.textContent = `
            #userscript-search {
                position: fixed;
                top: 20px;
                left: 50%;
                transform: translateX(-50%);

                display: flex;
                align-items: center;
                gap: 10px;

                width: max-content;
                max-width: calc(100vw - 24px);
                box-sizing: border-box;

                padding: 20px;

                background: #222;
                border: 2px solid #555;
                border-radius: 10px;

                z-index: 999999;
            }

            #userscript-search-input {
                width: 500px;
                max-width: calc(100vw - 145px);
                min-width: 0;
                flex: 1;

                height: 60px;

                padding: 0 15px;
                box-sizing: border-box;

                border: none;
                border-radius: 5px;

                background: #222 !important;
                color: #fff !important;

                font-size: 26px;
                outline: none;

                caret-color: #fff;
            }

            #userscript-search-input::placeholder {
                color: #fff !important;
                opacity: 0.6;
            }

            #userscript-search-input:focus {
                outline: 3px solid #FFD700;
            }

            #userscript-voice-button {
                width: 65px;
                min-width: 65px;
                height: 60px;
                flex-shrink: 0;

                border: 2px solid #666;
                border-radius: 5px;

                background: #333;
                color: white;

                font-size: 30px;
                cursor: pointer;
            }

            #userscript-voice-button:focus {
                outline: 3px solid #FFD700;
            }

            /* 자동완성 목록 */
            #userscript-autocomplete {
                position: fixed;
                display: none;

                max-height: 250px;
                overflow-y: auto;

                background: #111;
                border: 1px solid #555;
                border-radius: 5px;

                z-index: 1000000;
                box-sizing: border-box;
                color: #fff;
            }

            .tmdb-autocomplete-item {
                min-height: 48px;
                padding: 10px 15px;
                box-sizing: border-box;

                display: flex;
                align-items: center;

                background: #111;
                color: #fff;

                font-size: 20px;
                border-bottom: 1px solid #333;
            }

            .tmdb-autocomplete-item.selected {
                outline: 3px solid #FFD700;
                outline-offset: -3px;
                background: #552E00;
                color: #fff;
            }
        `;

        document.head.appendChild(style);

        // ============================================
        // 검색창 생성
        // ============================================

        const searchBox = document.createElement('div');
        searchBox.id = 'userscript-search';

        searchBox.innerHTML = `
            <input
                id="userscript-search-input"
                type="text"
                placeholder="검색어를 입력하세요"
                autocomplete="off"
                autocorrect="off"
                autocapitalize="off"
                spellcheck="false"
            >

            <button
                id="userscript-voice-button"
                type="button"
                tabindex="0"
                aria-label="음성 검색"
            >🎤</button>
        `;

        document.body.appendChild(searchBox);

        const input = document.getElementById(
            'userscript-search-input'
        );

        const voiceButton = document.getElementById(
            'userscript-voice-button'
        );

        // ============================================
        // 자동완성 목록 생성
        // ============================================

        const autocomplete = document.createElement('div');
        autocomplete.id = 'userscript-autocomplete';

        document.body.appendChild(autocomplete);

        // ============================================
        // 검색창 제거 감지
        // ============================================

        const searchObserver = new MutationObserver(() => {

            if (!document.getElementById('userscript-search')) {

                clearTimeout(autocompleteTimer);

                autocompleteTimer = null;
                autocompleteItems = [];
                autocompleteIndex = -1;
                lastSearchQuery = '';

                autocomplete.remove();
                style.remove();

                searchObserver.disconnect();
            }
        });

        searchObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        // ============================================
        // 자동완성 위치
        // ============================================

        function updateAutocompletePosition() {
            const rect = input.getBoundingClientRect();

            autocomplete.style.left = rect.left + 'px';
            autocomplete.style.top = (rect.bottom + 8) + 'px';
            autocomplete.style.width = rect.width + 'px';
        }

        // ============================================
        // 자동완성 숨기기
        // ============================================

        function hideAutocomplete() {
            autocomplete.style.display = 'none';
            autocomplete.innerHTML = '';

            autocompleteItems = [];
            autocompleteIndex = -1;
        }

        // ============================================
        // 검색
        // ============================================

        function search(keyword = input.value.trim()) {

            if (!keyword) {
                input.focus();
                return;
            }

            const url =
                mainUrl + '/search.php?q=' +
                encodeURIComponent(keyword);

            location.href = url;
        }

        // ============================================
        // TMDB 검색 요청
        // ============================================

        function fetchTMDB(query) {

            if (!query) {
                hideAutocomplete();
                return;
            }

            if (
                typeof NativeApp !== 'undefined' &&
                typeof NativeApp.searchTmdb === 'function'
            ) {
                lastSearchQuery = query;
                NativeApp.searchTmdb(query);
            }
        }

        // ============================================
        // TMDB 결과 수신
        // ============================================

        window.receiveTmdbData = function (jsonString) {

            try {

                // 검색창이 닫힌 상태라면 무시
                if (!document.getElementById('userscript-search')) {
                    return;
                }

                // 오래된 검색 결과 무시
                if (input.value.trim() !== lastSearchQuery) {
                    return;
                }

                const data = typeof jsonString === 'string'
                    ? JSON.parse(jsonString)
                    : jsonString;

                autocompleteItems = (data.results || [])
                    .filter(item =>
                        (item.media_type === 'movie' ||
                         item.media_type === 'tv') &&
                        (item.title || item.name)
                    )
                    .slice(0, 10);

                renderAutocomplete();

            } catch (error) {

                NativeApp?.jsLog?.(
                    '[TMDB 자동완성] 오류: ' + error
                );

            }
        };

        // ============================================
        // 자동완성 렌더링
        // ============================================

        function renderAutocomplete() {

            autocomplete.innerHTML = '';
            autocompleteIndex = -1;

            if (!autocompleteItems.length) {
                hideAutocomplete();
                return;
            }

            autocompleteItems.forEach((item, index) => {

                const row = document.createElement('div');

                row.className = 'tmdb-autocomplete-item';
                row.textContent = item.title || item.name;

                row.addEventListener('mouseenter', () => {
                    highlightAutocomplete(index);
                });

                row.addEventListener('click', () => {
                    selectAutocomplete(index);
                });

                autocomplete.appendChild(row);
            });

            updateAutocompletePosition();
            autocomplete.style.display = 'block';
        }

        // ============================================
        // 선택 효과 (실제 포커스 이동 없음)
        // ============================================

        function highlightAutocomplete(index) {

            [...autocomplete.children].forEach((item, i) => {
                item.classList.toggle('selected', i === index);
            });

            autocompleteIndex = index;

            autocomplete.children[index]?.scrollIntoView({
                block: 'nearest'
            });
        }

        // ============================================
        // 자동완성 선택
        // ============================================

        function selectAutocomplete(index) {

            const item = autocompleteItems[index];

            if (!item) return;

            const title = item.title || item.name;

            input.value = title;

            hideAutocomplete();

            search(title);
        }

        // ============================================
        // 음성 검색
        // ============================================

        voiceButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (
                typeof NativeApp !== 'undefined' &&
                typeof NativeApp.startVoiceSearch === 'function'
            ) {
                NativeApp.startVoiceSearch();
            } else {
                NativeApp?.jsLog?.(
                    '음성 검색 기능을 찾을 수 없습니다.'
                );
            }
        });

        // ============================================
        // 입력값 변경 및 TMDB 자동완성
        // ============================================

        input.addEventListener('input', () => {

            if (
                typeof NativeApp !== 'undefined' &&
                NativeApp.jsLog
            ) {
                NativeApp.jsLog(
                    '검색 입력값: ' + input.value
                );
            }

            clearTimeout(autocompleteTimer);

            const query = input.value.trim();

            if (!query) {
                lastSearchQuery = '';
                hideAutocomplete();
                return;
            }

            // 이전 결과가 새 검색어에 표시되지 않도록 초기화
            hideAutocomplete();

            autocompleteTimer = setTimeout(() => {
                fetchTMDB(query);
            }, 300);
        });

        // ============================================
        // DPAD 이동 및 검색 실행
        // ============================================

        input.addEventListener('keydown', (e) => {

            const isDown =
                e.key === 'ArrowDown' || e.keyCode === 20;

            const isUp =
                e.key === 'ArrowUp' || e.keyCode === 19;

            const isRight =
                e.key === 'ArrowRight' || e.keyCode === 22;

            const isSearchKey =
                e.key === 'Enter' ||
                e.code === 'Enter' ||
                e.code === 'NumpadEnter' ||
                e.key === 'Select' ||
                e.keyCode === 23 ||
                e.keyCode === 66;

            // 아래 방향키 → 자동완성 다음 항목
            if (isDown && autocomplete.style.display === 'block') {

                e.preventDefault();
                e.stopPropagation();

                highlightAutocomplete(
                    autocompleteIndex < autocompleteItems.length - 1
                        ? autocompleteIndex + 1
                        : 0
                );

                return;
            }

            // 위 방향키 → 자동완성 이전 항목
            if (isUp && autocomplete.style.display === 'block') {

                e.preventDefault();
                e.stopPropagation();

                highlightAutocomplete(
                    autocompleteIndex > 0
                        ? autocompleteIndex - 1
                        : autocompleteItems.length - 1
                );

                return;
            }

            // 오른쪽 방향키 → 마이크 버튼
            if (isRight) {

                e.preventDefault();
                e.stopPropagation();

                voiceButton.focus();
                return;
            }

            // Enter → 선택 항목 또는 일반 검색
            if (isSearchKey) {

                e.preventDefault();
                e.stopPropagation();

                if (
                    autocomplete.style.display === 'block' &&
                    autocompleteIndex >= 0
                ) {
                    selectAutocomplete(autocompleteIndex);
                } else {
                    search();
                }
            }
        });

        // ============================================
        // 마이크 버튼 키 입력
        // ============================================

        voiceButton.addEventListener('keydown', (e) => {

            // 왼쪽 방향키 → 입력창
            if (
                e.key === 'ArrowLeft' ||
                e.keyCode === 21
            ) {
                e.preventDefault();
                e.stopPropagation();

                input.focus();
                return;
            }

            // CENTER / ENTER → 음성 검색
            if (
                e.key === 'Enter' ||
                e.keyCode === 23 ||
                e.keyCode === 66
            ) {
                e.preventDefault();
                e.stopPropagation();

                voiceButton.click();
            }
        });

        // ============================================
        // 검색창 외부 클릭 시 자동완성 닫기
        // ============================================

        document.addEventListener('mousedown', (e) => {

            if (
                !autocomplete.contains(e.target) &&
                e.target !== input
            ) {
                hideAutocomplete();
            }
        });

        // ============================================
        // 검색창이 열리면 포커스
        // ============================================

        requestAnimationFrame(() => {

            updateAutocompletePosition();

            if (voiceButton) {
                voiceButton.focus();
            } else {
                input.focus();
            }
        });
    };

    // ============================================
    // Kotlin에서 음성인식 결과 수신
    // ============================================

    window.onVoiceRecognized = function (text) {

        if (!text || !text.trim()) return;

        const input = document.getElementById(
            'userscript-search-input'
        );

        const keyword = text.trim();

        if (input) {
            input.value = keyword;
        }

        const url =
            mainUrl + '/search.php?q=' +
            encodeURIComponent(keyword);

        location.href = url;
    };

})();

//// 메인 페이지 : Netflix 스타일 카드 디자인
(function () {
    'use strict';
    if (pageNumber !== 0) return;

	const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w780';

    const links = [
        '/browse/kor_movie',
        '/browse/drama',
        '/browse/ent',
        '/browse/sisa',
        '/browse/movie',
        '/browse/world',
        '/browse/ott_ent',
        '/browse/animation'
    ];

    const names = [
        '영화',
        '드라마',
        '예능',
        '시사',
        '외국 영화',
        '외국 드라마',
        '외국 예능/시사',
        '애니메이션'
    ];

    const marks = [
        'MOVIE',
        'DRAMA',
        'SHOW',
        'NEWS',
        'CINEMA',
        'SERIES',
        'LIVE',
        'ANIME'
    ];

    // 기존 레이아웃 제거
    document.getElementById('body_wrap')?.remove();
    document.querySelector('.tv-container')?.remove();

    // 기존 스타일 제거
    document.getElementById('main-card-style')?.remove();

    const style = document.createElement('style');
    style.id = 'main-card-style';

    style.textContent = `
        html,
        body {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: 100% !important;
            overflow: hidden !important;
            background: #000000 !important;
        }

        .tv-container {
            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100vh;

            display: flex;
            align-items: center;
            justify-content: center;

            background: #000000;
            z-index: 999999;
        }

        .tv-grid {
            display: grid;

            grid-template-columns: repeat(4, minmax(0, 1fr));
            grid-template-rows: repeat(2, minmax(0, 1fr));

            gap: 16px;

            width: 92%;
            max-width: 1600px;
            height: 70%;
        }

        @media (orientation: portrait) {
            .tv-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
                grid-template-rows: repeat(4, minmax(0, 1fr));

                width: 90%;
                height: 85%;
            }
        }

        /* =====================================
           카드 기본 디자인
        ===================================== */

        .tv-card {
            position: relative;
            isolation: isolate;
            overflow: hidden;

            min-width: 0;
            min-height: 0;

            border-radius: 10px;

            display: flex;
            align-items: flex-end;

            padding: 24px;
            box-sizing: border-box;

            color: #fff;
            cursor: pointer;
            user-select: none;

            outline: none;

            transform: translateZ(0);

            transition:
                transform 0.12s ease,
                background-color 0.12s ease;

            will-change: transform;
        }

        /* 배경 장식 */
        .tv-card::before {
            content: attr(data-mark);

            position: absolute;
            z-index: -1;

            right: -12px;
            top: 50%;

            transform: translateY(-50%);

            font-size: clamp(42px, 6vw, 100px);
            font-weight: 900;
            letter-spacing: -5px;

            color: rgba(255, 255, 255, 0.10);
            white-space: nowrap;

            pointer-events: none;
        }

        /* 하단 어두운 그라데이션 */
		.tv-card::after {
			content: '';

			position: absolute;
			inset: 0;
			z-index: -1;

			background:
				linear-gradient(
					0deg,
					rgba(0, 0, 0, 0.85) 0%,
					rgba(0, 0, 0, 0.35) 35%,
					rgba(0, 0, 0, 0.05) 75%,
					transparent 100%
				);

			pointer-events: none;
		}

        /* 카테고리별 배경 */
        .tv-card:nth-child(1) {
            background:
                radial-gradient(ellipse at 80% 20%, #a52b35, transparent 65%),
                linear-gradient(135deg, #35151b, #171717);
        }

        .tv-card:nth-child(2) {
            background:
                radial-gradient(ellipse at 80% 20%, #365b85, transparent 65%),
                linear-gradient(135deg, #17283d, #171717);
        }

        .tv-card:nth-child(3) {
            background:
                radial-gradient(ellipse at 80% 20%, #a36b2c, transparent 65%),
                linear-gradient(135deg, #493019, #171717);
        }

        .tv-card:nth-child(4) {
            background:
                radial-gradient(ellipse at 80% 20%, #347b78, transparent 65%),
                linear-gradient(135deg, #153a39, #171717);
        }

        .tv-card:nth-child(5) {
            background:
                radial-gradient(ellipse at 80% 20%, #7652a0, transparent 65%),
                linear-gradient(135deg, #30203e, #171717);
        }

        .tv-card:nth-child(6) {
            background:
                radial-gradient(ellipse at 80% 20%, #376d9a, transparent 65%),
                linear-gradient(135deg, #172d43, #171717);
        }

        .tv-card:nth-child(7) {
            background:
                radial-gradient(ellipse at 80% 20%, #a04b65, transparent 65%),
                linear-gradient(135deg, #401d2c, #171717);
        }

        .tv-card:nth-child(8) {
            background:
                radial-gradient(ellipse at 80% 20%, #7352a5, transparent 65%),
                linear-gradient(135deg, #2b2044, #171717);
        }



        /* 카드 제목 */
		.tv-card-title {
			position: relative;
			z-index: 1;

			font-size: clamp(18px, 2vw, 30px);
			font-weight: 800;
			letter-spacing: -1px;

			color: #fff;
			word-break: keep-all;

			/* 글자 시인성 강화 */
			text-shadow:
				0 2px 4px rgba(0, 0, 0, 0.9),
				0 4px 10px rgba(0, 0, 0, 0.65),
				0 0 2px rgba(0, 0, 0, 1);
		}

        /* 카드 하단 장식선 */
        .tv-card-line {
            position: absolute;
            bottom: 0;
            left: 0;

            width: 36px;
            height: 4px;

            background: #E50914;
        }

        /* =====================================
           기존 포커스 효과 유지
        ===================================== */

        .tv-card:focus {
            transform: scale(1.05) translateZ(0);
            background-color: #3a3a3a;
        }

        .tv-card:hover {
            transform: none;
        }
    `;

    document.head.appendChild(style);
	
	
	
// ==========================================
// TMDB 카테고리별 배경 이미지
// ==========================================

async function loadCardBackgrounds() {

    const cards = document.querySelectorAll('.tv-card');

	const categories = [
		// 1. 한국 영화
		{
			type: 'movie',
			params: {
				with_origin_country: 'KR',
				sort_by: 'popularity.desc'
			}
		},

		// 2. 한국 드라마
		{
			type: 'tv',
			params: {
				with_origin_country: 'KR',
				with_genres: '18',
				sort_by: 'popularity.desc'
			}
		},

		// 3. 한국 예능
		{
			type: 'tv',
			params: {
				with_origin_country: 'KR',
				with_genres: '10764|10767',
				sort_by: 'popularity.desc'
			}
		},

		// 4. 한국 시사·다큐
		{
			type: 'tv',
			params: {
				with_origin_country: 'KR',
				with_genres: '10763|99',
				sort_by: 'popularity.desc'
			}
		},

		// 5. 외국 영화
		{
			type: 'movie',
			params: {
				without_origin_country: 'KR',
				sort_by: 'popularity.desc'
			}
		},

		// 6. 외국 드라마
		{
			type: 'tv',
			params: {
				without_origin_country: 'KR',
				with_genres: '18',
				sort_by: 'popularity.desc'
			}
		},

		// 7. 외국 예능·시사
		{
			type: 'tv',
			params: {
				without_origin_country: 'KR',
				with_genres: '10763|99',
				sort_by: 'popularity.desc'
			}
		},

		// 8. 외국 애니메이션
		{
			type: 'movie',
			params: {
				with_genres: '16',
				without_origin_country: 'KR',
				sort_by: 'popularity.desc'
			}
		}
	];
    const requests = categories.map(async (category, index) => {

        try {

            const params = new URLSearchParams({
                api_key: TMDB_API_KEY,
                language: 'ko-KR',
                page: '1',
                ...category.params
            });

            const url =
                `https://api.themoviedb.org/3/discover/${category.type}?${params}`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`TMDB HTTP ${response.status}`);
            }

            const data = await response.json();

            const item = data.results?.find(result =>
                result.backdrop_path &&
                (!category.filter || category.filter(result))
            );

            if (!item) return;

            const imageUrl =
                TMDB_IMAGE_BASE + item.backdrop_path;

            const image = new Image();

            image.onload = () => {

                const card = cards[index];

                if (!card) return;

                card.style.backgroundImage =
                    `url("${imageUrl}")`;

                card.style.backgroundSize = 'cover';
                card.style.backgroundPosition = 'center';
            };

            image.src = imageUrl;

        } catch (error) {

            console.warn(
                `[TMDB] ${names[index]} 배경 이미지 로딩 실패`,
                error
            );

        }

    });

    await Promise.all(requests);
}
	
	
// ==========================================
// UI 효과음
// ==========================================

// ==========================================
// UI 효과음 - 빠른 반응 버전
// ==========================================
// ==========================================
// Netflix 스타일 UI 효과음
// ==========================================

const UISound = (() => {

    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    let audioContext = null;

    function init() {
        if (!audioContext && AudioContextClass) {
            audioContext = new AudioContextClass({
                latencyHint: 'interactive'
            });
        }

        if (audioContext?.state === 'suspended') {
            audioContext.resume();
        }
    }

    // 짧은 고음 클릭음
    function click(freq, duration, volume) {
        if (!audioContext || audioContext.state !== 'running') return;

        const now = audioContext.currentTime;

        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = 'sine';

        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(
            freq * 0.72,
            now + duration
        );

        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + duration
        );

        osc.connect(gain);
        gain.connect(audioContext.destination);

        osc.start(now);
        osc.stop(now + duration);
    }

    // 포커스 이동
    function move() {
        click(1250, 0.035, 0.035);
    }

    // 콘텐츠 선택
    function select() {
        click(900, 0.045, 0.045);

        setTimeout(() => {
            click(1350, 0.055, 0.035);
        }, 35);
    }

    return {
        init,
        move,
        select
    };

})();

function createLayout() {
    const fragment = document.createDocumentFragment();

    const container = document.createElement('div');
    container.className = 'tv-container';

    const grid = document.createElement('div');
    grid.className = 'tv-grid';

    let firstCard = null;

    for (let i = 0; i < names.length; i++) {
        const card = document.createElement('div');

        card.className = 'tv-card';
        card.tabIndex = 0;
        card.dataset.mark = marks[i];

        const title = document.createElement('span');
        title.className = 'tv-card-title';
        title.textContent = names[i];

        const line = document.createElement('span');
        line.className = 'tv-card-line';

        card.append(title, line);

        if (i === 0) {
            firstCard = card;
        }

        card.addEventListener('click', () => {
            UISound.select();
            location.href = links[i];
        });

        grid.appendChild(card);
    }

    container.appendChild(grid);
    fragment.appendChild(container);

    document.body.appendChild(fragment);

    // 첫 번째 카드 포커스
    if (firstCard) {
        requestAnimationFrame(() => {
            firstCard.focus({
                preventScroll: true
            });
        });
    }

    // 키 입력 시 효과음 및 오디오 활성화
    let lastFocusedCard = null;

    document.addEventListener('keydown', (event) => {

        const active = document.activeElement;

        // 방향키 입력
        const isNavigationKey = [
            'ArrowUp',
            'ArrowDown',
            'ArrowLeft',
            'ArrowRight'
        ].includes(event.key);

        if (!isNavigationKey) return;

        // 첫 키 입력에서 오디오 활성화
        UISound.init();

        // 실제 포커스가 변경된 경우에만 소리 재생
        if (
            active &&
            active.classList.contains('tv-card') &&
            active !== lastFocusedCard
        ) {
            UISound.move();
        }

        lastFocusedCard = active;
    }, true);
}
	createLayout();

	// 카드 생성 후 배경 이미지 로딩
	loadCardBackgrounds();

})();
////탐색 (카테고리별) 페이지

////재생 페이지
//////재생 페이지 진입시 비디오 영역, 재생 버튼 숨기고, 로드 완료되면 표시: TV(O)::Phone(O)::Web(X)
(function() {
	if (!isRunningOnTv) return;//TV가 아니면 숨기지 않음
	if (pageNumber < 2) return;//재생페이지가 아니면 숨기지 않음
	
	//재생 버튼 탈출 시 포커스 효과를 제거하는 함수
	function removePlayButtonFocusEffect() {
    const playButton = document.getElementById("playButton");
    if (!playButton) return;

    playButton.style.removeProperty("z-index");
    playButton.style.removeProperty("outline");
    playButton.style.removeProperty("outline-offset");
    playButton.style.removeProperty("box-shadow");
    playButton.style.removeProperty("transition");

    // 생성 시의 원래 배경색으로 복원
    playButton.style.backgroundColor = "#ff0000";
}
	
	// 재생 버튼 탈출을 위한 함수
	function moveFocusFrom(current, direction) {
		const currentRect = current.getBoundingClientRect();

		const candidates = [...document.querySelectorAll(
			'button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])'
		)].filter(el =>
			el !== current &&
			el.offsetParent !== null // 화면에 보이는 요소만
		);

		let best = null;
		let bestDistance = Infinity;

		for (const el of candidates) {
			const r = el.getBoundingClientRect();

			let valid = false;

			switch (direction) {
				case "ArrowUp":
					valid = r.bottom <= currentRect.top;
					break;

				case "ArrowDown":
					valid = r.top >= currentRect.bottom;
					break;

				case "ArrowLeft":
					valid = r.right <= currentRect.left;
					break;

				case "ArrowRight":
					valid = r.left >= currentRect.right;
					break;
			}

			if (!valid) continue;

			const dx =
				(r.left + r.width / 2) -
				(currentRect.left + currentRect.width / 2);

			const dy =
				(r.top + r.height / 2) -
				(currentRect.top + currentRect.height / 2);

			const distance = Math.hypot(dx, dy);

			if (distance < bestDistance) {
				bestDistance = distance;
				best = el;
			}
		}


		// 이동할 포커스 대상이 있을 때만
		// 재생 버튼 이펙트 제거
		if (best) {

			removePlayButtonFocusEffect();

			best.focus({
				preventScroll: true
			});

			best.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: "auto"
			});

		} else {

			// 이동할 요소가 없는 경우
			// 현재 재생 버튼의 포커스 이펙트를 유지

			switch (direction) {

				case "ArrowUp":
					window.scrollBy({
						top: -150,
						behavior: "auto"
					});
					break;

				case "ArrowDown":
					window.scrollBy({
						top: 150,
						behavior: "auto"
					});
					break;
			}
		}
	}

	//재생 버튼 생성
	const container = document.querySelector('div.watch-player');
	if (container) {
		// 새로운 컨테이너 생성
		const overlay = document.createElement('div');
		overlay.className = 'bo_v_mov_overlay';

		// overlay 스타일 수정
		overlay.style.width = '100%';
		const overlayHeight = (isRunningOnTv) ? '310px' : '240px';
		overlay.style.setProperty('height', overlayHeight, 'important');

		// **가운데 정렬**
		overlay.style.display = 'flex';
		overlay.style.alignItems = 'center';     // 세로 중앙
		overlay.style.justifyContent = 'center'; // 가로 중앙

		// 버튼 생성
		const playButton = document.createElement('button');
		playButton.id = 'playButton';
		const playButtonWidth = (isRunningOnTv) ? "180px" : "120px";
		const playButtonHeight = (isRunningOnTv) ? "80px" : "60px";
		const playButtonFontSize = (isRunningOnTv) ? "24px" : "20px";
		playButton.textContent = '▶ 재생';
		playButton.style.cssText = `
			background-color: #ff0000;
			color: white;
			border: none;
			border-radius: 4px;
			font-size: ${playButtonFontSize};
			font-weight: bold;
			cursor: pointer;
			width: ${playButtonWidth};
			height: ${playButtonHeight};
			display: none;
			align-items: center;
			justify-content: center;
		`;

		overlay.appendChild(playButton);
		container.insertAdjacentElement('afterend', overlay);

		// 클릭 이벤트
		playButton.onclick = () => {
		if (typeof NativeApp !== 'undefined' && NativeApp.handlePlayButtonClick) {
			NativeApp.handlePlayButtonClick();
			sendWatchListAddSignToNative();
		}
		else {
			document.querySelector('.bo_v_mov_overlay').remove();
			const bovmov = document.querySelector('.bo_v_mov');
			bovmov.style.setProperty('height', '480px', 'important');
			bovmov.style.setProperty('display', 'block', 'important');
		}
	};

    // 재생 버튼 이벤트 바인딩 부분 수정
    const handlePlayAction = (e) => {
        // 1. 기본 동작 및 이벤트 전파 즉시 차단 (리모컨 Enter 키 중복 방지)
        if (e) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
        }

        // 2. 포커스 강제 해제
        //playButton.blur();
        //window.focus(); // 윈도우로 포커스를 한 번 뺐다가 네이티브가 가져가게 함

        if (typeof NativeApp !== 'undefined' && NativeApp.handlePlayButtonClick) {
            // 3. 약간의 지연 후 네이티브 호출 (JS 스택이 비워진 후 네이티브가 동작하도록)
		  //NativeApp.handlePlayButtonClick();
          sendWatchListAddSignToNative();
		  
		  const target = document.querySelector('iframe');
          target.focus();
		  
        } else {
            // Fallback 로직
            const overlay = document.querySelector('.bo_v_mov_overlay');
            if (overlay) overlay.remove();
            const bovmov = document.querySelector('.bo_v_mov');
            if (bovmov) {
                bovmov.style.setProperty('height', '480px', 'important');
                bovmov.style.setProperty('display', 'block', 'important');
            }
        }
    };



    // 마우스 클릭 대응
    playButton.onclick = handlePlayAction;
	playButton.onfocus = () => {
		const iframe = document.querySelector('iframe');

		if (iframe) {
			iframe.focus();
		}

		playButton.style.setProperty("z-index", "9999", "important");
		playButton.style.setProperty("background-color", "#552E00", "important");
		playButton.style.setProperty("outline", "4px solid #FFD700", "important");
		playButton.style.setProperty("outline-offset", "0px", "important");
		playButton.style.setProperty(
			"box-shadow",
			"0 0 0 400px #552E00 inset, 0 0 400px rgba(255, 215, 0, 1)",
			"important"
		);
		playButton.style.setProperty(
			"transition",
			"outline-color 0.2s, box-shadow 0.2s",
			"important"
		);
	};
	


    // 리모컨/키보드 대응 (Enter 또는 Space가 기본 클릭을 유발하지만, 명시적으로 제어)
    playButton.onkeydown = (e) => {
        if (e.keyCode === 13 || e.keyCode === 32) { // Enter or Space
            handlePlayAction(e);
        }
    };


  }

	//로딩서클 오버레이
	if (container) {
    //로딩중 오버레이
    const loadingOverlaystyle = document.createElement('style');
    loadingOverlaystyle.textContent = `
    #userscript-loading-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.9);
        z-index: 999999;
        display: flex;
        align-items: center;
        justify-content: center;
    }

	#userscript-loading-spinner {
		width: 68px;
		height: 68px;
		border: 6px solid transparent;  /* 전체 두께, 투명 */
		border-top-color: #00FF00;       /* 12시 방향 */
		border-right-color: #00FF00;     /* 3시 방향 */
		border-bottom-color: #00FF00;    /* 6시 방향 */
		border-radius: 50%;
		animation: userscript-spin 1s linear infinite;
	}


    @keyframes userscript-spin {
        to { transform: rotate(360deg); }
    }
    `;
    document.head.appendChild(loadingOverlaystyle);

    if (document.getElementById('userscript-loading-overlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'userscript-loading-overlay';

    const spinner = document.createElement('div');
    spinner.id = 'userscript-loading-spinner';

    overlay.appendChild(spinner);
    document.body.appendChild(overlay);

    }
	
	//기존 비디오 영역 숨기기
	const movDiv = document.querySelector('.watch-player');
	if (!movDiv) return;
	movDiv.style.setProperty('height', '0px', 'important');
	movDiv.style.setProperty('display', 'flex', 'important');

	//Post Message 수신 받기
	window.addEventListener('message', (event) => {
		// 비디오 재생 준비 되었다면
		if (event.data?.action === "VIDEO_READY") {			
		
			//로딩중 오버레이 지우기
			const playButton = document.getElementById('playButton');
			playButton.style.display = 'flex';
			const overlay = document.getElementById('userscript-loading-overlay');
			if (overlay) overlay.remove();
			
			//버튼에 포커스 효과 부여하기
			playButton.dispatchEvent(new FocusEvent('focusin', {bubbles: true})

);
			
			//clearInterval(interval);
		}
		
		//재생 버튼에서 탈출하기 위한 메시지
		else if (event.data?.action === "IFRAME_MOVE_FOCUS") {
			const current = document.getElementById("playButton");
			if (!current) return;	
			moveFocusFrom(current, event.data.direction);
		}
		
		//시청 목록 만들기
		else if (event.data?.action === "sendWatchListAddSignToNative") {
			sendWatchListAddSignToNative();
		}		
	});
})();


//개발자 도구 차단 스크립트 무효화
(function () {

	const removeDisableDevtool = () => {
	  document.querySelectorAll('script[src*="disable-devtool"]').forEach(s => s.remove());
	};
	// 2) 동적 삽입 감시
	const mo = new MutationObserver(mutations => {
	  for (const m of mutations) {
		  for (const n of m.addedNodes) {
			  if (
				  n.tagName === 'SCRIPT' &&
				  n.src &&
				  n.src.includes('disable-devtool')
			  ) {
				  n.remove();
			  }
		  }
	  }
	});
	mo.observe(document.documentElement, {
	  childList: true,
	  subtree: true
	});
	removeDisableDevtool();
})();





// 특수 포커스 효과 - 성능 최적화
(function () {
    'use strict';

    if (!isRunningOnTv) return;

    const STYLE_ID = 'tv-special-focus-style';

    // 중복 스타일 방지
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement('style');
    style.id = STYLE_ID;

    style.textContent = `
        /* 기본 포커스 효과 */
        :focus:not(body):not([tabindex="-1"]):not(.poster-card) {
            z-index: 9999 !important;

            background-color: #552E00 !important;

            outline: 4px solid #FFD700 !important;
            outline-offset: 0 !important;

            color: #FFFFFF !important;
            -webkit-text-fill-color: #FFFFFF !important;

            /* 불필요한 애니메이션 제거 */
            transition: none !important;
        }

        /* iframe 포커스 효과 제외 */
        iframe:focus {
            outline: none !important;
            box-shadow: none !important;
        }

        /* 포스터 카드 포커스 효과 제외 */
        .poster-card:focus {
            outline: none !important;
            box-shadow: none !important;
        }
    `;

    document.head.appendChild(style);

})();
// 포커스 요소를 화면 세로 중앙으로 이동
(function () {
    'use strict';

    let scrollTimer = null;

    document.addEventListener('focusin', (e) => {

        const target = e.target;

        if (!(target instanceof HTMLElement)) return;

        // 검색창 관련 요소는 제외하고 싶다면 사용
        // if (target.closest('#userscript-search, #userscript-autocomplete')) return;

        clearTimeout(scrollTimer);

        scrollTimer = setTimeout(() => {

            const rect = target.getBoundingClientRect();

            // 요소의 중앙과 화면의 중앙 차이
            const offset =
                rect.top + rect.height / 2 - window.innerHeight / 2;

            // 중앙으로 이동
            window.scrollBy({
                top: offset,
                behavior: 'smooth'
            });

        }, 50);

    }, true);

})();



// 후후티비 레이아웃 변경
(function () {
    'use strict';

    function rebuild() {

        // 카테고리별 페이지
        const filterBar = document.querySelector('.filter-bar');
        const posterGrid = document.querySelector('.poster-grid.catalog-grid');
        const pagination = document.querySelector('.pagination');

        // 재생 페이지
        const watchHero = document.querySelector('.watch-hero');
        const watchH1 = document.querySelector('.watch-copy h1');
        const watchKicker = document.querySelector('.watch-kicker');


        // CSS 수정
        const style = document.createElement('style');

        style.textContent = `
            /* ==========================================
               기본 레이아웃
            ========================================== */

            /* 페이지 전체 여백 제거 */
            html,
            body {
                margin: 0 !important;
                padding: 0 !important;
            }

            /* watch-page 및 catalog-page의 왼쪽 여백 제거 */
            .watch-page,
            .page-shell.catalog-page {
                margin-left: 0 !important;
            }

            /* ==========================================
               재생 페이지
            ========================================== */
			
			iframe#hhplayer:focus:fullscreen,
			iframe#hhplayer:focus:-webkit-full-screen {
				outline: none !important;
				border: none !important;
				box-shadow: none !important;
			}
			
	
			
			/* iframe의 시각적인 테두리와 흔적 제거 */
			.watch-page iframe {
				border: none !important;
				outline: none !important;
				box-shadow: none !important;
				background: transparent !important;
			}
			
			/* watch-info 내부 모든 글씨 흰색 */
			.watch-info,
			.watch-info * {
				color: #ffffff !important;
			}

            /* 옮긴 제목 */
            .watch-hero > h1 {
                margin-left: 35px !important;
                margin-bottom: 30px !important;
				color: #ffffff !important;
            }

            /* 제목 바로 아래 요소의 여백 제거 */
            .watch-hero > h1 + * {
                margin-top: 0 !important;
                padding-top: 0 !important;
            }

            /* watch-kicker 높이 제거 */
            .watch-kicker {
                height: 0 !important;
                overflow: hidden !important;
            }

			/* 회차 날짜 제거 */
			.episode-item span {
				display: none !important;
			}

			/* 회차 목록 가로 배치 */
			.episode-list {
				display: grid !important;
				grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
				gap: 10px;
				width: 100%;
				box-sizing: border-box;
				padding: 15px 20px;
			}

			/* 회차 버튼 */
			.episode-item {
				display: flex !important;
				justify-content: center !important;
				align-items: center !important;

				min-height: 48px;
				padding: 10px 12px;
				box-sizing: border-box;

				background: #1c2028;
				border: 1px solid #343b48;
				border-radius: 10px;

				color: #cbd2df !important;
				text-decoration: none !important;

				transition:
					background 0.2s ease,
					border-color 0.2s ease,
					color 0.2s ease,
					transform 0.2s ease,
					box-shadow 0.2s ease;
			}

			/* 회차 번호 */
			.episode-item strong {
				font-size: 16px !important;
				font-weight: 700;
				color: inherit !important;
			}

			/* 마우스 오버 */
			.episode-item:hover {
				background: #303846;
				border-color: #68778d;
				color: #ffffff !important;
				transform: translateY(-2px);
			}

			/* 현재 재생 중인 회차 */
			.episode-item.is-active {
				background: #e5e7eb;
				border-color: #e5e7eb;
				color: #17191e !important;
				box-shadow: 0 3px 12px rgba(255, 255, 255, 0.12);
			}

			/* 현재 회차 마우스 오버 */
			.episode-item.is-active:hover {
				background: #ffffff;
				border-color: #ffffff;
			}

			/* 모바일 */
			@media (max-width: 600px) {
				.episode-list {
					grid-template-columns: repeat(auto-fill, minmax(75px, 1fr));
					gap: 7px;
					padding: 10px;
				}

				.episode-item {
					min-height: 42px;
					padding: 8px;
					border-radius: 8px;
				}

				.episode-item strong {
					font-size: 14px !important;
				}
			}


            /* ==========================================
               페이지네이션
            ========================================== */

            nav.pagination {
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;

                flex-wrap: wrap;
                gap: 8px;

                width: 100%;
                margin: 35px auto 45px !important;
                padding: 0 12px;

                box-sizing: border-box;
            }

            /* 페이지 버튼 공통 */
            nav.pagination a {
                display: flex !important;
                align-items: center;
                justify-content: center;

                min-width: 40px;
                height: 40px;

                padding: 0 12px;
                box-sizing: border-box;

                border: 1px solid #30343d;
                border-radius: 9px;

                background: #1c2028;
                color: #aeb5c2;

                font-size: 14px;
                font-weight: 600;
                line-height: 1;

                text-decoration: none !important;

                transition:
                    background 0.2s ease,
                    border-color 0.2s ease,
                    color 0.2s ease,
                    transform 0.2s ease,
                    box-shadow 0.2s ease;
            }

            /* 마우스 오버 */
            nav.pagination a:hover {
                background: #303846;
                border-color: #596579;
                color: #ffffff;

                transform: translateY(-2px);
            }

            /* 현재 페이지 */
            nav.pagination a.is-active {
                background: #e5e7eb;
                border-color: #e5e7eb;

                color: #17191e;

                font-weight: 800;

                box-shadow: 0 3px 12px rgba(255, 255, 255, 0.12);
            }

            /* 현재 페이지 마우스 오버 */
            nav.pagination a.is-active:hover {
                background: #ffffff;
                border-color: #ffffff;
                color: #111318;
            }

            /* 이전 / 다음 페이지 */
            nav.pagination a[aria-label="이전 페이지"],
            nav.pagination a[aria-label="다음 페이지"] {
                min-width: 42px;
                padding: 0 13px;

                background: #252b35;
                color: #e0e5ed;

                font-size: 20px;
                font-weight: 400;
            }

            /* 이전 / 다음 마우스 오버 */
            nav.pagination a[aria-label="이전 페이지"]:hover,
            nav.pagination a[aria-label="다음 페이지"]:hover {
                background: #3b4554;
                border-color: #68778d;
            }

            /* ==========================================
               모바일
            ========================================== */

            @media (max-width: 600px) {

                nav.pagination {
                    gap: 5px;
                    margin: 25px auto 35px !important;
                }

                nav.pagination a {
                    min-width: 34px;
                    height: 36px;
                    padding: 0 8px;

                    border-radius: 7px;
                    font-size: 12px;
                }

                nav.pagination a[aria-label="이전 페이지"],
                nav.pagination a[aria-label="다음 페이지"] {
                    min-width: 36px;
                    font-size: 18px;
                }
            }
        `;

        document.head.appendChild(style);


        // ==========================================
        // 재생 페이지 제목 이동
        // ==========================================

        if (watchHero && watchH1) {

            watchHero.prepend(watchH1);


            // 영상만 재생하는 페이지가 아니라면 회차 정보 추가
            if (!isOnlyVideo && watchKicker) {

                const kickerText =
                    watchKicker.textContent.trim();


                // "드라마 · 11화"에서 "11화"만 추출
                const match =
                    kickerText.match(/(\d+화)/);


                if (match) {
                    watchH1.textContent +=
                        ' ' + match[1];
                }
            }


            thisEpisodeTitle =
                watchH1.textContent;
				
				
				
				
        }


        // ==========================================
        // 카테고리 페이지 레이아웃 재구성
        // ==========================================

        // 필요한 요소가 아직 로드되지 않았다면 종료
        if (!filterBar && !posterGrid && !pagination) {
            return;
        }


        // 기존 body의 모든 내용 제거
        document.body.innerHTML = '';


        // 원하는 순서대로 body에 추가
        if (filterBar) {
            document.body.appendChild(filterBar);
        }

        if (posterGrid) {
            document.body.appendChild(posterGrid);
        }

        if (pagination) {
            document.body.appendChild(pagination);
        }
    }


    // DOM이 만들어진 후 실행
    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            rebuild
        );

    } else {

        rebuild();

    }

})();





// 후후티비 레이아웃 초기화
(() => {
    'use strict';

    const STYLE_ID = 'hoohoo-clean-layout-style';

    const isTV = isRunningOnTv;

    const css = `
        /* =========================================
           기본 초기화
        ========================================= */

        *,
        *::before,
        *::after {
            box-sizing: border-box !important;
        }

        html,
        body {
            width: 100% !important;
            min-width: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow-x: hidden !important;
            background: #000000 !important;
        }

        /* =========================================
           작품 목록
        ========================================= */

        .poster-grid.catalog-grid {
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            gap: 28px 22px !important;

            width: 100% !important;
            max-width: 1800px !important;
            min-width: 0 !important;

            height: auto !important;

            margin: 24px auto !important;
            padding: 0 30px 40px !important;

            float: none !important;
            position: relative !important;
            transform: none !important;
            overflow: visible !important;
        }

        /* =========================================
           작품 카드
        ========================================= */

        .poster-grid.catalog-grid > .poster-card {
            display: flex !important;
            flex-direction: column !important;

            position: relative !important;
            float: none !important;

            width: 100% !important;
            min-width: 0 !important;
            max-width: none !important;

            height: auto !important;
            min-height: 0 !important;

            margin: 0 !important;
            padding: 0 !important;

            overflow: visible !important;

            background: transparent !important;
            border: none !important;

            text-decoration: none !important;
            cursor: pointer !important;
        }

        /* =========================================
           포스터 영역
        ========================================= */

        .poster-card > .poster-frame {
            display: block !important;
            position: relative !important;

            width: 100% !important;
            height: auto !important;

            aspect-ratio: 2 / 3 !important;

            margin: 0 !important;
            padding: 0 !important;

            overflow: hidden !important;

            border-radius: 10px !important;
            background: #252525 !important;

            cursor: pointer !important;
        }

        /* 포스터 이미지 */

        .poster-card .poster-frame img {
            display: block !important;

            width: 100% !important;
            height: 100% !important;

            max-width: none !important;
            max-height: none !important;

            margin: 0 !important;
            padding: 0 !important;

            object-fit: cover !important;
            object-position: center !important;

            border: none !important;
            border-radius: inherit !important;

            float: none !important;
        }

        /* =========================================
           재생 아이콘
        ========================================= */

        .poster-card .poster-frame > .play {
            position: absolute !important;
            inset: 0 !important;

            display: flex !important;
            align-items: center !important;
            justify-content: center !important;

            width: 100% !important;
            height: 100% !important;

            opacity: 0 !important;

            background: rgba(0, 0, 0, 0.35) !important;

            transition: opacity 0.2s ease !important;
        }

        .poster-card:hover .poster-frame > .play,
        .poster-card > .poster-frame:focus .play {
            opacity: 1 !important;
        }

        /* =========================================
           작품 정보
        ========================================= */

        .poster-card > .poster-info {
            display: flex !important;
            flex-direction: column !important;
            align-items: flex-start !important;

            width: 100% !important;
            min-width: 0 !important;

            height: auto !important;

            margin: 12px 0 0 !important;
            padding: 0 2px !important;

            overflow: hidden !important;

            background: transparent !important;
        }

        /* 작품 제목 */

        .poster-card .poster-info > strong {
            display: -webkit-box !important;

            -webkit-box-orient: vertical !important;
            -webkit-line-clamp: 2 !important;

            width: 100% !important;
            height: auto !important;
            max-height: 2.8em !important;

            margin: 0 !important;
            padding: 0 !important;

            overflow: hidden !important;

            text-overflow: ellipsis !important;
            white-space: normal !important;

            word-break: keep-all !important;
            overflow-wrap: break-word !important;

            color: #eeeeee !important;

            font-size: 17px !important;
            font-weight: 600 !important;
            line-height: 1.4 !important;
        }

        /* 부가 정보 */

        .poster-card .poster-info > span {
            display: block !important;

            width: 100% !important;

            margin: 6px 0 0 !important;
            padding: 0 !important;

            overflow: hidden !important;

            text-overflow: ellipsis !important;
            white-space: nowrap !important;

            color: #999999 !important;

            font-size: 13px !important;
            line-height: 1.4 !important;
        }

        /* =========================================
           Android TV 전용
        ========================================= */

        ${isTV ? `
            html,
            body {
                background: #000000 !important;
            }

            .poster-grid.catalog-grid {
                gap: 34px 28px !important;

                width: 96% !important;
                max-width: 1800px !important;

                margin: 30px auto !important;
                padding: 0 24px 60px !important;
            }

            .poster-card > .poster-frame {
                border-radius: 12px !important;
            }

            .poster-card .poster-info > strong {
                font-size: 19px !important;
                line-height: 1.45 !important;
            }

            .poster-card .poster-info > span {
                font-size: 14px !important;
            }

            /* 리모컨 포커스 */

            .poster-card > .poster-frame:focus {
                z-index: 1000 !important;

                outline: 4px solid #FFD700 !important;
                outline-offset: 4px !important;

                transform: scale(1.025) !important;

                box-shadow:
                    0 0 18px rgba(255, 215, 0, 0.35) !important;
            }
        ` : ''}

        /* =========================================
           화면 비율별 포스터 개수
        ========================================= */

        /* 세로형 화면: 2개 */
        @media (max-aspect-ratio: 4/5) {
            .poster-grid.catalog-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            }
        }

        /* 정사각형에 가까운 화면: 3개 */
        @media (min-aspect-ratio: 4/5) and (max-aspect-ratio: 5/4) {
            .poster-grid.catalog-grid {
                grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            }
        }

        /* 가로형 화면: 4개 */
        @media (min-aspect-ratio: 5/4) {
            .poster-grid.catalog-grid {
                grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            }
        }
    `;

    // ==========================================
    // 포커스 설정
    // ==========================================

    function updatePosterFocus() {
        const cards = document.querySelectorAll(
            '.poster-grid.catalog-grid > .poster-card'
        );

        cards.forEach(card => {
            // 부모 카드 포커스 제외
            card.setAttribute('tabindex', '-1');

            // 포스터 링크만 포커스 허용
            const frame = card.querySelector('.poster-frame');

            if (frame) {
                frame.setAttribute('tabindex', '0');
            }
        });
    }

    // ==========================================
    // 스타일 적용
    // ==========================================

    function installStyle() {
        if (!document.head) return;

        let style = document.getElementById(STYLE_ID);

        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            document.head.appendChild(style);
        }

        style.textContent = css;

        updatePosterFocus();
    }

    // ==========================================
    // 동적으로 추가되는 카드 감지
    // ==========================================

    function observeCards() {
        const observer = new MutationObserver(() => {
            updatePosterFocus();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // ==========================================
    // 실행
    // ==========================================

    function init() {
        installStyle();
        observeCards();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, {
            once: true
        });
    } else {
        init();
    }

})();



// TMDB 포스터 검색
(() => {

    'use strict';

    // ==========================================
    // URL 검사
    // ==========================================

    if (!location.href.includes('browse') && !location.href.includes('search')) {
        NativeApp.jsLog("선택 페이지가 아니라서 포스터 검색을 실행하지 않음");
        return;
    }

    // ==========================================
    // 설정
    // ==========================================
    const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';
    const GRID_SELECTOR = '.poster-grid.catalog-grid';
    const CARD_SELECTOR = '.poster-card';
    const IMAGE_SELECTOR = '.poster-frame img';
    const REQUEST_DELAY = 100;

    // ==========================================
    // 상태 관리
    // ==========================================

    const searchCache = new Map();
    const titleSearchCache = new Map();

    const inProgress = new WeakSet();
    const replaced = new WeakSet();
    const failedImages = new WeakSet();

    const sleep = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

    console.log('[TMDB] 포스터 보정 스크립트 시작');

    // ==========================================
    // 작품 제목 추출
    // ==========================================

    function getTitle(card, img) {

        const titleElement = card.querySelector(
            '.poster-info strong, .poster-info .title, .poster-title'
        );

        return (
            titleElement?.textContent?.trim() ||
            img.alt?.trim() ||
            img.title?.trim() ||
            card.getAttribute('title')?.trim() ||
            ''
        );
    }

    // ==========================================
    // 포스터 검색 실패 시 작품 제목 표시
    // ==========================================

    function showTitleFallback(card, img, title) {

        const frame = img.closest('.poster-frame');

        if (!frame) return;

        if (frame.querySelector('.tmdb-title-fallback')) return;

        const placeholder = document.createElement('div');

        placeholder.className = 'tmdb-title-fallback';
        placeholder.textContent = title;

        Object.assign(placeholder.style, {

            position: 'absolute',
            inset: '0',

            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',

            padding: '15px',
            boxSizing: 'border-box',

            background: '#242424',
            color: '#ffffff',

            fontSize: 'clamp(18px, 2.5vw, 30px)',
            fontWeight: 'bold',

            textAlign: 'center',
            lineHeight: '1.5',

            wordBreak: 'keep-all',
            overflowWrap: 'anywhere',

            zIndex: '2'

        });

        if (getComputedStyle(frame).position === 'static') {
            frame.style.position = 'relative';
        }

        frame.style.overflow = 'hidden';

        img.style.display = 'none';

        frame.appendChild(placeholder);

        console.log('[TMDB] 작품 제목으로 대체 표시:', title);
    }

    // ==========================================
    // 검색어 정규화
    // ==========================================

    function normalizeSearchTitles(title) {

        const candidates = [];

        function add(value) {

            value = value.trim().replace(/\s+/g, ' ');

            if (value && !candidates.includes(value)) {
                candidates.push(value);
            }
        }

        // 1. 원본 제목
        add(title);

        // 2. 괄호 안의 부가 설명 제거
        let cleaned = title
            .replace(/\([^)]*\)|\[[^\]]*\]/g, '')
            .trim();

        add(cleaned);

        // 3. 시즌 및 회차 번호 제거
        cleaned = cleaned
            .replace(/\s*(시즌|season)\s*\d+.*$/i, '')
            .replace(/\s*\d+\s*회.*$/, '')
            .replace(/\s*\d+\s*$/, '')
            .trim();

        add(cleaned);

        // 4. 특수문자 및 숫자 제거
        add(
            cleaned
                .replace(/[0-9０-９]/g, '')
                .replace(/[^\p{L}\p{N}\s]/gu, '')
                .trim()
        );

        return candidates;
    }

    // ==========================================
    // TMDB 실제 검색
    // ==========================================

    async function searchTMDBInternal(title) {

        const candidates = normalizeSearchTitles(title);

        for (const query of candidates) {

            const key = query.toLowerCase();

            // 검색어 캐시 확인
            if (searchCache.has(key)) {

                const cached = searchCache.get(key);

                if (cached) {
                    console.log('[TMDB] 캐시 사용:', query);
                    return cached;
                }

                continue;
            }

            const url = new URL(
                'https://api.themoviedb.org/3/search/multi'
            );

            url.searchParams.set('api_key', TMDB_API_KEY);
            url.searchParams.set('query', query);
            url.searchParams.set('language', 'ko-KR');
            url.searchParams.set('include_adult', 'false');

            try {

                console.log('[TMDB] 검색 요청:', query);

                const response = await fetch(url);

                if (!response.ok) {

                    throw new Error(
                        `HTTP ${response.status}: ${await response.text()}`
                    );

                }

                const data = await response.json();

                const results = (data.results || []).filter(item =>
                    ['movie', 'tv'].includes(item.media_type) &&
                    item.poster_path
                );

                if (results.length === 0) {

                    searchCache.set(key, null);

                    await sleep(REQUEST_DELAY);

                    continue;
                }

                // 검색어와 제목이 정확히 일치하는 결과 우선
                const normalize = value =>
                    (value || '')
                        .toLowerCase()
                        .replace(/\s+/g, '')
                        .replace(/[^\p{L}\p{N}]/gu, '');

                results.sort((a, b) => {

                    const aTitle = normalize(a.title || a.name);
                    const bTitle = normalize(b.title || b.name);

                    const normalizedQuery = normalize(query);

                    return (
                        Number(bTitle === normalizedQuery) -
                        Number(aTitle === normalizedQuery)
                    );

                });

                const result = results[0];

                searchCache.set(key, result);

                console.log(
                    '[TMDB] 검색 성공:',
                    query,
                    '→',
                    result.title || result.name,
                    result
                );

                return result;

            } catch (error) {

                console.error('[TMDB] API 오류:', query, error);

            }

            await sleep(REQUEST_DELAY);
        }

        console.warn('[TMDB] 모든 검색 실패:', title);

        return null;
    }

    // ==========================================
    // 중복 검색 방지
    // ==========================================

    async function searchTMDB(title) {

        const key = title.trim().toLowerCase();

        // 이미 검색 중이거나 검색 완료된 제목이면 재사용
        if (titleSearchCache.has(key)) {

            console.log('[TMDB] 제목 캐시 사용:', title);

            return titleSearchCache.get(key);
        }

        // 검색 Promise를 먼저 캐시에 저장
        const promise = searchTMDBInternal(title);

        titleSearchCache.set(key, promise);

        try {

            return await promise;

        } catch (error) {

            titleSearchCache.delete(key);

            throw error;
        }
    }

    // ==========================================
    // 포스터 이미지 교체
    // ==========================================

    async function replacePoster(card, img) {

        if (!img) return;

        if (
            inProgress.has(img) ||
            replaced.has(img) ||
            failedImages.has(img)
        ) {
            return;
        }

        inProgress.add(img);

        const title = getTitle(card, img);

        if (!title) {

            console.warn('[TMDB] 작품 제목을 찾지 못함:', card);

            inProgress.delete(img);

            return;
        }

        console.log('[TMDB] 포스터 보정 시작:', title);

        try {

            const result = await searchTMDB(title);

            // TMDB에서 포스터를 찾지 못한 경우
            if (!result || !result.poster_path) {

                showTitleFallback(card, img, title);

                inProgress.delete(img);
                failedImages.add(img);

                return;
            }

            const newImageUrl =
                TMDB_IMAGE_BASE + result.poster_path;

            const testImage = new Image();

            testImage.onload = () => {

                img.src = newImageUrl;

                img.removeAttribute('srcset');

                replaced.add(img);

                inProgress.delete(img);

                console.log('[TMDB] 포스터 교체 완료:', title);

            };

            testImage.onerror = () => {

                console.warn(
                    '[TMDB] 새 포스터 이미지 로딩 실패:',
                    title,
                    newImageUrl
                );

                showTitleFallback(card, img, title);

                inProgress.delete(img);
                failedImages.add(img);

            };

            testImage.src = newImageUrl;

        } catch (error) {

            console.error('[TMDB] 포스터 처리 오류:', title, error);

            inProgress.delete(img);
        }
    }

    // ==========================================
    // 이미지 상태 확인
    // ==========================================

    function isBrokenImage(img) {

        return img.complete && img.naturalWidth === 0;
    }

    // ==========================================
    // 포스터 카드 검사
    // ==========================================

    function scanCards() {

        const grid = document.querySelector(GRID_SELECTOR);

        if (!grid) {

            console.warn(
                '[TMDB] 포스터 그리드를 찾지 못함:',
                GRID_SELECTOR
            );

            return;
        }

        const cards = grid.querySelectorAll(CARD_SELECTOR);

        console.log('[TMDB] 포스터 카드 수:', cards.length);

        cards.forEach(card => {

            const img = card.querySelector(IMAGE_SELECTOR);

            if (!img) return;

            if (
                replaced.has(img) ||
                inProgress.has(img) ||
                failedImages.has(img)
            ) {
                return;
            }

            if (isBrokenImage(img)) {

                console.warn('[TMDB] 깨진 이미지 발견:', img.src);

                replacePoster(card, img);
            }

        });
    }

    // ==========================================
    // 이미지 로딩 실패 감지
    // ==========================================

    document.addEventListener('error', event => {

        const img = event.target;

        if (!(img instanceof HTMLImageElement)) return;

        if (!img.matches(IMAGE_SELECTOR)) return;

        const card = img.closest(CARD_SELECTOR);

        if (!card) return;

        console.warn('[TMDB] 이미지 오류 감지:', img.src);

        replacePoster(card, img);

    }, true);

    // ==========================================
    // 동적으로 추가되는 포스터 감지
    // ==========================================

    let scanTimer = null;

    const observer = new MutationObserver(mutations => {

        let shouldScan = false;

        for (const mutation of mutations) {

            for (const node of mutation.addedNodes) {

                if (node.nodeType !== Node.ELEMENT_NODE) {
                    continue;
                }

                if (
                    node.matches?.(GRID_SELECTOR) ||
                    node.matches?.(CARD_SELECTOR) ||
                    node.querySelector?.(GRID_SELECTOR) ||
                    node.querySelector?.(CARD_SELECTOR)
                ) {

                    shouldScan = true;

                    break;
                }
            }

            if (shouldScan) break;
        }

        if (shouldScan) {

            clearTimeout(scanTimer);

            scanTimer = setTimeout(scanCards, 200);
        }

    });

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    // ==========================================
    // 초기 실행
    // ==========================================

    function initialize() {

        console.log('[TMDB] 초기 포스터 검사');

        scanCards();

        setTimeout(scanCards, 2000);
        setTimeout(scanCards, 5000);
        setTimeout(scanCards, 10000);
    }

    if (document.readyState === 'complete') {

        initialize();

    } else {

        window.addEventListener('load', initialize, {
            once: true
        });

    }

})();



// ==========================================
// 음성 검색
// ==========================================

// 음성인식 시작
window.startVoiceSearch = function () {
    NativeApp.startVoiceSearch();
};

// Kotlin에서 음성인식 결과 수신
window.onVoiceRecognized = function (text) {

    if (!text || !text.trim()) return;

    const url = new URL(
        'https://hoohootv3.org/search.php'
    );

    url.searchParams.set('q', text.trim());

    location.href = url.toString();
};




// ==========================================
// 재생 페이지 레이아웃
// ==========================================


// ==========================================
// ==========================================


// ==========================================
// TMDB 백드롭을 플레이어 배경으로 적용
// ==========================================


/*
(async function () {
	
	
	
    'use strict';

    const player = document.querySelector('.bo_v_mov_overlay');

    if (!player) {
        return;
    }

    const title = "속풀이쇼 동치미"

    const API_BASE = 'https://api.themoviedb.org/3';
    const IMAGE_BASE = 'https://image.tmdb.org/t/p/w1280';

    try {
        // 영화와 TV 프로그램 동시 검색
        const query = encodeURIComponent(title);

        const [movieResponse, tvResponse] = await Promise.all([
            fetch(
                `${API_BASE}/search/movie?api_key=${TMDB_API_KEY}&query=${query}&language=ko-KR`
            ),
            fetch(
                `${API_BASE}/search/tv?api_key=${TMDB_API_KEY}&query=${query}&language=ko-KR`
            )
        ]);

        if (!movieResponse.ok || !tvResponse.ok) {
            throw new Error('TMDB 검색 요청 실패');
        }

        const [movieData, tvData] = await Promise.all([
            movieResponse.json(),
            tvResponse.json()
        ]);

        const results = [
            ...(movieData.results || []).map(item => ({
                ...item,
                media_type: 'movie'
            })),
            ...(tvData.results || []).map(item => ({
                ...item,
                media_type: 'tv'
            }))
        ];

        if (!results.length) {
            return;
        }

        // 제목 일치도 우선, 인기도는 보조 기준
        function normalize(value) {
            return value
                .toLowerCase()
                .replace(/[\s\W_]+/g, '');
        }

        const normalizedTitle = normalize(title);

        results.sort((a, b) => {
            const titleA = normalize(a.title || a.name || '');
            const titleB = normalize(b.title || b.name || '');

            const scoreA =
                (titleA === normalizedTitle ? 100000 : 0) +
                (titleA.includes(normalizedTitle) ? 10000 : 0) +
                (a.backdrop_path ? 1000 : 0) +
                (a.popularity || 0);

            const scoreB =
                (titleB === normalizedTitle ? 100000 : 0) +
                (titleB.includes(normalizedTitle) ? 10000 : 0) +
                (b.backdrop_path ? 1000 : 0) +
                (b.popularity || 0);

            return scoreB - scoreA;
        });

        const selected = results.find(item => item.backdrop_path);

        if (!selected) {
            console.log('[TMDB] 백드롭을 찾지 못했습니다:', title);
            return;
        }

        const imageUrl = IMAGE_BASE + selected.backdrop_path;

        // 배경 이미지 적용
        player.style.backgroundImage = `
            linear-gradient(
                to bottom,
                rgba(0, 0, 0, 0.35),
                rgba(0, 0, 0, 0.65)
            ),
            url("${imageUrl}")
        `;

        player.style.backgroundSize = 'cover';
        player.style.backgroundPosition = 'center';
        player.style.backgroundRepeat = 'no-repeat';

        console.log(
            '[TMDB] 백드롭 적용:',
            selected.title || selected.name,
            imageUrl
        );

    } catch (error) {
        console.error('[TMDB Backdrop]', error);
    }

})();

*/



//마무리 디버그
(function () {
	if (isWebBrowser) return;
	const now = performance.now();
	NativeApp.jsLog(`[userscript.js] 스크립트 실행 완료, 경과 시간: ${now.toFixed(3)} ms`);
})();
