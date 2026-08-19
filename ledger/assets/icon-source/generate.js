const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

const OUT = path.join(__dirname, "..", "images");
const PAPER = "#171511";
const PAPER_HI = "#211E19";

const glyphSvg = fs.readFileSync(path.join(__dirname, "glyph.svg"), "utf8");
const glyphSvgWhite = glyphSvg.replace(/#EA6A3C/g, "#FFFFFF");

function solid(size, color) {
  return sharp({ create: { width: size, height: size, channels: 4, background: color } }).png();
}

async function glyphOnTransparent(size, svg) {
  const buf = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  return sharp(buf);
}

async function glyphOnColor(size, svg, bg) {
  const glyph = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  return solid(size, bg).composite([{ input: glyph }]);
}

async function main() {
  // 1. flat icon (general + iOS + web use this same flat square)
  await (await glyphOnColor(1024, glyphSvg, PAPER)).toFile(path.join(OUT, "icon.png"));

  // 2. Android adaptive icon foreground — glyph only, transparent
  await (await glyphOnTransparent(1024, glyphSvg)).toFile(path.join(OUT, "android-icon-foreground.png"));

  // 3. Android adaptive icon background — solid color, no glyph
  await solid(1024, PAPER_HI).toFile(path.join(OUT, "android-icon-background.png"));

  // 4. Android monochrome (themed icon) — white glyph, transparent
  await (await glyphOnTransparent(1024, glyphSvgWhite)).toFile(path.join(OUT, "android-icon-monochrome.png"));

  // 5. favicon
  await (await glyphOnColor(196, glyphSvg, PAPER)).toFile(path.join(OUT, "favicon.png"));

  // 6. splash icon — glyph only, transparent (composited over splash backgroundColor by expo-splash-screen)
  await (await glyphOnTransparent(512, glyphSvg)).toFile(path.join(OUT, "splash-icon.png"));

  console.log("Icons generated.");
}

main().catch((e) => { console.error(e); process.exit(1); });
