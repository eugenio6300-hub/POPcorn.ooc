/* ============================================================
   발췌기 설정 모음 — 글꼴·이미지 크기·메신저 색 프리셋을 바꾸고 싶으면 여기만 고치세요.
   (모든 파일은 EX 라는 하나의 보관함을 같이 씁니다)
   ============================================================ */
window.EX = window.EX || {};
(function (EX) {
  "use strict";

  // ★ 글꼴 목록 ★ (excerpt.html 맨 위 <link>·@font-face 에도 같은 글꼴을 추가해야 해요)
  // id = 저장용 이름 / css = 캔버스에 그릴 때 쓰는 글꼴 이름 / web = true 면 글꼴이 다 불러와질 때까지 기다림
  EX.FONTS = [
    { id: "noto", label: "노토 산스 (기본)", css: '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', web: true },
    { id: "ridi", label: "리디바탕",         css: '"Ridibatang","Noto Serif KR",serif',                                web: true },
  ];

  // 이미지 크기 (가로는 항상 1080)
  EX.PAGES = {
    square:   { label: "정사각형 1080×1080", h: 1080 },
    portrait: { label: "세로 4:5 · 1080×1350", h: 1350 },
    tall:     { label: "세로 9:16 · 1080×1920", h: 1920 },
  };

  EX.W = 1080;
  EX.L = { marginX: 40, marginY: 40, avatar: 140, gap: 20, rightPad: 96 }; // 기본 모드 배치(px)

  // 모드 탭: 위쪽 큰 탭(그룹) → SNS 는 아래에 세부 탭이 한 줄 더 나와요. [id, 이름, 설명]
  EX.MODE_GROUPS = [
    { id: "basic",     label: "📝 기본",   modes: [["basic", "기본", "프로필 사진 + 이름 + 글이 흰 배경에 이어지는 기본 모양이에요."]] },
    { id: "messenger", label: "💬 메신저", modes: [["messenger", "메신저", "말풍선 대화창 모양이에요. 프로필에서 '나'를 체크한 사람이 오른쪽에 나와요."]] },
    { id: "sns",       label: "🌐 SNS",    modes: [
      ["twitter", "🐦 트위터풍", "대사 블록 하나가 트윗 하나예요."],
      ["board",   "🗣 익명 커뮤니티", "익명 게시판의 댓글 목록 모양이에요. 닉네임(아이디)이 나와요."],
      ["ch2",     "📜 2ch 스레드", "일본 2ch(익명 게시판) 스레드 모양이에요. 번호·名前·ID가 붙어요."],
      ["review",  "⭐ 리뷰", "상품 소개 아래에 리뷰가 달린 모양이에요. 리뷰 글 속 ★☆는 별점으로 바뀌어요."],
    ] },
  ];
  EX.MODE_IDS = ["basic", "messenger", "twitter", "board", "ch2", "review"];
  EX.SNS_IDS = ["twitter", "board", "ch2", "review"];

  // 랜덤 닉네임 재료: "색깔 접두사 + 식재료" (예: 파란사과, 빨간양파)
  EX.NICK_COLORS = ["빨간", "파란", "노란", "초록", "보라", "주황", "하얀", "까만", "분홍", "연두", "하늘", "갈색"];
  EX.NICK_FOODS = ["사과", "양파", "당근", "감자", "토마토", "마늘", "고구마", "브로콜리", "오이", "파프리카", "양배추", "버섯", "옥수수", "두부", "가지", "호박", "대파", "시금치", "레몬", "바나나", "딸기", "복숭아", "포도", "키위", "생강", "무", "배추", "콩나물", "아보카도", "피망"];

  // 메신저 색 프리셋: bg = 대화창 배경 / me = 내 말풍선 / other = 상대 말풍선
  // (글자색은 말풍선 색에 맞춰 자동으로 검정/흰색이 돼요)
  EX.MSG_PRESETS = [
    { id: "yellow",   label: "노랑",   bg: "#b9cbdc", me: "#fee500", other: "#ffffff" },
    { id: "blue",     label: "파랑",   bg: "#e8f0fe", me: "#4c8dff", other: "#ffffff" },
    { id: "mint",     label: "민트",   bg: "#e9f6f2", me: "#5ccfae", other: "#ffffff" },
    { id: "pink",     label: "핑크",   bg: "#fff0f5", me: "#ff8fb4", other: "#ffffff" },
    { id: "lavender", label: "라벤더", bg: "#efeaff", me: "#8f7dff", other: "#ffffff" },
    { id: "mono",     label: "모노",   bg: "#ffffff", me: "#e6e6ec", other: "#f3f3f6" },
    { id: "dark",     label: "다크",   bg: "#1c1d24", me: "#6a5cff", other: "#32343f" },
  ];

  // 글자 형광펜 색 (이름, 색)
  EX.HL_COLORS = [["파스텔 파랑", "#cfe8ff"], ["파스텔 노랑", "#fff3b0"], ["파스텔 초록", "#d3f5d0"], ["파스텔 분홍", "#ffd6e5"]];

  // 줄 맨 앞에 오면 안 되는 문장부호 (앞 줄 끝에 붙여둠)
  EX.NO_START = new Set([..."., !?)]}”’」』…~、。，．！？:;"].filter((c) => c !== " "));
})(window.EX);
