import { test } from "node:test";
import assert from "node:assert/strict";
import { checkChat } from "./guardian-chat.mjs";

test("Guardian adapter validates response, retry, mode and minimal payload", async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const env = {
    GUARDIAN_URL: "https://guardian-lms-api.mkhoi3241.workers.dev",
    LMS_KEY: crypto.randomUUID().replaceAll("-","").repeat(2),
    GUARDIAN_MODE: "enforce",
  };
  const input = {
    me: 77,
    room: "fixture",
    content: "Xin chào",
    sender: 0,
    turns: [],
  };
  const fail = (status, msg) => {
    throw Object.assign(new Error(msg), { status });
  };
  let calls = 0,
    decision = {};
  globalThis.fetch = async (url, init) => {
    calls++;
    const data = JSON.parse(init.body);
    assert.deepEqual(Object.keys(data).sort(), [
      "content",
      "message_id",
      "sender",
      "turns",
    ]);
    assert.equal(init.redirect, "manual");
    return Response.json({
      message_id: data.message_id,
      allowed: true,
      action: "ALLOW",
      shadow: false,
      ...decision,
    });
  };
  const req = {};
  const check = (request = {}) => checkChat(request, env, input, fail);
  assert.equal((await check(req)).hold, false);
  assert.equal((await check(req)).hold, false);
  assert.equal(calls, 1);
  for (const invalid of [
    { message_id: "bad" },
    { action: "BLOCK" },
    { shadow: true },
    { allowed: "true" },
    { action: "invalid" },
  ]) {
    decision = invalid;
    await assert.rejects(check(), { status: 503 });
  }
  decision = { action: "WARN", allowed: false };
  await assert.rejects(check(), { status: 422 });
  decision = { action: "REVIEW", allowed: false };
  assert.equal((await check()).hold, true);
  decision = { action: "SUPPORT" };
  assert.equal((await check()).hold, false);
  globalThis.fetch = async () => {
    throw Error("offline");
  };
  await assert.rejects(check(), { status: 503 });
  env.GUARDIAN_MODE = "shadow";
  assert.equal((await check()).hold, undefined);
});

test('Reject mismatched recalls, protect support and never enforce preview',async t=>{
 const orig=globalThis.fetch;t.after(()=>globalThis.fetch=orig);
 const env={GUARDIAN_MODE:'enforce',GUARDIAN_URL:'https://guardian-lms-api.mkhoi3241.workers.dev',LMS_KEY:crypto.randomUUID().replaceAll("-","").repeat(2)};
 const input={content:'Test',sender:0,turns:[{id:1,sender:0,text:'Test',at:Date.now()}],refs:['private-ID']};
 let item={id:1,sender:0,reason:'test'},preview=false;
 globalThis.fetch=async(_,opt)=>{
   assert(!opt.body.includes('private-ID'));
   return Response.json({message_id:JSON.parse(opt.body).message_id,allowed:true,action:'ALLOW',shadow:false,reassessment:{preview,items:[item]}});
 };
 const call=()=>checkChat({},env,input,()=>{throw Error('invalid')});
 item.id=2;await assert.rejects(call(),/invalid/);
 item.id=1;item.sender=1;await assert.rejects(call(),/invalid/);
 item.sender=0;input.turns[0].support=true;await assert.rejects(call(),/invalid/);
 preview=true;assert.deepEqual((await call()).recalls,[]);
});
