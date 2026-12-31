const express=require('express'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const multer=require('multer');
const app=express(),PORT=process.env.PORT||3000,HOST=process.env.HOST||'0.0.0.0';
const ROOT=__dirname,UP=path.join(ROOT,'uploads'),DATA=path.join(ROOT,'data'),CFG=path.join(DATA,'config.json');
fs.mkdirSync(UP,{recursive:true});fs.mkdirSync(DATA,{recursive:true});
const DEF={title:'我们的结婚纪念',subtitle:'往后余生，风雪是你，平淡是你',message:'愿岁月温柔以待，愿我们年年如今日。',date:'',theme:'rose',mode:'carousel',photos:[]};
function load(){try{return {...DEF,...JSON.parse(fs.readFileSync(CFG,'utf8'))}}catch{return {...DEF}}}
function save(c){fs.writeFileSync(CFG,JSON.stringify(c,null,2))}
if(!fs.existsSync(CFG))save(DEF);
app.use(express.json({limit:'2mb'}));
app.use('/uploads',express.static(UP,{maxAge:'7d'}));
app.use(express.static(path.join(ROOT,'public')));
app.get('/healthz',(req,res)=>res.json({ok:true,photos:load().photos.length}));
app.get('/api/config',(req,res)=>res.json(load()));
app.put('/api/config',(req,res)=>{const c=load();for(const k of['title','subtitle','message','date','theme','mode'])if(typeof req.body[k]==='string')c[k]=req.body[k].slice(0,500);save(c);res.json(c)});
const upload=multer({storage:multer.diskStorage({destination:UP,filename:(req,file,cb)=>{const ext=(path.extname(file.originalname)||'.jpg').toLowerCase().replace(/[^.a-z0-9]/g,'');cb(null,Date.now()+'-'+crypto.randomBytes(6).toString('hex')+ext)}}),limits:{fileSize:25*1024*1024},fileFilter:(req,file,cb)=>cb(null,/^image\//.test(file.mimetype))});
// Unlimited number of photos: accept any count per request, repeat uploads freely.
app.post('/api/photos',upload.any(),(req,res)=>{const c=load();let caps=[];try{caps=JSON.parse(req.body.captions||'[]')}catch{}const added=(req.files||[]).map((f,i)=>({id:crypto.randomUUID(),url:'/uploads/'+f.filename,caption:String(caps[i]||'').slice(0,200),createdAt:Date.now()}));c.photos.push(...added);save(c);res.json({added,config:c})});
app.patch('/api/photos/:id',(req,res)=>{const c=load(),p=c.photos.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:'not found'});if(typeof req.body.caption==='string')p.caption=req.body.caption.slice(0,200);save(c);res.json(c)});
app.delete('/api/photos/:id',(req,res)=>{const c=load(),i=c.photos.findIndex(x=>x.id===req.params.id);if(i<0)return res.status(404).json({error:'not found'});const[p]=c.photos.splice(i,1);try{fs.unlinkSync(path.join(UP,path.basename(p.url)))}catch{}save(c);res.json(c)});
app.post('/api/photos/reorder',(req,res)=>{const c=load(),ids=req.body.ids||[];c.photos.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));save(c);res.json(c)});
app.get('*',(req,res)=>res.sendFile(path.join(ROOT,'public','index.html')));
app.listen(PORT,HOST,()=>console.log('wedding-anniversary on '+PORT));
