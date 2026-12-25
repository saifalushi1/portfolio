// Builds the pictures that are made from a source file in this repository: `npm run images`.
import sharp from 'sharp';

const favicon = 'public/favicon.svg';
await sharp(favicon, { density: 288 }).resize(32).png().toFile('public/favicon-32.png');
await sharp(favicon, { density: 864 })
  .resize(180)
  .flatten({ background: '#15171c' })
  .png()
  .toFile('public/apple-touch-icon.png');

for (const version of ['a', 'b']) {
  await sharp(`src/assets/og-${version}.svg`).png({ palette: true }).toFile(`public/og-${version}.png`);
}

// Head and shoulders. The photo has 540 pixels for that, so there is no larger size.
const portrait = sharp('src/assets/portrait.jpg').extract({ left: 170, top: 14, width: 540, height: 540 });
for (const width of [200, 400, 540]) {
  const resized = portrait.clone().resize(width);
  const file = `public/shots/saif-portrait-${width}`;
  await resized.clone().avif({ quality: 60 }).toFile(`${file}.avif`);
  await resized.clone().webp({ quality: 80 }).toFile(`${file}.webp`);
  await resized.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(`${file}.jpg`);
}
