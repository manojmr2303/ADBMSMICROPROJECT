const bcrypt = require('bcrypt');
const hash = bcrypt.hashSync('HeadAdmin123', 10);
console.log(hash);
