const { imagesToIco } = require('png-to-ico');
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'app-icon--gas-mask-with-a-glowing-green-shield-ove.png');
const out = path.join(__dirname, '..', 'build', 'icon.ico');

imagesToIco([fs.readFileSync(src)])
  .then((buf) => {
    fs.writeFileSync(out, buf);
    console.log(`icon.ico created: ${buf.length} bytes`);
  })
  .catch(console.error);
