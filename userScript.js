// ==UserScript==
// @name        tvFlixUserScirpt
// @include     /^https?:\/\/[^/]*(tvwiki|tvmon)[^/]*\/.*$/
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

})();
// ==============================================================================================================
// 

// ==============================================================================================================
// ==============================================================================================================



// ==============================================================================================================
// 5. 네이티브 인터랙션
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
  window.sendWatchListAddSignToNative = function() {
      //링크 추출
      const videoLink = window.location.href
      if (typeof NativeApp !== 'undefined') NativeApp.receiveVideoTitleLinkImage(thisEpisodeTitle, videoLink, videoThumbUrl);
  }
})();
// ==============================================================================================================
// ==============================================================================================================


// ==============================================================================================================
// 8. 검색어 자동완성 기능: TMDB(The Move Database) Api 적용
// ==============================================================================================================
//네이티브
(function() {

	// 웹뷰 여부에 따라 스킵
	if (isWebBrowser) return;
/*
	//G보드 기본 자동완성 기능 막기
	const input = document.getElementById('sch_stx');
	input.setAttribute('autocomplete', 'off');
	input.setAttribute('autocorrect', 'off');
	input.setAttribute('autocapitalize', 'off');
	input.setAttribute('spellcheck', 'false');
	input.removeAttribute('value');

    const searchWrap = document.querySelector('.search_wrap');

    if (!input || !searchWrap) return;

    // --- container 생성 ---
    const container = document.createElement('div');
    container.id = 'autocomplete_parent';
    container.style.position = 'fixed';
    container.style.background = '#000';
    container.style.border = '1px solid #ccc';
    container.style.maxHeight = '250px';
    container.style.overflowY = 'auto';
    container.style.zIndex = '999999';
    container.style.display = 'block';       // 반드시 block
    container.style.visibility = 'hidden';   // 초기 숨김
    container.style.fontSize = '14px';
    container.style.boxSizing = 'border-box';
    container.style.padding = '0';
    container.style.color = '#fff';
    container.style.pointerEvents = 'auto';  // 자식 포커스 가능
    document.body.appendChild(container);

    // --- CSS 클래스 ---
    const style = document.createElement('style');
    style.textContent = `
        .autocomplete-item {
            color: #fff;
            background: #000;
            padding: 8px 10px;
            cursor: pointer;
            border-bottom: 1px solid #333;
        }
        .autocomplete-item-focused {
            outline: 4px solid #FFD700 !important;
            outline-offset: 0px !important;
            background-color: #552E00 !important;
            box-shadow:
                0 0 0 400px #552E00 inset,
                0 0 400px rgba(255, 215, 0, 1) !important;
            transition: outline-color 0.2s, box-shadow 0.2s;
            color: #fff;
        }
    `;
    document.head.appendChild(style);

    let suggestions = [];
    let currentIndex = -1;

    function updatePosition() {
        const rect = input.getBoundingClientRect();
        container.style.left = rect.left + 'px';
        container.style.top = rect.bottom + 'px';
        container.style.width = rect.width + 'px';
    }

    setTimeout(updatePosition, 300);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition);

    // --- TMDB 데이터 수신 (네이티브 앱) ---
    function fetchTMDB(query) {
        if (!query) {
            container.style.visibility = 'hidden';
            return;
        }
        if (window.NativeApp && typeof window.NativeApp.searchTmdb === 'function') {
            window.NativeApp.searchTmdb(query);
        }
    }

    window.receiveTmdbData = function(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            suggestions = (data.results || [])
                .filter(item => item.media_type === 'movie' || item.media_type === 'tv')
                .slice(0, 10);
            renderSuggestions();
        } catch (e) {
            console.error("JSON 파싱 에러:", e);
        }
    };

    // --- 렌더링 ---
    function renderSuggestions() {
        container.innerHTML = '';
        currentIndex = -1;

        if (!suggestions.length) {
            container.style.visibility = 'hidden';
            return;
        }

        suggestions.forEach((item, idx) => {
            const row = document.createElement('div');
            row.textContent = item.title || item.name;
            row.tabIndex = 0;
            row.classList.add('autocomplete-item');

            row.addEventListener('mouseenter', () => highlight(idx));
            row.addEventListener('mouseleave', () => unhighlight(idx));
            row.addEventListener('click', () => {
              input.value = item.title || item.name;
              container.style.visibility = 'hidden';
              const form = input.closest('form');
              if (form) form.submit();
              });

            container.appendChild(row);
        });

        updatePosition();
        container.style.visibility = 'visible';
    }

    function highlight(idx) {
        [...container.children].forEach((row, i) => {
            row.classList.toggle('autocomplete-item-focused', i === idx);
        });
        currentIndex = idx;
    }

    function unhighlight(idx) {
        if (container.children[idx]) {
            container.children[idx].classList.remove('autocomplete-item-focused');
        }
    }

    // --- 키보드 이벤트 ---
    let debounceTimer;
    input.addEventListener('keyup', e => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => fetchTMDB(input.value), 300);
    });

    // --- 외부 클릭 시 닫기 ---
    document.addEventListener('mousedown', e => {
        if (!container.contains(e.target) && e.target !== input) {
            container.style.visibility = 'hidden';
        }
    });
	
	*/

})();
//Monkey 지원 웹브라우저
(function() {
  if (!isWebBrowser) return;

  const TMDB_API_KEY = '8c0ffa89de81017aeee4dba11012b5d6';
  const input = document.querySelector('#sch_stx');
  const searchWrap = document.querySelector('.search_wrap')

  if (!input) {
      console.log("[Autocomplete] 검색창(#sch_stx) 없음");
      return;
  }

  if (!searchWrap) {
      console.log("[Autocomplete] 검색창(#sch_stx) 없음");
      return;
  }

  // 검색창의 부모 요소에 컨테이너 추가
  //const parent = input.parentElement || document.body;
  const parent = searchWrap.parentElement || document.body;
  const container = document.createElement('div');
  container.id = "autocomplete_parent"
  container.style.position = 'fixed';  // fixed로 변경
  container.style.background = '#000000';
  container.style.border = '1px solid #ccc';
  container.style.maxHeight = '250px';
  container.style.overflowY = 'auto';
  container.style.zIndex = '999999';   // 최상단
  container.style.display = 'none';
  container.style.fontSize = '14px';
  container.style.boxSizing = 'border-box';
  container.style.padding = '0';
  container.style.margin = '0';
  container.setAttribute('tabindex', '-1');
  container.style.pointerEvents = 'none';

  parent.appendChild(container);

  let suggestions = [];
  let currentIndex = -1;

  // 위치 업데이트 (fixed 기준 → 화면상의 절대 좌표)
  function updatePosition() {
      const rect = input.getBoundingClientRect();
      container.style.left = rect.left + 'px';
      container.style.top = (rect.bottom) + 'px';
      container.style.width = rect.width + 'px';
  }

  // DOM 렌더 완료 후 위치 정확히 계산
  setTimeout(updatePosition, 300);
  window.addEventListener('resize', updatePosition);
  window.addEventListener('scroll', updatePosition);


  // TMDB 검색 함수
  function fetchTMDB(query) {
      if (!query) {
          container.style.display = 'none';
          return;
      }

      GM_xmlhttpRequest({
          method: 'GET',
          url: `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&language=ko-KR&query=${encodeURIComponent(query)}`,
          onload: function(res) {
              const data = JSON.parse(res.responseText);
              suggestions = (data.results || [])
                  .filter(item => item.media_type === 'movie' || item.media_type === 'tv')
                  .slice(0, 10);

              renderSuggestions();
          }
      });
  }

  // 자동완성 리스트 렌더링
  function renderSuggestions() {
      container.innerHTML = '';
      currentIndex = -1;

      if (suggestions.length === 0) {
          container.style.display = 'none';
          return;
      }

      suggestions.forEach((item, idx) => {
          const row = document.createElement('div');
          row.className = "autocomplete_child";
          row.textContent = item.title || item.name;
          row.style.padding = '8px 10px';
          row.style.cursor = 'pointer';
          row.style.background = '#111111';
          row.setAttribute('tabindex', '0');

          row.addEventListener('mouseenter', () => highlight(idx));
          row.addEventListener('mouseleave', () => unhighlight(idx));
          row.addEventListener('click', () => {
              input.value = item.title || item.name;
              container.style.display = 'none';
          });

          container.appendChild(row);
      });

      updatePosition(); // 위치 재확인
      container.style.display = 'block'; // 강제 표시
  }

  function highlight(idx) {
      [...container.children].forEach((row, i) => {
          row.style.background = i === idx ? '#552E00' : '#000000';
      });
      currentIndex = idx;
  }

  function unhighlight(idx) {
      container.children[idx].style.background = '#000000';
  }



  input.addEventListener('keyup', (e) => {
      const key = e.key;
      fetchTMDB(input.value);
  });



  // 외부 클릭 시 닫기
  document.addEventListener('mousedown', (e) => {
      if (!container.contains(e.target) && e.target !== input) {
          container.style.display = 'none';
      }
  });





})();
// ==============================================================================================================
// ==============================================================================================================


//재생 페이지 진입시 비디오 영역, 재생 버튼 숨기고, 로드 완료되면 표시: TV(O)::Phone(O)::Web(X)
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
//비디오 플레이어의 워터마크 사용 여부 판단
(function () {

	if (pageNumber < 2) return;//재생페이지가 아니면 사용하지 않음
    // 등록일 체크
    const text = document.querySelector('.profile_info_ct li')?.textContent || '';

    const match = text.match(/(\d{4})\.(\d{2})\.(\d{2})/);

    if (!match) {
        console.log('등록된 날짜를 찾을 수 없음');
        return;
    }

    const dateNum = Number(`${match[1]}${match[2]}${match[3]}`);

    if (dateNum <= 20260203) {
        console.log('조건 불일치');
        return;
    }

    console.log('조건 일치');

    const iframe = document.getElementById('view_iframe');

    if (!iframe) {
        console.log('iframe 없음');
        return;
    }

    // 반복 전송 시작
    const interval = setInterval(() => {
        //console.log('STOP_WATERMARK_BLUR 전송');
        iframe.contentWindow?.postMessage(
            {
                type: 'STOP_WATERMARK_BLUR'
            },
            '*'
        );

    }, 500);

    // 자식 ACK 수신
    window.addEventListener('message', (event) => {

        console.log('부모 message 수신:', event.data);

        if (event.data?.type === 'STOP_WATERMARK_BLUR_ACK') {

            console.log('ACK 수신 → 반복 중지');

            clearInterval(interval);
        }

    });

})();
// 메인 페이지 재구성: TV(O)::Phone(X)::Web(X)
(function () {
    'use strict';

    if (pageNumber !== 0) return;
    if (!isRunningOnTv) return;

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

    // 기존 레이아웃 제거
    const bodyWrap = document.getElementById('body_wrap');
    if (bodyWrap) bodyWrap.remove();

    // 기존 TV 레이아웃 제거
    const oldContainer = document.querySelector('.tv-container');
    if (oldContainer) oldContainer.remove();


    // 스타일 주입
    const style = document.createElement('style');

    style.textContent = `
        html,
        body {
            margin: 0 !important;
            padding: 0 !important;

            width: 100% !important;
            height: 100% !important;

            overflow: hidden !important;

            background: #141414 !important;
        }


        .tv-container {
            position: fixed;
            inset: 0;

            width: 100vw;
            height: 100vh;

            background: #141414;

            display: flex;
            align-items: center;
            justify-content: center;

            z-index: 999999;
        }


        .tv-grid {
            display: grid;

            /* 가로 4개 × 세로 2줄 */
            grid-template-columns: repeat(4, 1fr);
            grid-template-rows: repeat(2, 1fr);

            gap: 12px;

            width: 92%;
            max-width: 1600px;

            /* 2줄 전체 높이 */
            height: 70%;
        }


        .tv-card {
            white-space: pre-line;

            min-width: 0;
            min-height: 0;

            border-radius: 12px;

            background: #2a2a2a;

            display: flex;
            align-items: center;
            justify-content: center;

            font-size: 24px;
            font-weight: 700;

            color: #ffffff;

            cursor: pointer;
            user-select: none;

            text-align: center;

            outline: none;

            transform: translateZ(0);

            transition:
                transform 0.06s linear,
                background-color 0.06s linear;

            will-change: transform;
        }


        .tv-card:focus {
            transform: scale(1.05) translateZ(0);
            background: #3a3a3a;
        }


        /* TV에서는 hover 효과 제거 */
        .tv-card:hover {
            transform: none;
        }
    `;

    document.head.appendChild(style);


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

            card.textContent = names[i];


            if (i === 0) {
                firstCard = card;
            }


            card.addEventListener('click', () => {

                location.href =
                    links[i];

            });


            grid.appendChild(card);
        }


        container.appendChild(grid);
        fragment.appendChild(container);


        // DOM 삽입
        document.body.appendChild(fragment);


        // 첫 번째 카드 포커스
        if (firstCard) {

            requestAnimationFrame(() => {

                firstCard.focus({
                    preventScroll: true
                });

            });

        }
    }


    createLayout();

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

// 특수 포커스 효과
(function () {

    if (!isRunningOnTv) return;


    // ==============================
    // 기본 포커스 스타일
    // ==============================
    const style = document.createElement('style');


    style.innerHTML = `
        :focus:not(body):not([tabindex="-1"]) {
            z-index: 9999 !important;

            background-color: #552E00 !important;

            outline: 4px solid #FFD700 !important;
            outline-offset: 0 !important;

            box-shadow:
                0 0 0 400px #552E00 inset,
                0 0 400px rgba(255, 215, 0, 1) !important;

            transition:
                outline-color 0.2s,
                box-shadow 0.2s;
        }
    `;


    document.head.appendChild(style);


    // ==============================
    // 현재 오버레이
    // ==============================
    let focusOverlay = null;
    let currentTarget = null;


    // ==============================
    // 오버레이 및 원본 복원
    // ==============================
    function clearFocusOverlay() {

        if (focusOverlay) {

            focusOverlay.remove();
            focusOverlay = null;

        }


        if (currentTarget) {

            currentTarget.style.opacity = '';
            currentTarget = null;

        }

    }


    // ==============================
    // 포커스 획득
    // ==============================
    document.addEventListener('focusin', (e) => {

        const target = e.target;


        // ==============================
        // 제외 대상
        // ==============================
        if (
            !target ||
            target === document.body ||
            target.closest('.poster-card') ||
            target.tagName === 'IFRAME'
        ) {

            // 기존 오버레이 제거 및 원본 복원
            clearFocusOverlay();

            return;

        }


        // ==============================
        // 이전 오버레이 제거
        // ==============================
        clearFocusOverlay();


        currentTarget = target;


        // ==============================
        // 위치와 크기
        // ==============================
        const rect =
            target.getBoundingClientRect();


        // 크기가 없는 요소는 무시
        if (
            rect.width <= 0 ||
            rect.height <= 0
        ) {

            currentTarget = null;

            return;

        }


        // ==============================
        // 원본 요소 숨김
        // ==============================
        target.style.opacity = '0';


        // ==============================
        // Overlay 생성
        // ==============================
        focusOverlay =
            document.createElement('div');


        focusOverlay.id =
            'tv-focus-overlay';


        // ==============================
        // 원본 텍스트 복사
        //
        // .episode-item의 경우
        // strong에 있는 회차 번호만 사용
        // span에 있는 날짜는 제외
        // ==============================
        if (target.classList.contains('episode-item')) {

            const strong =
                target.querySelector('strong');


            focusOverlay.textContent =
                strong
                    ? strong.textContent.trim()
                    : '';

        } else {

            focusOverlay.textContent =
                target.textContent.trim();

        }


        // ==============================
        // Overlay 기본 스타일
        // ==============================
        Object.assign(
            focusOverlay.style,
            {

                position: 'absolute',

                top:
                    `${rect.top + window.scrollY}px`,

                left:
                    `${rect.left + window.scrollX}px`,

                width:
                    `${rect.width}px`,

                height:
                    `${rect.height}px`,

                boxSizing:
                    'border-box',

                background:
                    '#552E00',

                display:
                    'flex',

                alignItems:
                    'center',

                justifyContent:
                    'center',

                padding:
                    '4px 10px',

                zIndex:
                    '2147483647',

                pointerEvents:
                    'none',

                fontWeight:
                    'bold',

                outline:
                    '4px solid #FFD700',

                outlineOffset:
                    '0',

                boxShadow: `
                    0 0 0 400px #552E00 inset,
                    0 0 400px rgba(255, 215, 0, 1)
                `,

                transition: `
                    width 0.22s cubic-bezier(0.2, 0, 0.38, 0.9),
                    height 0.22s cubic-bezier(0.2, 0, 0.38, 0.9),
                    box-shadow 0.2s
                `
            }
        );


        // ==============================
        // 원본 글꼴 스타일 복사
        // ==============================
        let cs;


        if (target.classList.contains('episode-item')) {

            const strong =
                target.querySelector('strong');


            if (strong) {

                cs = window.getComputedStyle(strong);

            } else {

                cs = window.getComputedStyle(target);

            }

        } else {

            cs = window.getComputedStyle(target);

        }


        focusOverlay.style.fontSize = cs.fontSize;
        focusOverlay.style.fontFamily = cs.fontFamily;
        focusOverlay.style.fontWeight = cs.fontWeight;


        // ==============================
        // 글자색은 무조건 흰색
        // ==============================
        focusOverlay.style.setProperty(
            'color',
            '#FFFFFF',
            'important'
        );


        focusOverlay.style.setProperty(
            '-webkit-text-fill-color',
            '#FFFFFF',
            'important'
        );


        // ==============================
        // 화면에 추가
        // ==============================
        document.body.appendChild(
            focusOverlay
        );

    });


    // ==============================
    // 포커스 해제
    // ==============================
    document.addEventListener('focusout', (e) => {

        const target = e.target;


        // 현재 포커스 대상이 아니면 무시
        if (target !== currentTarget) {
            return;
        }


        // 원본 복원 및 오버레이 제거
        clearFocusOverlay();

    });

})();
// 검색창 추가
(function () {
    'use strict';

    // Kotlin에서 호출
    window.openSearch = function () {

        // 이미 검색창이 열려 있으면 input에 포커스
        if (document.getElementById('userscript-search')) {
            document.getElementById('userscript-search-input')?.focus();
            return;
        }

        // 검색창 CSS
        const style = document.createElement('style');
        style.id = 'userscript-search-style';

        style.textContent = `
            #userscript-search {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);

                display: flex;

                padding: 20px;

                background: #222;
                border: 2px solid #555;
                border-radius: 10px;

                z-index: 999999;
            }

            #userscript-search-input {
                width: 500px;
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
        `;

        document.head.appendChild(style);


        // 검색창 생성
        const searchBox = document.createElement('div');
        searchBox.id = 'userscript-search';

        searchBox.innerHTML = `
            <input
                id="userscript-search-input"
                type="text"
                placeholder="검색어를 입력하세요"
                autocomplete="off"
            >
        `;

        document.body.appendChild(searchBox);


        const input =
            document.getElementById(
                'userscript-search-input'
            );


        // ============================================
        // 검색
        // ============================================

        function search() {

            const keyword =
                input.value.trim();

            if (!keyword) {

                input.focus();

                return;
            }


            const url =
                mainUrl +'/search.php?q=' +
                encodeURIComponent(keyword);


            location.href = url;
        }


        // ============================================
        // DPAD CENTER / Enter
        // ============================================

        input.addEventListener('keydown', (e) => {

            const isSearchKey =
                e.key === 'Enter' ||
                e.code === 'Enter' ||
                e.code === 'NumpadEnter' ||
                e.key === 'Select' ||
                e.keyCode === 23 ||   // DPAD CENTER
                e.keyCode === 66;     // ENTER


            if (isSearchKey) {

                e.preventDefault();
                e.stopPropagation();

                search();

                return;
            }
        });


        // ============================================
        // 입력값 확인
        // ============================================

        input.addEventListener('input', () => {

            if (
                typeof NativeApp !== 'undefined' &&
                NativeApp.jsLog
            ) {

                NativeApp.jsLog(
                    '검색 입력값: ' +
                    input.value
                );
            }
        });


        // ============================================
        // 검색창이 열리면 input 포커스
        // ============================================

        requestAnimationFrame(() => {

            input.focus();

        });
    };

})();
//마무리 디버그
(function () {
	if (isWebBrowser) return;
	NativeApp.jsLog("UserScript 로드 완료");
	const now = performance.now();
	NativeApp.jsLog(`경과 시간: ${now.toFixed(3)} ms`);
})();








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
            background: #141414 !important;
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
        .poster-card:focus .poster-frame > .play {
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
                background: #141414 !important;
            }

            .poster-grid.catalog-grid {
                grid-template-columns: repeat(4, minmax(0, 1fr)) !important;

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
            .poster-card:focus {
                z-index: 1000 !important;
                outline: 4px solid #FFD700 !important;
                outline-offset: 4px !important;
                background: transparent !important;
            }

            .poster-card:focus > .poster-frame {
                transform: scale(1.025);
                box-shadow: 0 0 18px rgba(255, 215, 0, 0.35);
            }
        ` : ''}

        /* =========================================
           태블릿
        ========================================= */

        @media (max-width: 900px) {
            .poster-grid.catalog-grid {
                grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
                gap: 20px 14px !important;
            }
        }

        /* =========================================
           모바일
        ========================================= */

        @media (max-width: 600px) {
            .poster-grid.catalog-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                gap: 18px 12px !important;
                padding: 0 12px 30px !important;
            }

            .poster-card .poster-info > strong {
                font-size: 14px !important;
            }

            .poster-card .poster-info > span {
                font-size: 11px !important;
            }
        }
    `;

    function installStyle() {
        if (!document.head) return;

        let style = document.getElementById(STYLE_ID);

        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            document.head.appendChild(style);
        }

        style.textContent = css;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', installStyle);
    } else {
        installStyle();
    }

})();





/*
TMDB 포스터 검색
8c0ffa89de81017aeee4dba11012b5d6'
*/



(() => {

    // ==========================================
    // URL 검사
    // ==========================================

    if (!location.href.includes('browse')) {
        NativeApp.jsLog("선택 페이지가 아니라서 포스터 검색을 실행하지 않음");
        return;
    }

    // ==========================================
    // 설정
    // ==========================================

    const TMDB_API_KEY = '8c0ffa89de81017aeee4dba11012b5d6';

    const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

    const GRID_SELECTOR = '.poster-grid.catalog-grid';
    const CARD_SELECTOR = '.poster-card';
    const IMAGE_SELECTOR = '.poster-frame img';

    const REQUEST_DELAY = 300;

    // ==========================================
    // 상태 관리
    // ==========================================

    const searchCache = new Map();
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

        // 이미 대체 표시가 있다면 중복 생성하지 않음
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

        // 포스터 영역을 기준 위치로 설정
        if (getComputedStyle(frame).position === 'static') {
            frame.style.position = 'relative';
        }

        frame.style.overflow = 'hidden';

        // 깨진 이미지 아이콘 및 alt 텍스트 숨기기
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

        // 3. 하이픈이나 콜론 뒤의 부제 제거
        cleaned = cleaned
            .replace(/\s*[-–—:：]\s*.*/, '')
            .trim();

        add(cleaned);

        // 4. 시즌 번호 제거
        let noSeason = cleaned
            .replace(/\s*(시즌|season)\s*\d+.*$/i, '')
            .trim();

        add(noSeason);

        // 5. 회차 번호 제거
        let noEpisode = noSeason
            .replace(/\s*\d+\s*회.*$/, '')
            .trim();

        add(noEpisode);

        // 6. 마지막 숫자 제거
        let noNumber = noEpisode
            .replace(/\s*\d+\s*$/, '')
            .trim();

        add(noNumber);

        // 7. 숫자와 특수문자를 정리한 검색어
        add(
            noNumber
                .replace(/[0-9０-９]/g, '')
                .replace(/[^\p{L}\p{N}\s]/gu, '')
                .trim()
        );

        return candidates;
    }

    // ==========================================
    // TMDB 검색
    // ==========================================

    async function searchTMDB(title) {
        const candidates = normalizeSearchTitles(title);

        for (const query of candidates) {
            const key = query.toLowerCase();

            // 캐시 확인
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

                // API 오류는 검색 결과 없음으로 캐싱하지 않음
            }

            await sleep(REQUEST_DELAY);
        }

        console.warn('[TMDB] 모든 검색 실패:', title);

        return null;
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

            // 새 포스터 이미지도 로딩에 실패하면 제목 표시
            showTitleFallback(card, img, title);

            inProgress.delete(img);
            failedImages.add(img);
        };

        testImage.src = newImageUrl;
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
            setTimeout(scanCards, 300);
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
