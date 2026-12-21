// Export the shared, full-bleed artwork at launcher / taskbar sizes.
const fs=require('node:fs')
const path=require('node:path')
const sharp=require('sharp')
const ico=require('png-to-ico').default
const master=path.resolve(__dirname,'../branding/WanderScreen-WebTV.png')
const micro=path.resolve(__dirname,'../branding/WanderScreen-Micro.png')
const root=path.resolve(__dirname,'..')
const res=path.join(root,'android/app/src/main/res')
const png=size=>sharp(master).resize(size,size).png()
async function makeIcons(){
 const {width,height}=await sharp(master).metadata()
 if(width!==height||width<512)throw Error('Expected a square master of at least 512 px')
 fs.mkdirSync(path.join(res,'drawable-nodpi'),{recursive:true})
 fs.mkdirSync(path.join(res,'mipmap-xxxhdpi'),{recursive:true})
 await png(256).toFile(path.join(root,'public/logo.png'))
 await png(432).toFile(path.join(res,'drawable-nodpi/moon_sea.png'))
 // Legacy launchers and Windows need their own rounded icon silhouette.
 const clip=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" rx="232" fill="white"/></svg>')
 const [tile,small]=await Promise.all([master,micro].map(file=>sharp(file).resize(1024).ensureAlpha()
   .composite([{input:clip,blend:'dest-in'}]).png().toBuffer()))
 const sized=async n=>sharp(n<=24?small:tile).resize(n,n).png().toBuffer()
 fs.writeFileSync(path.join(res,'mipmap-xxxhdpi/ic_launcher.png'),await sized(192))
 const images=await Promise.all([16,20,24,32,40,48,64,96,128,256].map(sized))
 fs.writeFileSync(path.join(root,'desktop/icon.ico'),await ico(images))
 console.log('Exported '+width+' px artwork to Android, Windows and the shared UI.')
}
makeIcons().catch(error=>{console.error(error);process.exitCode=1})
