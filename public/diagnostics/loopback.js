// The only destination is the current device's IPv4 loopback; no credentials or external requests.
export const modes = Object.freeze(['https-link','https-script','https-auto','https-form','https-fetch']);
export function probeUrl(port,mode){
  if(!/^[1-9]\d{0,4}$/.test(String(port))||Number(port)>65535||!modes.includes(mode))return null;
  return 'http://127.0.0.1:'+port+'/wayfinder-health?test='+mode;
}
export function pageOptions(hash){
  const params=new URLSearchParams(hash.replace(/^#/,''));
  const port=params.get('port')??'';
  return {port:probeUrl(port,'https-link')?port:'',auto:!!probeUrl(port,'https-auto')&&params.get('auto')==='1'&&params.getAll('auto').length===1&&params.getAll('port').length===1};
}
function init(){
  const get=id=>document.getElementById(id),port=get('port'),link=get('link'),script=get('script'),form=get('form'),fetchButton=get('fetch'),target=get('target'),result=get('result');
  const options=pageOptions(location.hash);
  port.value=options.port;
  const refresh=()=>{
    const url=probeUrl(port.value,'https-link');
    link.hidden=form.hidden=!url;script.disabled=fetchButton.disabled=!url;
    if(url){link.href=url;form.action=probeUrl(port.value,'https-form').split('?')[0];target.textContent='Destination: '+url.split('?')[0];}
    else {link.removeAttribute('href');form.removeAttribute('action');target.textContent='Enter a valid listener port (1–65535).';}
  };
  port.addEventListener('input',refresh);refresh();
  script.addEventListener('click',()=>{const url=probeUrl(port.value,'https-script');if(url)location.assign(url);});
  form.addEventListener('submit',event=>{if(!probeUrl(port.value,'https-form'))event.preventDefault();});
  fetchButton.addEventListener('click',async()=>{
    const url=probeUrl(port.value,'https-fetch');if(!url)return;
    result.textContent='Waiting for browser network permission…';fetchButton.disabled=true;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{await fetch(url,{signal:controller.signal,mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});result.textContent='Browser returned from the background request. Check the app’s received-request count.';}
    catch{result.textContent='Browser blocked or could not complete the request. Check the app’s count; this does not establish whether navigation is blocked.';}
    finally{clearTimeout(timer);refresh();}
  });
  if(options.auto&&options.port)location.replace(probeUrl(options.port,'https-auto'));
}
if(typeof document!=='undefined')init();
