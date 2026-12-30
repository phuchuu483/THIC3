import {friendCountsSQL} from './reads.mjs';
// Scope the chat lookup to the current inbox. Never join every message to the session.
export const eventSQL=`SELECT u.id,u.chat_allowed,
 ${friendCountsSQL} AS friends,
 (SELECT COUNT(*) FROM chat_unread WHERE viewer=u.id) AS unread,
 CASE WHEN u.role='admin' THEN (SELECT MAX(id) FROM chat_messages)
 ELSE (SELECT MAX(id) FROM chat_messages WHERE owner=u.id) END AS last,
 CASE WHEN u.role='admin' THEN (SELECT sent FROM chat_messages ORDER BY id DESC LIMIT 1)
 ELSE (SELECT sent FROM chat_messages WHERE owner=u.id ORDER BY id DESC LIMIT 1) END AS sent,
 CASE WHEN u.role='admin' THEN (SELECT COUNT(*) FROM chat_messages)
 ELSE (SELECT COUNT(*) FROM chat_messages WHERE owner=u.id) END AS total,
 CASE WHEN u.role='admin' THEN (SELECT COUNT(*) || '/' || COUNT(ended) FROM attempts) END AS attempts,
 CASE WHEN u.role='admin' THEN (SELECT COUNT(*) FROM training_notes WHERE reply IS NULL)
 ELSE (SELECT MAX(replied) FROM training_notes WHERE owner=u.id) END AS notes,
 (SELECT COUNT(*) || '/' || COALESCE(MAX(id),0) || '/' || COALESCE(SUM(revision),0) || '/' || COALESCE(SUM(seen),0)
  FROM user_notices WHERE recipient=u.id) AS notices
 FROM sessions s JOIN users u ON u.id=s.user WHERE s.key=? AND s.expires>? AND u.active=1`;

export function changes(previous,row){
 if(!previous)return [];
 const events=[];
 if(row.sent!==previous.sent || row.last!==previous.last || row.total!==previous.total || row.chat_allowed!==previous.chat_allowed)
  events.push(row.last>previous.last && row.total-previous.total===row.last-previous.last?'changed':'reset');
 else if(row.unread!==previous.unread)events.push('read');
 if(row.friends!==previous.friends)events.push('friend-chat');
 if(row.notices!==previous.notices)events.push('notice');
 if(row.attempts!==previous.attempts)events.push('submission');
 if(row.notes!==previous.notes)events.push('training-notes');
 return events;
}

export function chatEvents(remote,key,request){
 let previous,checks=0,closed=false,quiet=0;
 const active=new URL(request.url).searchParams.get('live')==='1';
 const encoder=new TextEncoder();
 return new Response(new ReadableStream({
  async pull(controller){
   if(checks++)await new Promise(resolve=>setTimeout(resolve,active||quiet<3?3000:9000));
   if(closed)return;
   if(request.signal.aborted||checks>18){controller.close();return}
   const row=await remote.prepare(eventSQL).bind(key,Date.now()).first();
   if(closed)return;
   if(!row){controller.close();return}
   const updates=changes(previous,row);
   quiet=updates.length?0:quiet+1;
   previous=row;
   controller.enqueue(encoder.encode(updates.map(name=>'data: '+name+'\n\n').join('')||': connected\n\n'));
  },
  cancel(){closed=true}
 }),{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store'}});
}
