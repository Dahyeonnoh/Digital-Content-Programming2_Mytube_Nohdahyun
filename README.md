# MyTube 🎬

유튜브의 **"영상 업로드 → 목록 → 시청"** 흐름을 따라 만든 시연용 동영상 플랫폼입니다.
디지털콘텐츠프로그래밍2 기말과제.

🔗 **시연 링크**: https://dahyeonnoh.github.io/Digital-Content-Programming2_Mytube_Nohdahyun/

## 특징
- **서버 없이 브라우저만으로 동작**합니다. 업로드한 영상은 인터넷으로 전송되지 않고 내 브라우저 메모리에만 저장됩니다.
- 그래서 링크에 들어온 사람마다 **각자 따로** 시험해 볼 수 있고, 다른 사람이 올린 영상은 보이지 않습니다.
- 페이지를 닫거나 새로고침하면 **샘플 영상 3개와 쇼츠 4개만 있는 처음 상태로 초기화**됩니다.

## 기능
| 화면 | 기능 |
|---|---|
| 홈 | 영상 카드 그리드, 카테고리 칩 필터, 썸네일에 마우스를 올리면 미리보기 재생 |
| 검색 | 제목·설명·채널명으로 검색 (`/` 키로 검색창 이동) |
| 업로드 | 드래그 앤 드롭, 제목·설명·채널명·카테고리 입력, 썸네일 3장 자동 캡처 후 선택 |
| 시청 | 영상 재생, 조회수 증가, 설명 더보기, 다른 영상 목록 |
| 쇼츠 | 세로 영상을 위아래로 넘기며 보기, 하트(두 번 클릭 하트), 댓글 창, 댓글 하트, 소리 켜기/끄기 |
| 좋아요 / 구독 | 누르면 애니메이션과 숫자 변화, 안내 메시지 (인터랙션만) |
| 댓글 | 이름과 내용 입력 후 바로 표시, 댓글 좋아요 |
| 기타 | 다크 모드, 반응형 화면 (PC / 태블릿 / 모바일) |

## 사용 기술
- HTML / CSS / JavaScript (프레임워크 없음)
- `URL.createObjectURL()` : 고른 파일을 브라우저 안의 임시 주소로 만들어 재생
- `<canvas>` : 영상의 한 장면을 그려서 썸네일 이미지 생성 (세로 영상은 양옆을 흐린 배경으로 채움)
- `location.hash` + `hashchange` : 한 페이지 안에서 화면만 바꾸는 SPA 라우팅
- `IntersectionObserver` + CSS `scroll-snap` : 쇼츠를 한 개씩 딱 맞게 넘기고, 지금 화면에 보이는 영상만 재생
- ffmpeg : 세로 샘플 영상을 16:9 가로 영상으로 변환 (아래 명령)

```
ffmpeg -i 원본.mp4 -filter_complex "[0:v]split=2[bg][fg];[bg]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,boxblur=25:3,eq=brightness=-0.1:saturation=1.2[b];[fg]scale=-2:720[f];[b][f]overlay=(W-w)/2:0,format=yuv420p" -c:v libx264 -crf 24 -c:a aac -movflags +faststart sample.mp4
```

## 파일 구조
```
index.html       페이지 뼈대 (상단바, 사이드바)
css/style.css    디자인, 다크 모드, 반응형
js/data.js       샘플 영상 정보
js/app.js        화면 전환, 업로드, 재생, 좋아요, 구독, 댓글, 검색
samples/         가로로 변환한 샘플 영상과 썸네일
```

## 실행 방법
- 시연 링크로 접속하면 됩니다.
- 내 컴퓨터에서 실행하려면 VS Code의 Live Server 같은 로컬 서버로 `index.html`을 여세요.
