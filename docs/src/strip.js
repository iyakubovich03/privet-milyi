// The photo strip: her plain shot, then the three sent photos, as wide 4:3 frames on cream paper.
import { SANS, SERIF } from "./scenes/ease.js";

const FW = 640, FH = 480, PAD = 30, GAP = 18, FOOT = 170;

export function buildStrip(frames, date) {
  const shots = frames.filter(Boolean);
  const c = document.createElement("canvas");
  c.width = FW + PAD * 2; c.height = PAD + shots.length * (FH + GAP) + FOOT;
  const g = c.getContext("2d");
  g.fillStyle = "#fbf7ef"; g.fillRect(0, 0, c.width, c.height);
  shots.forEach((img, i) => {
    // the biggest 4:3 piece of the frame, from the middle, centred on where her face is (0.42 of the height)
    const sw = Math.min(img.width, (img.height * FW) / FH), sh = (sw * FH) / FW;
    const sx = (img.width - sw) / 2, sy = Math.max(0, Math.min(img.height - sh, img.height * 0.42 - sh / 2));
    g.drawImage(img, sx, sy, sw, sh, PAD, PAD + i * (FH + GAP), FW, FH);
  });
  const fy = PAD + shots.length * (FH + GAP);
  g.textAlign = "center"; g.fillStyle = "#ff3f86"; g.font = `italic 400 64px ${SERIF}`;
  g.fillText("Привет, милый", c.width / 2, fy + 78);
  const dd = String(date.getDate()).padStart(2, "0"), mm = String(date.getMonth() + 1).padStart(2, "0");
  g.fillStyle = "#8d8378"; g.font = `500 26px ${SANS}`; g.fillText(`${dd}.${mm}.${date.getFullYear()}`, c.width / 2, fy + 126);
  return c;
}
