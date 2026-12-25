const MISSING_STAGE_RPC =
  /PGRST202|schema cache|could not find the function|function .* does not exist/i;

const STAGE_ACTIONS = new Set(["request_stage_completion", "advance_stage"]);

export function sharedStageSaveError(action: string, message: string): string {
  if (action === "update_task" && /\bSTALE_WRITE\b/.test(message)) {
    return "This task changed since you opened it. Refresh and compare the latest values before saving again.";
  }
  if (STAGE_ACTIONS.has(action)) {
    const missing = message.match(/\bREQUIRED_STAGE_EXIT_EVIDENCE_MISSING\b(?:\s*:\s*([^\r\n]+))?/);
    if (missing) {
      const kind = missing[1]?.trim() || "Stage evidence";
      return kind + " needs an approved or released record linked to this project and stage. Check Stage Work for an existing record before adding evidence. Include the original file where required.";
    }
    if (/\bSTAGE_WORK_INCOMPLETE\b/.test(message)) {
      return "Open Stage Work and finish the remaining tasks. Cancelled tasks also block review.";
    }
  }
  if (STAGE_ACTIONS.has(action) && MISSING_STAGE_RPC.test(message)) {
    return "Stage review is not available in this shared TEST database yet. Ask the database owner to deploy and verify the lifecycle review migration, then refresh. No stage change was saved.";
  }
  return message;
}
