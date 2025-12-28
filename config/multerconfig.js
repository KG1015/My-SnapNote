const multer = require('multer');
const path = require('path'); //already installed in node, just require it
const crypto = require('crypto'); //already installed in node, just require it

//Disk Storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './public/images/uploads')
  },
  filename: function (req, file, cb) {
    crypto.randomBytes(12, function(err, name){
        const fn = name.toString("hex") + path.extname(file.originalname);
        cb(null, fn);
    }) 
  }
})

const upload = multer({ storage: storage })

module.exports = upload;