/* =========================================================
   샘플 영상 정보
   - 페이지를 처음 열면 이 영상들만 있는 상태로 시작한다.
   - uploadedAt: 게시일 (이 날짜로 "3개월 전" 같은 표시를 계산)
   - 댓글의 daysAfter: 영상이 올라오고 며칠 뒤에 달린 댓글인지
   ========================================================= */
window.MYTUBE_CATEGORIES = ["일상", "음악", "여행", "축제", "기타"];

window.MYTUBE_CHANNELS = {
  "말랑몽글구름": { subs: 12800 },
  "토마토마라탕": { subs: 45300 },
  "하울의움직이는성": { subs: 3210 },
  "우사기사랑해": { subs: 870 },
  "치이치이카와": { subs: 27600 },
  "하늘다람쥐": { subs: 5420 },
  "도토리빵": { subs: 1960 }
};

/* 쇼츠 (세로 영상) */
window.MYTUBE_SHORTS = [
  {
    title: "해운대 블루라인파크 해변열차 🚃",
    channel: "치이치이카와",
    categories: ["여행"],
    src: "samples/shorts/short1.mp4",
    thumb: "samples/shorts/short1.jpg",
    views: 241503,
    likes: 8930,
    uploadedAt: "2026-11-29T14:00:00",
    comments: [
      { name: "햇님달님", text: "창밖이 전부 바다라니… 여기 꼭 타봐야겠다 🌊", daysAfter: 1, likes: 312, dislikes: 1 },
      { name: "또또dodo", text: "미포에서 타면 이쪽 자리 앉으세요!! 꿀팁", daysAfter: 2, likes: 128, dislikes: 0 },
      { name: "치이카와덕후", text: "닉네임 귀여워요 ㅋㅋㅋ", daysAfter: 4, likes: 47, dislikes: 0 }
    ]
  },
  {
    title: "인천 을왕리 해수욕장 불꽃놀이",
    channel: "토마토마라탕",
    categories: ["축제"],
    src: "samples/shorts/short2.mp4",
    thumb: "samples/shorts/short2.jpg",
    views: 873120,
    likes: 15204,
    uploadedAt: "2026-07-30T22:00:00",
    comments: [
      { name: "살살사이다", text: "현장감 미쳤다… 저도 저기 있었어요!!", daysAfter: 1, likes: 132, dislikes: 2 },
      { name: "푸르른하늘", text: "소리 켜고 보세요 진짜 현장감 대박", daysAfter: 4, likes: 57, dislikes: 0 },
      { name: "에흉", text: "내년엔 꼭 직접 가봐야지", daysAfter: 20, likes: 11, dislikes: 0 }
    ]
  },
  {
    title: "명지대학교 인문캠 싸이 떼창현장#20260508",
    channel: "하울의움직이는성",
    categories: ["음악", "축제"],
    src: "samples/shorts/short3.mp4",
    thumb: "samples/shorts/short3.jpg",
    views: 1560000,
    likes: 2088,
    uploadedAt: "2026-05-08T23:00:00",
    comments: [
      { name: "헤헤찡", text: "물대포 맞으면서 뛰는 게 진짜 낭만이죠 ㅋㅋ", daysAfter: 1, likes: 45, dislikes: 1 },
      { name: "종강하고싶어요", text: "저 이날 맨 앞에 있었어요!!", daysAfter: 2, likes: 54, dislikes: 0 },
      { name: "펩시제로", text: "이 날 목소리 다 나갔던 기억이…", daysAfter: 3, likes: 19, dislikes: 0 }
    ]
  },
  {
    title: "부산가는 기차안 🚆 브이로그",
    channel: "우사기사랑해",
    categories: ["일상"],
    src: "samples/shorts/short4.mp4",
    thumb: "samples/shorts/short4.jpg",
    views: 3104,
    likes: 211,
    uploadedAt: "2026-03-21T10:00:00",
    comments: [
      { name: "카페인덕후", text: "감성 무엇… 저도 기차에서 노트북 해보고 싶어요", daysAfter: 2, likes: 3, dislikes: 0 }
    ]
  }
];

/* 일반 동영상 (가로 영상) */
window.MYTUBE_SAMPLES = [
  {
    title: "부산 태종대 은하수유람선 풍경",
    description: "태종대 은하수유람선 타고 바다 한 바퀴 🌊\n하얀 물살이랑 절벽 풍경이 너무 시원했어요.\n\n🎧 이어폰 끼고 파도 소리 들어보세요!",
    channel: "말랑몽글구름",
    category: "여행",
    src: "samples/sample1.mp4",
    thumb: "samples/thumb1.jpg",
    duration: 6.1,
    views: 128403,
    likes: 3412,
    uploadedAt: "2026-08-23T15:00:00",
    comments: [
      { name: "따스한마음", text: "보기만 해도 더위가 싹 가시네요 😆", daysAfter: 2, likes: 24, dislikes: 0 },
      { name: "토마토마라탕", text: "태종대 유람선 진짜 강추예요! 물 색깔 미쳤다", daysAfter: 5, likes: 8, dislikes: 0 }
    ]
  },
  {
    title: "패러글라이딩 타는 영상",
    description: "구름 위로 날아오른 날 🪂\n발 아래로 산이랑 강이 한눈에 보여서 무서운 것도 잊었어요.\n\n#패러글라이딩 #하늘여행",
    channel: "하늘다람쥐",
    category: "여행",
    src: "samples/sample2.mp4",
    thumb: "samples/thumb2.jpg",
    duration: 20,
    views: 412870,
    likes: 9120,
    uploadedAt: "2020-10-04T13:00:00",
    comments: [
      { name: "삐그덕", text: "보기만 해도 다리가 후들거려요 😱", daysAfter: 1, likes: 210, dislikes: 1 },
      { name: "미쿠미쿠", text: "강이 휘어지는 풍경 너무 예쁘다…", daysAfter: 3, likes: 88, dislikes: 0 },
      { name: "한입만요", text: "올해 안에 꼭 타본다!!", daysAfter: 40, likes: 17, dislikes: 0 }
    ]
  },
  {
    title: "크리스마스 미디어파사드 라이트쇼 🎄",
    description: "건물 전체가 스크린이 되는 크리스마스 라이트쇼 ✨\n루돌프가 튀어나올 것 같아서 한참 서서 봤어요.\n\n#크리스마스 #미디어파사드 #야경",
    channel: "도토리빵",
    category: "축제",
    src: "samples/sample3.mp4",
    thumb: "samples/thumb3.jpg",
    duration: 32,
    views: 18420,
    likes: 1032,
    uploadedAt: "2026-12-06T20:00:00",
    comments: [
      { name: "우사기넘귀엽", text: "벌써 크리스마스 분위기 물씬 🎅", daysAfter: 0, likes: 31, dislikes: 0 },
      { name: "핫치와레", text: "여기 어디예요?? 가보고 싶어요", daysAfter: 1, likes: 12, dislikes: 0 }
    ]
  }
];
