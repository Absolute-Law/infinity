// مشروعmorph-engine/index.js
const express = require('express');
const app = express();
const port = 3000;
app.get('/', (req, res) => {
  res.send('محرك التحويل المتقاطع جاهز!');
});
app.listen(port, () => {
  console.log(`المحرك يعمل على المنفذ ${port}`);
});