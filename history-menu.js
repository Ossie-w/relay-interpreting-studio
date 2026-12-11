// Metadata deletion is undoable during the current page session; recordings stay available for undo.
export function installHistoryMenu(onChange){
 const menu=document.createElement('div');menu.className='historyContextMenu';menu.hidden=true;menu.setAttribute('role','menu');document.body.append(menu);
 const close=()=>{menu.hidden=true;};
 document.addEventListener('contextmenu',event=>{
  const row=event.target.closest('#history [data-id]');if(!row)return;
  const records=JSON.parse(localStorage.getItem('relay-history')||'[]'),record=records.find(r=>r.id===row.dataset.id);if(!record)return;
  event.preventDefault();menu.replaceChildren();const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');button.textContent=localStorage.getItem('relay-lang')==='zh'?'删除这条记录':'Delete this record';menu.append(button);menu.hidden=false;menu.style.left=Math.min(event.clientX,innerWidth-190)+'px';menu.style.top=Math.min(event.clientY,innerHeight-70)+'px';button.focus();
  button.onclick=()=>{
   const latest=JSON.parse(localStorage.getItem('relay-history')||'[]');const index=latest.findIndex(r=>r.id===record.id);if(index<0){close();return}const removed=latest[index];
   const deleted=JSON.parse(localStorage.getItem('relay-deleted-records')||'[]');localStorage.setItem('relay-deleted-records',JSON.stringify([...new Set([...deleted,record.id])]));
   localStorage.setItem('relay-history',JSON.stringify(latest.filter(r=>r.id!==record.id)));close();onChange(record.id);
   const toast=document.createElement('div');toast.className='historyUndo';toast.setAttribute('role','status');toast.append(localStorage.getItem('relay-lang')==='zh'?'已删除记录。':'Record deleted. ');const undo=document.createElement('button');undo.textContent=localStorage.getItem('relay-lang')==='zh'?'撤销':'Undo';toast.append(undo);document.body.append(toast);
   undo.onclick=()=>{const rows=JSON.parse(localStorage.getItem('relay-history')||'[]');if(!rows.some(r=>r.id===removed.id))rows.splice(Math.min(index,rows.length),0,removed);localStorage.setItem('relay-history',JSON.stringify(rows));localStorage.setItem('relay-deleted-records',JSON.stringify(JSON.parse(localStorage.getItem('relay-deleted-records')||'[]').filter(id=>id!==removed.id)));toast.remove();onChange();};
  };
 });
 document.addEventListener('click',e=>{if(!menu.contains(e.target))close()});document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});window.addEventListener('scroll',close,true);
}
