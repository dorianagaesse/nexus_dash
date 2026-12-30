// The lean arm replaces execution guidance and uses the basic tool contracts.
export const stages = {
  baseline: { local: false, tools: false, prompts: [] },
  prompt: { local: false, tools: false, prompts: ["guidance"] },
  workflow: { local: true, tools: false, prompts: ["guidance"] },
  tools: { local: true, tools: true, prompts: ["guidance"] },
  concise: { local: true, tools: true, prompts: ["guidance", "output"] },
  lean: { local: true, tools: false, prompts: ["lean"] },
};

export function selectStages(value = "lean") {
  const names = value.split(",");
  if (new Set(names).size !== names.length || names.some(name => !Object.hasOwn(stages, name)))
    throw Error("Select distinct stages from " + Object.keys(stages).join(", "));
  return names;
}
