// 입학 적응 동화 PDF 생성기 — 전부 브라우저에서 처리, 서버 없음.

const PAGE_W = 1240;
const PAGE_H = 1754; // A4 비율 (210 x 297mm)에 가깝게

let selectedWorry = "toilet";
let selectedGender = "none";

document.getElementById("worryGrid").addEventListener("click", (e) => {
  const opt = e.target.closest(".worry-opt");
  if (!opt) return;
  document.querySelectorAll(".worry-opt").forEach((el) => el.classList.remove("selected"));
  opt.classList.add("selected");
  selectedWorry = opt.dataset.worry;
});

document.getElementById("genderGrid").addEventListener("click", (e) => {
  const opt = e.target.closest(".gender-opt");
  if (!opt) return;
  document.querySelectorAll(".gender-opt").forEach((el) => el.classList.remove("selected"));
  opt.classList.add("selected");
  selectedGender = opt.dataset.gender;
});

// 스토리와 선택된 성별에 맞는 이미지 세트를 고른다.
// 여아 전용 세트가 있는 스토리(화장실)는 여아 선택 시 그 세트를 쓰고,
// 그 외(선택 안함/남아, 또는 여아 세트가 없는 스토리)는 기본 세트를 쓴다.
function pickImages(story, gender) {
  if (gender === "girl" && story.imagesByGender && story.imagesByGender.girl) {
    return story.imagesByGender.girl;
  }
  return story.images;
}

function fillName(text, name) {
  return text.split("{이름}").join(name);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지를 불러오지 못했어요: " + src));
    img.src = src;
  });
}

async function ensureFonts() {
  try {
    await Promise.all([
      document.fonts.load('400 40px "Jua"'),
      document.fonts.load('400 30px "Gowun Dodum"'),
    ]);
    await document.fonts.ready;
  } catch (e) {
    // 폰트 로딩 실패해도 기본 폰트로 계속 진행
  }
}

// 캔버스에 글자를 폭에 맞춰 줄바꿈 (한국어는 어절 단위, 넘치면 글자 단위)
function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
      continue;
    }
    if (line) lines.push(line);
    // word 자체가 너무 길면 글자 단위로 쪼갠다
    if (ctx.measureText(word).width > maxWidth) {
      let chunk = "";
      for (const ch of word) {
        const t2 = chunk + ch;
        if (ctx.measureText(t2).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = t2;
        }
      }
      line = chunk;
    } else {
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function newPageCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFDF8";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function drawImageContain(ctx, img, x, y, w, h) {
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawCoverPage(story, name, img) {
  const { canvas, ctx } = newPageCanvas();

  // 배경 색 밴드
  ctx.fillStyle = story.accentSoft;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  const margin = 70;
  const imgBoxH = 980;
  if (img) {
    ctx.save();
    roundRect(ctx, margin, 110, PAGE_W - margin * 2, imgBoxH, 36);
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(margin, 110, PAGE_W - margin * 2, imgBoxH);
    drawImageContain(ctx, img, margin, 110, PAGE_W - margin * 2, imgBoxH);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = story.accent;
  ctx.font = '400 26px "Gowun Dodum"';
  ctx.fillText(fillName(story.subtitle, name), PAGE_W / 2, 1180);

  ctx.fillStyle = "#4A3B2A";
  ctx.font = '700 64px "Jua"';
  const titleLines = wrapText(ctx, fillName(story.title, name), PAGE_W - margin * 2.4);
  let ty = 1270;
  for (const line of titleLines) {
    ctx.fillText(line, PAGE_W / 2, ty);
    ty += 80;
  }

  ctx.fillStyle = "#8A7660";
  ctx.font = '400 28px "Gowun Dodum"';
  ctx.fillText("우리 아이 입학 적응 동화", PAGE_W / 2, PAGE_H - 90);

  return canvas;
}

function drawStoryPage(story, pageText, img) {
  const { canvas, ctx } = newPageCanvas();
  const margin = 70;
  const imgBoxH = 820;

  if (img) {
    ctx.save();
    roundRect(ctx, margin, margin, PAGE_W - margin * 2, imgBoxH, 32);
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(margin, margin, PAGE_W - margin * 2, imgBoxH);
    drawImageContain(ctx, img, margin, margin, PAGE_W - margin * 2, imgBoxH);
    ctx.restore();
  }

  // 글자 박스
  const textBoxY = margin + imgBoxH + 50;
  const textBoxH = PAGE_H - textBoxY - margin;
  ctx.save();
  roundRect(ctx, margin, textBoxY, PAGE_W - margin * 2, textBoxH, 28);
  ctx.fillStyle = story.accentSoft;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#4A3B2A";
  ctx.font = '400 38px "Gowun Dodum"';
  ctx.textAlign = "left";
  const lines = wrapText(ctx, pageText, PAGE_W - margin * 2 - 80);
  const lineHeight = 58;
  const totalTextH = lines.length * lineHeight;
  let ly = textBoxY + (textBoxH - totalTextH) / 2 + 40;
  for (const line of lines) {
    ctx.fillText(line, margin + 40, ly);
    ly += lineHeight;
  }

  return canvas;
}

function drawTipsPage(story, page) {
  const { canvas, ctx } = newPageCanvas();
  const margin = 70;

  ctx.fillStyle = story.accentSoft;
  ctx.fillRect(0, 0, PAGE_W, 260);

  ctx.textAlign = "center";
  ctx.fillStyle = story.accent;
  ctx.font = '700 56px "Jua"';
  ctx.fillText(page.title, PAGE_W / 2, 160);

  ctx.textAlign = "left";
  let y = 380;
  const boxX = margin;
  const boxW = PAGE_W - margin * 2;

  page.tips.forEach((tip, i) => {
    const boxH = 180;
    ctx.save();
    roundRect(ctx, boxX, y, boxW, boxH, 26);
    ctx.fillStyle = "#FFFBF4";
    ctx.fill();
    ctx.strokeStyle = story.accentSoft;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // 번호 원
    ctx.beginPath();
    ctx.arc(boxX + 90, y + boxH / 2, 46, 0, Math.PI * 2);
    ctx.fillStyle = story.accent;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = '700 44px "Jua"';
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), boxX + 90, y + boxH / 2 + 16);

    ctx.textAlign = "left";
    ctx.fillStyle = "#4A3B2A";
    ctx.font = '400 34px "Gowun Dodum"';
    const lines = wrapText(ctx, tip, boxW - 230);
    const lh = 44;
    let ty = y + boxH / 2 - ((lines.length - 1) * lh) / 2 + 12;
    for (const line of lines) {
      ctx.fillText(line, boxX + 165, ty);
      ty += lh;
    }

    y += boxH + 30;
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#AE9B82";
  ctx.font = '400 26px "Gowun Dodum"';
  ctx.fillText("우리 아이 입학 적응 동화 · 끝", PAGE_W / 2, PAGE_H - 70);

  return canvas;
}

async function makePdf() {
  const btn = document.getElementById("makeBtn");
  const status = document.getElementById("status");
  const nameInput = document.getElementById("childName");
  let name = nameInput.value.trim();
  if (!name) name = "우리 아이";
  if (name.length > 10) name = name.slice(0, 10);

  const story = STORIES[selectedWorry];
  const storyImages = pickImages(story, selectedGender);

  btn.disabled = true;
  status.textContent = "동화를 만들고 있어요... 📖";

  try {
    await ensureFonts();

    const imgCache = {};
    for (const src of storyImages) {
      imgCache[src] = await loadImage(src);
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: "mm", format: "a4" });

    let first = true;
    for (const page of story.pages) {
      let canvas;
      if (page.type === "cover") {
        canvas = drawCoverPage(story, name, imgCache[storyImages[0]]);
      } else if (page.type === "story") {
        canvas = drawStoryPage(story, fillName(page.text, name), imgCache[storyImages[page.img]]);
      } else if (page.type === "tips") {
        canvas = drawTipsPage(story, page);
      }
      const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      if (!first) pdf.addPage();
      pdf.addImage(dataUrl, "JPEG", 0, 0, 210, 297);
      first = false;
    }

    const safeName = name.replace(/[^\p{L}\p{N}]/gu, "");
    pdf.save(`${safeName}_${story.key}_입학동화.pdf`);
    status.textContent = "완성했어요! 다운로드를 확인해주세요 💛";
  } catch (err) {
    console.error(err);
    status.textContent = "만드는 중 문제가 생겼어요: " + err.message;
  } finally {
    btn.disabled = false;
  }
}

document.getElementById("makeBtn").addEventListener("click", makePdf);
