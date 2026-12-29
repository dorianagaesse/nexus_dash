// Shared by the portable CLI and the server. No I/O or credential dependencies.
/** @param {string} value */
export function taskReference(value) {
  return /^ND-\d+$/i.test(value) ? value.toUpperCase() : null;
}

/** @param {{reference?:string|null,id:string,title:string,status:string}} task */
export function taskSummary(task) {
  return { reference: task.reference ?? task.id, status: task.status, title: task.title };
}
