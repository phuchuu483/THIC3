import { randomUUID } from "node:crypto";

// Only memoize retries within one Pages request, never across users.
const requests = new WeakMap();
export async function checkChat(req, env, input, fail) {
  const mode = env.GUARDIAN_MODE;
  if (!["shadow", "enforce"].includes(mode))
    fail(503, "Cấu hình kiểm duyệt chưa hợp lệ.");
  const signature = JSON.stringify(input);
  let state = requests.get(req);
  if (!state || state.signature !== signature) {
    const id = randomUUID();
    state = { id, signature, result: call(env, id, input) };
    requests.set(req, state);
  }
  const d = await state.result;
  if (mode === "shadow") return { id: state.id };
  if (!d || d.shadow)
    fail(
      503,
      "Chưa thể kiểm duyệt tin nhắn. Hãy thử lại sau. Nếu cần hỗ trợ, hãy liên hệ giáo viên.",
    );
  const recalls = [];
  if (d.reassessment?.preview === false) {
    const seen = new Set();
    for (const item of d.reassessment.items) {
      const turn = input.turns[item.id - 1];
      if (!Number.isSafeInteger(item.id) || !turn || turn.id !== item.id ||
          turn.sender !== item.sender || turn.support || turn.recalled ||
          seen.has(item.id) || !input.refs?.[item.id-1] || typeof item.reason !== "string")
        fail(503, "Không xác minh được tin cần thu hồi.");
      seen.add(item.id);
      recalls.push({post:input.refs[item.id-1],sender:item.sender,reason:item.reason});
    }
  }
  if (!d.allowed && d.action === "WARN" && !recalls.length)
    fail(422, "Guardian đề nghị bạn sửa lời nhắn trước khi gửi.");
  return { id: state.id, hold: !d.allowed, action: d.action, recalls };
}
async function call(env, id, { content, sender, turns }) {
  try {
    const url = env.GUARDIAN_URL;
    if (
      url !== "https://guardian-lms-api.mkhoi3241.workers.dev" ||
      !/^[a-f0-9]{64}$/.test(env.LMS_KEY || "")
    )
      return null;
    const options = {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + env.LMS_KEY,
      },
      body: JSON.stringify({ message_id: id, content, sender, turns, window: turns.length ? "extended" : undefined }),
    };
    const send = () => fetch(url + "/api/v1/moderate/text", options);
    let response = await send();
    // A just-saved context turn can be rejected as too recent. Retry once
    // within the original deadline, keeping the same message ID and context.
    const latest = turns.at(-1)?.at;
    if (response.status === 400 && Number.isFinite(latest) &&
        Math.abs(Date.now() - latest) < 2000) {
      await response.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 1200));
      if (options.signal.aborted) return null;
      response = await send();
    }
    if (response.status !== 200) return null;
    const d = await response.json();
    if (
      d.message_id !== id ||
      typeof d.allowed !== "boolean" ||
      typeof d.shadow !== "boolean" ||
      !["ALLOW", "WARN", "BLOCK", "REVIEW", "SUPPORT"].includes(d.action)
    )
      return null;
    if (d.reassessment && (!Array.isArray(d.reassessment.items) || d.reassessment.items.some(x=>!x || typeof x!=="object"))) return null;
    if (!d.shadow && d.allowed !== ["ALLOW","SUPPORT"].includes(d.action))
      return null;
    return d;
  } catch {
    return null;
  }
}
