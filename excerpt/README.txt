POPcorn 발췌기 — 파일 안내 (고치고 싶을 때 어느 파일을 열면 되는지)

[바꾸는 일이 제일 많은 것]
 config.js        글꼴 목록 / 이미지 크기 / 메신저 색 프리셋 / 형광펜 색
 style.css        화면(버튼·카드) 색과 모양

[모드별 이미지 모양]  ← 각 모드가 파일 하나씩이에요
 mode-basic.js      📝 기본 모드
 mode-messenger.js  💬 메신저 모드 (말풍선 크기·둥글기·여백은 맨 위 숫자 AV, PADX, RAD 등)
 mode-twitter.js    🐦 트위터풍 모드 (색은 맨 위 C 안에 있어요)
 mode-board.js      🗣 익명 커뮤니티 모드 (색은 맨 위 C 안에 있어요)
 mode-ch2.js        📜 2ch 스레드 모드 (색은 맨 위 C 안에 있어요)
 mode-review.js     ⭐ 리뷰 모드 (별 색·사진 크기는 맨 위 C, PHOTO)
 sns-common.js      SNS 계열 모드가 같이 쓰는 도구
 random-profile.js  🎲 랜덤 익명 프로필 (재료 단어는 config.js 의 NICK_COLORS / NICK_FOODS)

[화면 동작]
 editor.js         ② 블록 편집 (블록 카드, 시간/좋아요/리트윗 칸)
 editor-format.js  굵게·기울임·밑줄·형광펜 버튼
 profiles.js       👤 캐릭터 프로필 칸
 main.js           ①③ 칸들을 연결하는 곳

[안쪽 부품 — 보통은 안 건드려도 돼요]
 core.js           저장(브라우저)·사진 줄이기·공통 도구
 richtext.js       글자 서식 읽기 / 줄바꿈 / 글자 그리기
 parse.js          붙여넣은 로그를 블록으로 나누기
 layout.js         쪽 나누기 + 미리보기 만들기
 export.js         PNG·PDF 저장, 백업

※ 발췌기 파일을 고쳐 올릴 때는 excerpt.html 아래쪽의 VER 숫자를 하나 올려서 같이 올려주세요.
※ 파일을 새로 추가하면 excerpt.html 아래쪽의 FILES 목록과 sw.js 의 SHELL 목록에도 적어야 해요.
