import { describe, expect, test } from "vitest";

import {
  buildMentionAutocompleteDisplayValue,
  buildMentionAutocompleteValue,
  type MentionAutocompleteMember,
} from "@/components/ui/mention-autocomplete";

describe("buildMentionAutocompleteValue", () => {
  test.each(["alice", "alice.example"])("preserves the full token for %s but hides the discriminator on display", (username) => {
    const member: MentionAutocompleteMember = {
      kind: "human",
      id: "user-1",
      displayName: "Alice Example",
      usernameTag: `${username}#1234`,
      avatarSeed: "user-1",
      projectRole: "editor",
      isOwner: false,
    };

    expect(buildMentionAutocompleteValue(member)).toBe(`@${username}#1234`);
    expect(buildMentionAutocompleteDisplayValue(member)).toBe(`@${username}`);
  });

  test("returns an empty value when no resolvable username tag exists", () => {
    const member: MentionAutocompleteMember = {
      kind: "human",
      id: "user-2",
      displayName: "No Username",
      usernameTag: null,
      avatarSeed: "user-2",
      projectRole: "viewer",
      isOwner: false,
    };

    expect(buildMentionAutocompleteValue(member)).toBe("");
    expect(buildMentionAutocompleteDisplayValue(member)).toBe("");
  });

  test("serializes discovered agents as braced agent tokens", () => {
    const agent: MentionAutocompleteMember = {
      kind: "agent",
      id: "credential-1",
      displayName: "Release bot",
      usernameTag: null,
      avatarSeed: null,
      projectRole: null,
      isOwner: false,
    };

    expect(buildMentionAutocompleteValue(agent)).toBe("@{Release bot}");
    expect(buildMentionAutocompleteDisplayValue(agent)).toBe("@{Release bot}");
  });

  test("returns an empty value for agents with unusable labels", () => {
    const agent: MentionAutocompleteMember = {
      kind: "agent",
      id: "credential-2",
      displayName: "",
      usernameTag: null,
      avatarSeed: null,
      projectRole: null,
      isOwner: false,
    };

    expect(buildMentionAutocompleteValue(agent)).toBe("");
    expect(buildMentionAutocompleteDisplayValue(agent)).toBe("");
  });
});
