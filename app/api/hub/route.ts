import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { seed } from '../../seed';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 try{const user=await getChatGPTUser(); const {results}=await env.DB.prepare('SELECT id,kind,payload,owner,created FROM records ORDER BY created ASC').all();
 return json({records:[...seed,...results.map((r:any)=>({...JSON.parse(r.payload),id:r.id,kind:r.kind,created:r.created,mine:r.owner===user?.userId}))],user:user?{name:user.displayName||user.email}:null});
 }catch{return json({error:'دریافت اطلاعات انجام نشد. دوباره تلاش کنید.'},503)}
}
export async function POST(request:Request){
 if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return json({error:'درخواست معتبر نیست.'},403);
 const user=await getChatGPTUser();
 try{
 if(Number(request.headers.get('content-length')||0)>21*1024*1024)return json({error:'حجم درخواست بیش از حد مجاز است.'},413);
 const contentType=request.headers.get('content-type')||'';
 let data:any, file:File|null=null;
 if(contentType.includes('multipart/form-data')){const form=await request.formData();data=JSON.parse(String(form.get('data')));const value=form.get('file');if(value instanceof File)file=value;} else data=await request.json();
 if(!user&&!['post','reply'].includes(data.kind))return json({error:'ثبت این مورد نیاز به ورود دارد.'},401);
 const kinds=['student','course','session','resource','post','reply','task'];if(!kinds.includes(data.kind))return json({error:'نوع اطلاعات معتبر نیست.'},400);
 const payload:any={};for(const key of ['title','name','group','role','category','teacher','units','day','start','end','classUrl','room','course','content','parent','due']){if(data[key]!=null)payload[key]=String(data[key]).trim().slice(0,key==='content'?6000:250)}
 if(data.kind==='student'&&!payload.name)return json({error:'نام دانشجو را وارد کنید.'},400);
 if(['course','session','resource','post'].includes(data.kind)&&!payload.title)return json({error:'عنوان را وارد کنید.'},400);
 if(['post','reply'].includes(data.kind)&&!payload.content)return json({error:'متن را وارد کنید.'},400);
 if(!(payload.title||payload.name||payload.content))return json({error:'اطلاعات ضروری را کامل کنید.'},400);
 if(['student','course','session'].includes(data.kind)&&!['1','2','all'].includes(payload.group))return json({error:'گروه معتبر را انتخاب کنید.'},400);
 if(['course','session'].includes(data.kind)&&(!payload.start||!payload.end||payload.start>=payload.end))return json({error:'ساعت پایان باید بعد از شروع باشد.'},400);
 if(payload.classUrl&&!/^https?:\/\//i.test(payload.classUrl))return json({error:'لینک کلاس باید با http یا https شروع شود.'},400);
 const id=crypto.randomUUID();
 if(data.kind==='resource'){
 if(!file||file.size===0)return json({error:'یک فایل انتخاب کنید.'},400);
 if(file.size>20*1024*1024)return json({error:'حداکثر حجم فایل ۲۰ مگابایت است.'},400);
 if(!/\.(pdf|docx?|pptx?|xlsx?|txt|zip|png|jpe?g)$/i.test(file.name))return json({error:'فرمت فایل پشتیبانی نمی‌شود.'},400);
 payload.fileName=file.name.slice(0,200);payload.size=file.size;payload.fileId=id;
 await env.BUCKET.put(id,file.stream(),{httpMetadata:{contentType:'application/octet-stream'},customMetadata:{name:payload.fileName}});
 }
 if(['post','reply'].includes(data.kind)){payload.author=String(data.author||'').trim().slice(0,100);if(!payload.author)return json({error:'نام خود را وارد کنید.'},400)}else payload.author=user?.displayName||'هم‌کلاسی'; const created=Date.now();
 try{await env.DB.prepare('INSERT INTO records (id,kind,payload,owner,created) VALUES (?,?,?,?,?)').bind(id,data.kind,JSON.stringify(payload),user?.userId||'guest:'+crypto.randomUUID(),created).run()}catch(error){if(file)await env.BUCKET.delete(id);throw error}
 return json({...payload,id,kind:data.kind,created,mine:true},201);
 }catch{return json({error:'ثبت اطلاعات انجام نشد. دوباره تلاش کنید.'},500)}
}
export async function DELETE(request:Request){if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return json({error:'درخواست معتبر نیست.'},403);const user=await getChatGPTUser();if(!user)return json({error:'ابتدا وارد حساب شوید.'},401);const id=new URL(request.url).searchParams.get('id');const row:any=await env.DB.prepare('SELECT owner,kind FROM records WHERE id=?').bind(id).first();if(!row||row.owner!==user.userId)return json({error:'فقط اطلاعات ثبت‌شدهٔ خودتان را می‌توانید حذف کنید.'},403);await env.DB.prepare('DELETE FROM records WHERE id=?').bind(id).run();if(row.kind==='resource')await env.BUCKET.delete(id!);return json({ok:true})}
