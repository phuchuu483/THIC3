// Drafts live only in the current tab. Credentials and balance permissions never enter the cache.
const drafts = new Map<string,FormData>();

export function readDraft(key:string){
  return drafts.get(key);
}

export function discardDraft(key:string){
  drafts.delete(key);
}

export function keepDraft(key:string,form:HTMLFormElement){
  const data=new FormData(form);
  data.delete('resetPassword');
  data.delete('resetPin');
  for(const field of form.querySelectorAll<HTMLInputElement>('input[type=password], .balance-editor input')){
    data.delete(field.name);
  }
  const stock=form.querySelector<HTMLInputElement>('input[name=stock]');
  if(stock && stock.value===stock.dataset.initial)data.delete('stock');
  drafts.set(key,data);
}

export function restoreDraft(key:string,form:HTMLFormElement){
  const draft=readDraft(key);
  if(!draft)return;
  for(const field of form.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('[name]')){
    if(field.closest('.balance-editor') || field.type==='hidden'||field.type==='password'||field.type==='file')continue;
    const values=draft.getAll(field.name);
    if(field instanceof HTMLInputElement && (field.type==='radio'||field.type==='checkbox')){
      field.checked=values.includes(field.value);
    }else if(field.name!=='option' && typeof values[0]==='string'){
      field.value=values[0];
    }
  }
  discardDraft(key);
}

export function outsideDialog(event:MouseEvent, dialog:HTMLDialogElement){
  if(event.target!==dialog)return false;
  const box=dialog.getBoundingClientRect();
  return event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom;
}
