import fs from 'fs';
const b64 = fs.readFileSync('public/demo-video.mp4.b64','utf8');
fs.writeFileSync('public/demo-video.mp4', Buffer.from(b64,'base64'));
console.log('demo-video.mp4 decoded');
