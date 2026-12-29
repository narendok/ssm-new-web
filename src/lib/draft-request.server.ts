import {setTimeout as delay} from "node:timers/promises";

/** Retry only a rejected generation. Never wrap a Vault save or reset its deadline. */
export async function requestDraft(init:RequestInit & {signal:AbortSignal}, send=fetch){
  const endpoint="https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent";
  const response=await send(endpoint,init);
  if(response.status!==503)return response;
  const after=response.headers.get("retry-after");
  const seconds=after===null?1:Number(after);
  if(!Number.isInteger(seconds)||seconds<0||seconds>5)return response;
  await response.body?.cancel();
  await delay(seconds*1000,undefined,{signal:init.signal});
  return send(endpoint,init);
}
