import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  $transaction: vi.fn(),
  calendarPreference: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    updateMany: vi.fn(),
  },
  calendarSource: {
    findFirst: vi.fn(),
    upsert: vi.fn(),
  },
  calendarConnection: {
    findFirst: vi.fn(),
    updateManyAndReturn: vi.fn(),
    deleteMany: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/google-calendar", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/google-calendar")>(),
  revokeGoogleToken: vi.fn(),
}));

import { revokeGoogleToken } from "@/lib/google-calendar";
import { disconnectGoogleCalendar } from "@/lib/services/account-settings-service";
import {
  updateGoogleCalendarCredentialCalendarId,
  upsertGoogleCalendarCredentialTokens,
} from "@/lib/services/google-calendar-credential-service";
import { encryptGoogleToken } from "@/lib/services/google-token-crypto";

describe("singular Google Calendar settings compatibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.calendarPreference.findUnique.mockResolvedValue({
      defaultConnectionId: "default-connection",
    });
    prismaMock.calendarPreference.upsert.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("resolves duplicate provider calendar IDs only within the default connection", async () => {
    prismaMock.calendarSource.findFirst.mockResolvedValue({
      id: "default-source",
      connectionId: "default-connection",
    });

    await expect(
      updateGoogleCalendarCredentialCalendarId({
        userId: "user-1",
        calendarId: "shared@example.com",
      })
    ).resolves.toBe(true);
    expect(prismaMock.calendarSource.findFirst).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        connectionId: "default-connection",
        providerCalendarId: "shared@example.com",
        isAvailable: true,
        accessRole: { in: ["owner", "writer"] },
        connection: { provider: "google", revokedAt: null },
      },
    });
  });

  test("refuses an undiscovered or read-only compatibility target", async () => {
    prismaMock.calendarSource.findFirst.mockResolvedValue(null);
    await expect(
      updateGoogleCalendarCredentialCalendarId({
        userId: "user-1",
        calendarId: "reader@example.com",
      })
    ).resolves.toBe(false);
    expect(prismaMock.calendarPreference.upsert).not.toHaveBeenCalled();
  });

  test("upgrades a reused plaintext refresh token when encryption becomes configured", async () => {
    vi.stubEnv("GOOGLE_TOKEN_ENCRYPTION_KEY", "task-327-test-encryption-key");
    prismaMock.calendarConnection.findFirst.mockResolvedValue({
      id: "legacy-connection",
      refreshToken: "legacy-plaintext-refresh",
    });
    prismaMock.calendarConnection.update.mockResolvedValue({
      id: "legacy-connection",
    });
    prismaMock.calendarSource.upsert.mockResolvedValue({
      id: "primary-source",
    });

    await upsertGoogleCalendarCredentialTokens({
      userId: "user-1",
      accessToken: "fresh-access",
      expiresIn: 3600,
    });

    expect(prismaMock.calendarConnection.update).toHaveBeenCalledWith({
      where: { id: "legacy-connection" },
      data: expect.objectContaining({
        refreshToken: expect.stringMatching(/^enc:v1:/),
      }),
    });
    expect(
      prismaMock.calendarConnection.update.mock.calls[0]?.[0]?.data.refreshToken
    ).not.toBe("legacy-plaintext-refresh");
  });

  describe("disconnecting the default Google connection", () => {
    const userId = "user-1";
    const id = "default-connection";
    const disconnect = () => disconnectGoogleCalendar({ actorUserId: userId });

    beforeEach(() => {
      vi.stubEnv("GOOGLE_TOKEN_ENCRYPTION_KEY", "calendar-test-key");
      prismaMock.$transaction.mockImplementation((operation) => operation(prismaMock));
      prismaMock.$queryRaw.mockResolvedValue([{ id }]);
      prismaMock.calendarConnection.updateManyAndReturn.mockResolvedValue([
        { id, refreshToken: encryptGoogleToken("refresh-a") },
      ]);
      vi.mocked(revokeGoogleToken).mockResolvedValue(true);
    });

    test("keeps a different default and write source selected during provider revocation", async () => {
      vi.mocked(revokeGoogleToken).mockImplementationOnce(async () => {
        prismaMock.calendarPreference.findUnique.mockResolvedValue({
          defaultConnectionId: "connection-b",
          writeSourceId: "source-b",
        });
        return true;
      });

      await expect(disconnect()).resolves.toMatchObject({
        data: { revocationStatus: "revoked" },
      });
      expect(revokeGoogleToken).toHaveBeenCalledWith("refresh-a");
      expect(prismaMock.calendarConnection.updateManyAndReturn).toHaveBeenCalledWith({
        where: {
          userId,
          provider: "google",
          revokedAt: null,
          defaultPreferences: { some: { userId } },
        },
        data: { revokedAt: expect.any(Date) },
        select: { id: true, refreshToken: true },
      });
      const { revokedAt } =
        prismaMock.calendarConnection.updateManyAndReturn.mock.calls[0][0].data;
      expect(prismaMock.calendarPreference.findUnique).not.toHaveBeenCalled();
      expect(prismaMock.calendarPreference.updateMany).toHaveBeenCalledTimes(2);
      expect(prismaMock.calendarPreference.updateMany).toHaveBeenCalledWith({
        where: { userId, defaultConnectionId: id },
        data: { defaultConnectionId: null },
      });
      expect(prismaMock.calendarPreference.updateMany).toHaveBeenCalledWith({
        where: { userId, writeSource: { connectionId: id } },
        data: { writeSourceId: null },
      });
      expect(prismaMock.calendarConnection.deleteMany).toHaveBeenCalledWith({
        where: { id, userId, revokedAt },
      });
    });

    test("leaves a reconnected row and its preferences intact", async () => {
      vi.mocked(revokeGoogleToken).mockImplementationOnce(async () => {
        prismaMock.$queryRaw.mockResolvedValueOnce([]);
        return true;
      });
      await disconnect();
      const { revokedAt } =
        prismaMock.calendarConnection.updateManyAndReturn.mock.calls[0][0].data;
      expect(prismaMock.$transaction).toHaveBeenCalled();
      expect(prismaMock.$queryRaw).toHaveBeenCalledWith(
        expect.anything(), id, userId, revokedAt
      );
      expect(prismaMock.calendarPreference.updateMany).not.toHaveBeenCalled();
      expect(prismaMock.calendarConnection.deleteMany).not.toHaveBeenCalled();
    });

    test("does not fall back to another active account without an active default", async () => {
      prismaMock.calendarConnection.updateManyAndReturn.mockResolvedValueOnce([]);
      await expect(disconnect()).resolves.toMatchObject({
        data: { revocationStatus: "not-connected" },
      });
      expect(revokeGoogleToken).not.toHaveBeenCalled();
      expect(prismaMock.calendarPreference.updateMany).not.toHaveBeenCalled();
      expect(prismaMock.calendarConnection.deleteMany).not.toHaveBeenCalled();
    });

    test("propagates transient database failures without revoking or deleting anything", async () => {
      const failure = new Error("database temporarily unavailable");
      prismaMock.calendarConnection.updateManyAndReturn.mockRejectedValueOnce(failure);
      await expect(disconnect()).rejects.toBe(failure);
      expect(revokeGoogleToken).not.toHaveBeenCalled();
      expect(prismaMock.calendarPreference.updateMany).not.toHaveBeenCalled();
      expect(prismaMock.calendarConnection.deleteMany).not.toHaveBeenCalled();
    });

    test("cleans up only the claimed credential if the refresh token is corrupt", async () => {
      prismaMock.calendarConnection.updateManyAndReturn.mockResolvedValueOnce([
        { id, refreshToken: "enc:v1:bad" },
      ]);
      await expect(disconnect()).resolves.toMatchObject({
        data: { revocationStatus: "unconfirmed" },
      });
      expect(revokeGoogleToken).not.toHaveBeenCalled();
      expect(prismaMock.calendarConnection.deleteMany).toHaveBeenCalledWith({
        where: { id, userId, revokedAt: expect.any(Date) },
      });
    });
  });
});
