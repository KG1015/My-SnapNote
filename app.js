const express = require('express');
const app = express();
const userModel = require('./models/user');
const postModel = require('./models/post');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require("crypto");
const path = require("path");
const upload = require("./config/multerconfig");
const { log } = require('console');

app.set('view engine', 'ejs');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser());

app.get('/', (req, res) => {
    res.render('index');
});

app.get('/profile/upload', (req, res) => {
    res.render('profileupload');
});

app.post('/upload', isLoggedIn, upload.single("image"), async (req, res) => { //yha image jo likha hai humne, vo name = "image" hai jo hame form se aa rha hai
    let user = await userModel.findOne({email: req.user.email})
    user.profilepic = req.file.filename; 
    await user.save();
    res.redirect("/profile");
});

app.get('/login', (req, res) => {
    res.render('login');
});

app.get('/profile', isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({email: req.user.email}).populate("posts"); //populate krne se hoga ye ki, populate mongodb ko batayega ki abhi jo objectid hai post ki (yaani post ki id), uski jagah post ki puri details hi le aao, means ki post ki id ki jagah post ka pura object aa jayega, jisme content, date, likes sab kuch hoga, baaki user ki jo details aa rhi thi vo toh aayegi hi, ek baar is line ke baad do console.log, pta chl jayega
    //console.log(user);
    //console.log(user.posts); //ye ab array of object aa jayega, jisme post ki puri details hogi, na ki sirf id hogi
    res.render('profile', {user});
});

app.get('/like/:id', isLoggedIn, async (req, res) => {
    let post = await postModel.findOne({_id: req.params.id}).populate("user"); //ye populate nhi bhi likhte toh chalta, but hamare pass db se post toh aa hi raha tha jisme postSchema ke hisab se user ki id bhi thi jisne uss post ko banaya tha, but ab populate krne se hoga ye ki user ki id ki jagah uss user ka pura object aa jayega jisme uska name, email, age, username sab kuch hoga, toh ab hum uss post ke sath uss user ki details bhi dekh paayenge
    if(post.likes.indexOf(req.user.userid) === -1){ //yha humne post me jo likes ka array hai usme iss id ke user ko dhundha hai, ki agar nhi hoga (yaane === -1) then hum PUSH krenge
        post.likes.push(req.user.userid); //yha humne post.user._id nhi likha kyunki ye id toh user ki h jisne create kra h post, hum yha req.user.id likha h yaani jo id iss samay logged in hai!!...//Also upr req.user.userid me userid isliye likha hai kyunki token banate waqt humne userid: user._id bheja tha, hence vahi userid hoga req.user me, na ki _id
    }
    else{                           //now agar user ki id post ke likes array me mil jaati hai mtlb usne already like kra hua hai, then hum uski id splice kr denge, means ki unlike kr denge
        post.likes.splice(post.likes.indexOf(req.user.userid), 1); //iss index (post.likes.indexOf(req.user.userid)) ko splice kro, kitne se? 1 se!!
    }
    await post.save();              
    
    res.redirect("/profile");
});

app.get('/edit/:id', isLoggedIn, async (req, res) => {
    let post = await postModel.findOneAndUpdate({_id: req.params.id}, {content: req.body.content});
    res.redirect('/profile'); 
});

app.post('/update/:id', isLoggedIn, async (req, res) => {
    let post = await postModel.findOne({_id: req.params.id}).populate("user"); //ye populate nhi bhi likhte toh chalta, but hamare pass db se post toh aa hi raha tha jisme postSchema ke hisab se user ki id bhi thi jisne uss post ko banaya tha, but ab populate krne se hoga ye ki user ki id ki jagah uss user ka pura object aa jayega jisme uska name, email, age, username sab kuch hoga, toh ab hum uss post ke sath uss user ki details bhi dekh paayenge
    res.render('edit', {post});
});

app.post('/post', isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({email: req.user.email});
    let {content} = req.body;

    let post = await postModel.create({
        user: user._id,  //date likhne ki jarurat nhi hai, coz default me date aa jayegi
        content: content //ye content jo hai vo req.body se aaya hai, jo user ne form me dala h
    })

    user.posts.push(post._id); //user ke posts array me hum post ka id push kr rhe hai
    await user.save(); //hamne just upr haath s changes kre hai, hence yha ye likha hai
    res.redirect('/profile');
});

app.post('/register',async (req, res) => {
    let {email, password, name, username, age} = req.body;

    let user = await userModel.findOne({email}); //pehle check krenge ki ye mail exist toh nhi kr rha h??
    if(user) return res.status(500).send("User already registered!!"); //agr exist then ye aa jayega!!

    bcrypt.genSalt(10, (err, salt) => {
        bcrypt.hash(password, salt, async (err, hash) => { //yha jo password likha h wo req.body s aaya hai, jo hamne upr hi nikaal liya tha...
            let user = await userModel.create({
                username,    //or we can write... username: username and same for rest of all
                email, 
                age,
                name,
                password: hash
            });
            
           let token = jwt.sign({email: email, userid: user._id}, "shhh"); //yha "shhh" jo secret key hai, use ese nhi rakhte hai, ise procted rakhte hai, like in env file
           res.cookie("token", token);
           res.send("Registered Successfully!!");
        })
    })
});

app.post('/login',async (req, res) => {
    let {email, password} = req.body;

    let user = await userModel.findOne({email}); //pehle check krenge ki ye mail exist krti bhi h ya nhi...
    if(!user) return res.status(500).send("Something went wrong!!"); //then if nahi krti h then batayenge something went wrong, ye nhi batayenge ki email nhi h, for hacker pov...

    bcrypt.compare(password, user.password, (err, result) => {                 //yha dekhenge kis hamara password(jo dala h form me), and user.password(jo db me stored h), vo same h ya nhi
        if(result){                                                            //agr same h to0 resule me aayega true and process aage badegi!!
            let token = jwt.sign({email: email, userid: user._id}, "shhh"); 
            res.cookie("token", token);                                 
            res.status(200).redirect("/profile");
        }      
        else res.redirect("/login");
    })

});

app.get('/logout', (req, res) => {
    res.cookie("token", "");
    res.redirect("/login");
});

function isLoggedIn(req, res, next){
    if(req.cookies.token === "") res.send("/login");    //pehele dekhenge ki token me "token" h ya nhi, if nhi mtlb user logged in nhi h obviously, hence yhi se hi bahar ka raasta dikha denge!!
    else{
        let data = jwt.verify(req.cookies.token, "shhh");          //token verify hoga with the help of secret key, and after that hame data me user ki information mil jayegi decode ho kr, data me, jo nhi hum token create karte waqt token me send kr rhe the (yaani email and _id)      
        req.user = data;    //hamne req me user naam ki property banai hai and usme data daal diya. hai, because agar hum valid user hue toh hum else me aayenge and req ke andar user ki prop. me data aa jayega jo bhi user hoga, now yahi req hamari aage function me jaayegi, jaha bhi yaane jis route me bhi hum middileware lagayenge uske baad, and uss function me hum user ka data access kr paayenge agar hume use krna ho tohh!!
        next();  //simply aage yaani middileware ke aage jo function hai, hum wha continue krenge.
    }
}


app.listen(3000);