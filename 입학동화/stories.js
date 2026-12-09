// 걱정거리별 동화 데이터. {이름} 자리는 아이 이름으로 바뀜.
// images: 기본(성별 선택 안함/남아) 이미지 세트
// imagesByGender.girl: 여아 선택 시 쓰는 이미지 세트 (있는 스토리만)
const STORIES = {
  toilet: {
    key: "toilet",
    title: "{이름}의 학교 화장실 이야기",
    subtitle: "학교 화장실, 이제 괜찮아!",
    accent: "#8FB8DE",
    accentSoft: "#EAF3FC",
    images: ["images/toilet_1.png", "images/toilet_2.png", "images/toilet_3.png", "images/toilet_4.png", "images/toilet_5.png", "images/toilet_6.png"],
    imagesByGender: {
      girl: ["images/toilet_girl_1.png", "images/toilet_girl_2.png", "images/toilet_girl_3.png", "images/toilet_girl_4.png", "images/toilet_girl_5.png", "images/toilet_girl_6.png"]
    },
    pages: [
      { type: "cover" },
      { type: "story", img: 0,
        text: "내일은 {이름}이 초등학교에 가는 날이에요. {이름}은 정말 좋은데, 딱 하나 걱정이 있어요. '학교 화장실은 어떻게 생겼을까? 쉬는 시간에 가도 될까?'" },
      { type: "story", img: 1,
        text: "{이름}은 지금까지 집 화장실만 써봤어요. 친구들 앞에서 가는 게 조금 부끄럽고, 참았다가 실수할까 봐 걱정이 돼요. 마음속에 작은 구름이 생겼어요." },
      { type: "story", img: 4,
        text: "쉬는 시간, {이름}은 용기를 내서 화장실 앞까지 가봤어요. 그런데 문 앞에서 쭈뼛쭈뼛, 들어가지 못하고 다시 교실로 돌아왔어요. 조금 속상했지만 괜찮아요. 다음에 또 해보면 되니까요." },
      { type: "story", img: 2,
        text: "그런데 선생님이 웃으며 말했어요. '화장실 가고 싶으면 손 들고 말해도 되고, 조용히 다녀와도 괜찮아. 쉬는 시간마다 한 번씩 가보는 것도 좋아.' {이름}의 마음속 구름이 조금 작아졌어요." },
      { type: "story", img: 3,
        text: "다음 쉬는 시간, {이름}은 다시 한번 손을 들고 화장실에 다녀왔어요. 생각보다 하나도 안 무서웠어요! 손도 깨끗이 씻고 씩씩하게 교실로 돌아왔어요." },
      { type: "story", img: 5,
        text: "{이름}은 이제 알아요. 가고 싶을 때 참지 않고 말하면 된다는 걸요. 교실로 돌아오니 친구들도 선생님도 활짝 웃어줬어요. {이름}, 정말 잘했어요!" },
      { type: "tips", title: "이럴 땐 이렇게 해봐!",
        tips: [
          "쉬는 시간마다 한 번씩 화장실에 가보기",
          "가고 싶으면 참지 말고 선생님께 말하기",
          "한 번에 안 되도 괜찮아요, 다음에 또 해보면 돼요",
          "화장실 다녀온 뒤엔 손 깨끗이 씻기"
        ] }
    ]
  },

  lunch: {
    key: "lunch",
    title: "{이름}의 급식 시간 이야기",
    subtitle: "맛있게 먹어요, 급식 시간!",
    accent: "#E8A24A",
    accentSoft: "#FDF1E0",
    images: ["images/lunch_1.png", "images/lunch_2.png", "images/lunch_3.png", "images/lunch_4.png", "images/lunch_5.png", "images/lunch_6.png"],
    pages: [
      { type: "cover" },
      { type: "story", img: 0,
        text: "내일은 {이름}이 처음으로 학교 급식을 먹는 날이에요. 어떤 반찬이 나올지, 다 먹을 수 있을지 조금 걱정이 돼요." },
      { type: "story", img: 1,
        text: "급식판에는 처음 보는 반찬도 있고, 안 좋아하는 야채도 있을 것 같아요. {이름}은 '다 못 먹으면 어떡하지?' 하고 생각했어요." },
      { type: "story", img: 2,
        text: "급식 선생님이 말했어요. '먹을 수 있는 만큼만 받아도 괜찮아. 조금씩 먹어보고, 더 먹고 싶으면 더 받으면 돼.' {이름}은 마음이 조금 편해졌어요." },
      { type: "story", img: 4,
        text: "첫날은 조금만 받아서 조금만 먹었어요. 다 못 먹었지만 속상해하지 않았어요. '내일 또 해보면 되지!' 하고 {이름}은 씩씩하게 생각했어요." },
      { type: "story", img: 3,
        text: "다음 날, {이름}은 조금씩 받아서 한 입 먹어봤어요. 어? 생각보다 맛있어요! 친구들도 옆에서 맛있게 먹고 있었어요." },
      { type: "story", img: 5,
        text: "{이름}은 급식판을 깨끗이 비웠어요. 친구가 하이파이브를 하며 '{이름}이 최고야!' 하고 외쳐줬어요. 내일 급식도 기대돼요!" },
      { type: "tips", title: "이럴 땐 이렇게 해봐!",
        tips: [
          "먹을 수 있는 만큼만 받아도 괜찮아요",
          "조금씩 한 입만 먼저 먹어보기",
          "다 못 먹어도 속상해하지 않기, 내일 또 해보면 돼요",
          "맛있으면 선생님께 더 달라고 말해도 돼요"
        ] }
    ]
  },

  friend: {
    key: "friend",
    title: "{이름}의 친구 사귀기 이야기",
    subtitle: "같이 놀자, 친구야!",
    accent: "#8FC9A0",
    accentSoft: "#EBF7EE",
    images: ["images/friend_1.png", "images/friend_2.png", "images/friend_3.png", "images/friend_4.png", "images/friend_5.png", "images/friend_6.png"],
    pages: [
      { type: "cover" },
      { type: "story", img: 0,
        text: "{이름}은 학교에 가면 새로운 친구를 사귈 수 있을지 걱정이 돼요. '내 옆에 누가 앉을까? 같이 놀 친구가 있을까?'" },
      { type: "story", img: 1,
        text: "쉬는 시간, 운동장에는 친구들이 모여 재미있게 놀고 있어요. {이름}은 혼자 서서 가만히 바라만 봤어요." },
      { type: "story", img: 4,
        text: "{이름}은 용기를 내서 친구들 쪽으로 한 걸음 다가갔어요. 그런데 목소리가 입 안에서만 맴돌고 나오지 않았어요. {이름}은 다시 제자리로 돌아왔어요. 그래도 괜찮아요, 다음에 다시 해보면 되니까요." },
      { type: "story", img: 2,
        text: "선생님이 살짝 다가와 말했어요. '먼저 같이 놀자고 말해볼까? 웃으면서 이름을 물어봐도 좋아.' {이름}은 숨을 크게 쉬고 다시 용기를 냈어요." },
      { type: "story", img: 2,
        text: "{이름}은 친구들에게 다가가 '나도 같이 놀아도 돼?' 하고 물었어요. 친구들이 '그래, 같이 하자!' 하며 반갑게 맞아줬어요." },
      { type: "story", img: 3,
        text: "{이름}은 친구들과 손을 잡고 웃었어요. 이제 학교 가는 길이 더 기다려져요. 혼자가 아니라 친구들이 있으니까요!" },
      { type: "story", img: 5,
        text: "다음 날도, 그다음 날도 {이름}은 친구들과 신나게 뛰어놀았어요. 처음엔 어려웠지만, 한 번 용기를 내니까 친구가 이렇게 많이 생겼어요!" },
      { type: "tips", title: "이럴 땐 이렇게 해봐!",
        tips: [
          "먼저 웃으며 이름을 물어보기",
          "'같이 놀아도 돼?' 하고 말 걸어보기",
          "용기가 안 나도 괜찮아요, 다음에 다시 해보면 돼요",
          "한 명이랑만 친해져도 충분해요"
        ] }
    ]
  }
};

// English edition. Not a translation of STORIES — written fresh for an
// English-speaking audience, same structure/pages/images so the artwork maps 1:1.
// {name} is the placeholder swapped for the child's name (see fillName in app.js).
const STORIES_EN = {
  toilet: {
    key: "toilet",
    title: "{name}'s School Bathroom Story",
    subtitle: "The school bathroom? No big deal!",
    accent: "#8FB8DE",
    accentSoft: "#EAF3FC",
    images: ["images/toilet_1.png", "images/toilet_2.png", "images/toilet_3.png", "images/toilet_4.png", "images/toilet_5.png", "images/toilet_6.png"],
    imagesByGender: {
      girl: ["images/toilet_girl_1.png", "images/toilet_girl_2.png", "images/toilet_girl_3.png", "images/toilet_girl_4.png", "images/toilet_girl_5.png", "images/toilet_girl_6.png"]
    },
    pages: [
      { type: "cover" },
      { type: "story", img: 0,
        text: "Tomorrow is {name}'s first day of elementary school. {name} is so excited — but there's one little worry. What does the school bathroom even look like? Is it okay to go during recess?" },
      { type: "story", img: 1,
        text: "{name} has only ever used the bathroom at home. Going somewhere new, with other kids around, feels a little embarrassing — and what if {name} can't hold it in time? A small cloud of worry starts to form." },
      { type: "story", img: 4,
        text: "At recess, {name} bravely walked all the way to the bathroom door... and then stopped. {name} turned around and went back to class without going in. That's okay, though — there's always next time." },
      { type: "story", img: 2,
        text: "Then the teacher smiled and said, \"You can raise your hand and ask, or just quietly go on your own. It's a good idea to try going once every recess.\" The worry cloud in {name}'s mind got a little smaller." },
      { type: "story", img: 3,
        text: "At the next recess, {name} raised a hand and went to the bathroom again. It wasn't scary at all! {name} washed up and walked back to class feeling proud." },
      { type: "story", img: 5,
        text: "Now {name} knows the secret: never hold it in, just ask. Back in the classroom, friends and the teacher gave {name} a big smile. Great job, {name}!" },
      { type: "tips", title: "Here's what helps!",
        tips: [
          "Try going to the bathroom once every recess",
          "If you need to go, just ask your teacher — don't hold it in",
          "It's okay if it doesn't work the first time, you can try again",
          "Always wash your hands after"
        ] }
    ]
  },

  lunch: {
    key: "lunch",
    title: "{name}'s School Lunch Story",
    subtitle: "Lunchtime is the best time!",
    accent: "#E8A24A",
    accentSoft: "#FDF1E0",
    images: ["images/lunch_1.png", "images/lunch_2.png", "images/lunch_3.png", "images/lunch_4.png", "images/lunch_5.png", "images/lunch_6.png"],
    pages: [
      { type: "cover" },
      { type: "story", img: 0,
        text: "Tomorrow {name} gets to try school lunch for the very first time. What will be on the tray? Will {name} be able to finish it all? A tiny bit of worry creeps in." },
      { type: "story", img: 1,
        text: "The lunch tray might have foods {name} has never seen before — maybe even a vegetable {name} doesn't love. \"What if I can't finish it?\" {name} wondered." },
      { type: "story", img: 2,
        text: "The lunch helper smiled and said, \"You can take just as much as you can eat. Try a little bit, and if you want more, you can always ask for seconds.\" {name} felt a little better already." },
      { type: "story", img: 4,
        text: "On the first day, {name} took a small amount and ate just a little. Not everything got finished, but that's alright. \"I'll try again tomorrow,\" {name} thought bravely." },
      { type: "story", img: 3,
        text: "The next day, {name} took a small portion and tried one bite. Wait... it's actually pretty good! The other kids nearby were enjoying their lunch too." },
      { type: "story", img: 5,
        text: "{name} finished the whole tray, nice and clean! A friend gave {name} a high five and cheered, \"{name}, you did it!\" Tomorrow's lunch is already something to look forward to." },
      { type: "tips", title: "Here's what helps!",
        tips: [
          "It's fine to take only as much as you can eat",
          "Try one small bite before deciding",
          "Don't worry if you can't finish it all — there's always tomorrow",
          "If it's tasty, it's okay to ask for more"
        ] }
    ]
  },

  friend: {
    key: "friend",
    title: "{name}'s New Friends Story",
    subtitle: "Come play with me!",
    accent: "#8FC9A0",
    accentSoft: "#EBF7EE",
    images: ["images/friend_1.png", "images/friend_2.png", "images/friend_3.png", "images/friend_4.png", "images/friend_5.png", "images/friend_6.png"],
    pages: [
      { type: "cover" },
      { type: "story", img: 0,
        text: "{name} wonders what it will be like to make new friends at school. Who will sit nearby? Will there be someone to play with?" },
      { type: "story", img: 1,
        text: "At recess, kids were already laughing and playing together on the playground. {name} stood off to the side, just watching." },
      { type: "story", img: 4,
        text: "{name} took a brave step closer to the group... but the words got stuck and wouldn't come out. {name} stepped back. That's okay — there's always another chance to try." },
      { type: "story", img: 2,
        text: "The teacher came over gently and said, \"Why not ask if you can play too? A smile and asking their name is a great way to start.\" {name} took a deep breath and found some courage." },
      { type: "story", img: 2,
        text: "{name} walked up and asked, \"Can I play too?\" The other kids smiled and said, \"Sure, come join us!\"" },
      { type: "story", img: 3,
        text: "{name} held hands with new friends and laughed along with them. Now the walk to school feels a little more exciting — because {name} isn't alone anymore." },
      { type: "story", img: 5,
        text: "The next day, and the day after that, {name} kept playing and laughing with friends. It felt hard at first, but one little bit of courage brought so many new friends!" },
      { type: "tips", title: "Here's what helps!",
        tips: [
          "Smile first and ask their name",
          "Try saying, \"Can I play too?\"",
          "It's okay if you're not ready — you can try again later",
          "Even just one good friend is more than enough"
        ] }
    ]
  }
};
