require('dotenv').config();
const express = require('express');
const path = require('node:path');
const router = require('./routes/resumeAssistant');

const app = express();
app.use('/api', router);
app.use(express.static(path.join(__dirname, '../public')));

if (require.main === module) {
  const port = process.env.PORT || 3001;
  app.listen(port, () => console.log(`Ximi Career listening on port ${port}`));
}

module.exports = app;
