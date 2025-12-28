const mongoose = require('mongoose');
//mongoose.connect("mongodb://127.0.0.1.27017/miniproject"); // This line is commented out to avoid multiple connections

const postSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user"
    },
    date:{
        type: Date,
        default: Date.now
    },
    content: String,
    likes: [{
        type: mongoose.Schema.Types.ObjectId, 
        ref: "user"
    }]
}) //yha hum is } bracket ke baad esa bhi kr sakte thee... timestamps: true, so that we can know when the post was created and updated

module.exports = mongoose.model('post', postSchema);