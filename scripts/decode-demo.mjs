import fs from 'fs';
for (const f of ['demo-video.mp4','ronaldo-action.webp','ronaldo-hero.webp','demo-poster.jpg','og-image.jpg']) {
  fs.writeFileSync('public/'+f, Buffer.from(fs.readFileSync('public/'+f+'.b64','utf8'),'base64'));
  console.log(f,'decoded');
}
