export function login(failed=false){
  const error=failed?'<p role="alert">That key didn’t match. Check your installation’s owner key.</p>':'';
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · Cellar</title><link rel="icon" href="/favicon.svg">
<style>
*{box-sizing:border-box}body{background:#100f0d;color:#f1e5cf;display:grid;min-height:100svh;place-items:center;margin:0;padding:24px;font:16px/1.5 system-ui,sans-serif}
main{width:min(100%,430px);min-width:0}header img{border-radius:12px;vertical-align:bottom}header{background:linear-gradient(65deg,#100905da,transparent),url(/art/evening.webp) 68% center/cover;border-radius:16px;padding:90px 24px 24px;font:50px/1 Georgia,serif;letter-spacing:-2px}
h1{font:normal 30px/1.15 Georgia,serif;margin:32px 0 22px}
form{display:grid;gap:10px}input,button{font:inherit;padding:13px 16px;border-radius:10px;border:1px solid #8d7957;width:100%;min-width:0}
input{background:#1b1915;color:inherit}button{background:#eed7b2;color:#341a12;cursor:pointer;font-weight:600;margin-top:10px}
p{font-size:14px;color:#cbbca3}p[role=alert]{color:#ffaca8;margin:0}
</style></head><body><main><header><img src="/favicon.svg" width="52" height="52" alt=""> Cellar</header><h1>Open your private cellar</h1>
<form method="post" action="/signin"><label for="key">Owner key</label>
<input id="key" name="key" required type="password" autocomplete="current-password" maxlength="100" autofocus>
${error}<button>Sign in</button></form>
<p>Use the key created when you set up this cellar. Your session lasts seven days.</p>
</main></body></html>`,{status:failed?401:200,headers:{'Content-Type':'text/html; charset=utf-8'}});
}
