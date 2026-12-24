// The acknowledgment records a notice version, never a user identity.
const key='relay.acknowledged-risk';
const form=document.getElementById('risk-form');
const button=document.getElementById('accept-risk');
const check=document.getElementById('risk-check');
const status=document.getElementById('risk-status');
async function start() {
  const response=await fetch('/notice.json',{cache:'no-store'});
  if (!response.ok) throw Error('Could not load the risk notice.');
  const {notice,version}=await response.json();
  document.getElementById('risk-text').textContent=notice;
  async function enter() {
    button.disabled=true;
    document.body.dataset.notice=version;
    document.body.classList.remove('pending-risk');
    document.getElementById('risk-screen').hidden=true;
    await import('./app.js');
  }
  try {
    if (localStorage.getItem(key)===version) return enter();
  } catch { /* Ask each visit if the browser blocks storage. */ }
  check.disabled=false;
  check.onchange=()=>{button.disabled=!check.checked;};
  form.onsubmit=event=>{
    event.preventDefault();
    if (!check.checked || button.disabled) return;
    try { localStorage.setItem(key,version); } catch { /* Session only. */ }
    enter().catch(failed);
  };
  document.getElementById('decline-risk').onclick=()=>{
    check.checked=false;
    button.disabled=true;
    status.textContent='Relay remains closed. You can close this tab or accept the notice to continue.';
    check.focus();
  };
}
function failed() {
  document.body.classList.add('pending-risk');
  document.getElementById('risk-screen').hidden=false;
  status.textContent='Relay could not start. Check the local server and reload this page.';
}
start().catch(failed);
