const fs=require('node:fs')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const {rcedit}=require('rcedit')
const pkg=require('../package.json')

async function packageWindows(){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Windows x64 is required for this target')
 const release=path.resolve('release')
 const dest=path.join(release,'WanderScreen-WebTV')
 const app=path.join(dest,'resources','app')
 fs.mkdirSync(app,{recursive:true})
 const runtime=path.dirname(require('electron'))
 fs.cpSync(runtime,dest,{recursive:true,filter:from=>!['electron.exe','default_app.asar'].includes(path.basename(from))})
 const exe=path.join(dest,pkg.productName+'.exe')
 fs.copyFileSync(path.join(runtime,'electron.exe'),exe)
 await rcedit(exe,{icon:'desktop/icon.ico','file-version':pkg.version,'product-version':pkg.version,
   'version-string':{ProductName:pkg.productName,FileDescription:pkg.description,CompanyName:pkg.productName,
     LegalCopyright:'',OriginalFilename:pkg.productName+'.exe',InternalName:'WanderScreen-WebTV'}})
 for(const part of ['dist','desktop'])fs.cpSync(part,path.join(app,part),{recursive:true})
 fs.copyFileSync('public/NOTICE.txt',path.join(dest,'NOTICE.txt'))
 const {name,productName,main,version}=pkg
 fs.writeFileSync(path.join(app,'package.json'),JSON.stringify({name,productName,main,version}))
 const archive='WanderScreen-WebTV-'+version+'-Windows-x64.zip'
 execFileSync('pwsh.exe',['-NoProfile','-File',path.resolve('scripts/archive.ps1'),archive],{windowsHide:true})
 console.log('Windows portable archive:',path.join(release,archive))
}
packageWindows().catch(err=>{console.error(err);process.exitCode=1})
