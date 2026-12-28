import type { UserStats } from '../engine';
import { fromFirestoreUserStats, toFirestoreUserStats } from './converters';
import {
  ALL_LOCAL_STORAGE_KEYS,
  defaultKeyValueStorage,
  STORAGE_KEYS,
  type KeyValueStorage,
} from './storage';

export type AuthProvider = 'google' | 'apple';

export type ConflictResolution = 'keep_local' | 'use_remote';

export interface ProfileSummary {
  readonly uid: string | null;
  readonly powerLevel: number;
  readonly lifetimeXP: number;
}

export interface AuthConflictContext {
  readonly localSummary: ProfileSummary;
  readonly remoteSummary: ProfileSummary;
}

export type ConflictResolver = (
  context: AuthConflictContext
) => Promise<ConflictResolution>;

export interface LinkProviderResult {
  readonly uid: string;
  readonly existingRemoteUid: string | null;
}

export interface AuthProviderAdapter {
  getCurrentUid(): Promise<string | null>;
  signInAnonymously(): Promise<{ readonly uid: string }>;
  linkWithProvider(provider: AuthProvider): Promise<LinkProviderResult>;
  fetchRemoteProfile(uid: string): Promise<UserStats | null>;
  writeRemoteProfile(uid: string, stats: UserStats): Promise<void>;
  deleteRemoteUserData(uid: string): Promise<void>;
  deleteAuthAccount(uid: string): Promise<void>;
}

export interface LocalProfileEnvelope {
  readonly stats: UserStats;
  readonly localOnly: boolean;
  readonly attachedUid: string | null;
}

export interface BootstrapResult {
  readonly uid: string | null;
  readonly localOnly: boolean;
  readonly stats: UserStats;
}

export interface LinkAccountResult {
  readonly uid: string;
  readonly stats: UserStats;
  readonly resolution: 'no_conflict' | ConflictResolution;
}

export interface DeleteAccountResult {
  readonly deleted: true;
  readonly resetToFirstRun: true;
}

function parseEnvelope(raw: string): LocalProfileEnvelope {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const stats = fromFirestoreUserStats(parsed.stats);
  return {
    stats,
    localOnly: Boolean(parsed.localOnly),
    attachedUid: typeof parsed.attachedUid === 'string' ? parsed.attachedUid : null,
  };
}

export class AuthService {
  private readonly adapter: AuthProviderAdapter;
  private readonly storage: KeyValueStorage;

  constructor(
    adapter: AuthProviderAdapter,
    storage: KeyValueStorage = defaultKeyValueStorage
  ) {
    this.adapter = adapter;
    this.storage = storage;
  }

  async loadLocalEnvelope(): Promise<LocalProfileEnvelope | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.localProfile);
    if (!raw) {
      return null;
    }
    return parseEnvelope(raw);
  }

  private async saveLocalEnvelope(envelope: LocalProfileEnvelope): Promise<void> {
    const payload = {
      stats: toFirestoreUserStats(envelope.stats),
      localOnly: envelope.localOnly,
      attachedUid: envelope.attachedUid,
    };
    await this.storage.setItem(STORAGE_KEYS.localProfile, JSON.stringify(payload));
  }

  /**
   * R20: Creates or loads a local-first profile immediately (works offline),
   * then attaches a Firebase anonymous UID when a connection is available.
   */
  async bootstrapProfile(
    nowMs: number,
    createInitialStats?: (nowIso: string) => UserStats
  ): Promise<BootstrapResult> {
    const nowIso = new Date(nowMs).toISOString();
    let envelope = await this.loadLocalEnvelope();

    if (!envelope) {
      if (!createInitialStats) {
        throw new Error('No local profile exists and no createInitialStats factory provided.');
      }
      envelope = {
        stats: createInitialStats(nowIso),
        localOnly: true,
        attachedUid: null,
      };
      await this.saveLocalEnvelope(envelope);
    }

    try {
      const existingUid = await this.adapter.getCurrentUid();
      const uid = existingUid ?? (await this.adapter.signInAnonymously()).uid;

      if (envelope.attachedUid !== uid || envelope.localOnly) {
        await this.adapter.writeRemoteProfile(uid, envelope.stats);
        const attached: LocalProfileEnvelope = {
          stats: envelope.stats,
          localOnly: false,
          attachedUid: uid,
        };
        await this.saveLocalEnvelope(attached);
        return {
          uid,
          localOnly: false,
          stats: attached.stats,
        };
      }

      return {
        uid,
        localOnly: false,
        stats: envelope.stats,
      };
    } catch {
      // Offline or auth temporarily unavailable: local profile remains active without error.
      return {
        uid: envelope.attachedUid,
        localOnly: envelope.attachedUid === null ? true : envelope.localOnly,
        stats: envelope.stats,
      };
    }
  }

  /**
   * R19: Links an anonymous profile to Google or Apple. If the remote account already
   * owns a profile, never auto-merges: prompts the user via resolveConflict with
   * both profiles' powerLevel and lifetimeXP.
   */
  async linkAccount(
    provider: AuthProvider,
    resolveConflict: ConflictResolver
  ): Promise<LinkAccountResult> {
    const envelope = await this.loadLocalEnvelope();
    if (!envelope) {
      throw new Error('Cannot link account before a local profile exists.');
    }

    const linkResult = await this.adapter.linkWithProvider(provider);
    const targetUid = linkResult.existingRemoteUid ?? linkResult.uid;

    if (
      linkResult.existingRemoteUid !== null &&
      linkResult.existingRemoteUid !== envelope.attachedUid
    ) {
      const remoteStats = await this.adapter.fetchRemoteProfile(
        linkResult.existingRemoteUid
      );
      if (remoteStats !== null) {
        const choice = await resolveConflict({
          localSummary: {
            uid: envelope.attachedUid,
            powerLevel: envelope.stats.powerLevel,
            lifetimeXP: envelope.stats.lifetimeXP,
          },
          remoteSummary: {
            uid: linkResult.existingRemoteUid,
            powerLevel: remoteStats.powerLevel,
            lifetimeXP: remoteStats.lifetimeXP,
          },
        });

        if (choice === 'use_remote') {
          const nextEnvelope: LocalProfileEnvelope = {
            stats: remoteStats,
            localOnly: false,
            attachedUid: linkResult.existingRemoteUid,
          };
          await this.saveLocalEnvelope(nextEnvelope);
          await this.storage.removeItem(STORAGE_KEYS.pendingLocalSets);
          await this.storage.removeItem(STORAGE_KEYS.pendingWriteIds);
          return {
            uid: linkResult.existingRemoteUid,
            stats: remoteStats,
            resolution: 'use_remote',
          };
        }

        await this.adapter.writeRemoteProfile(linkResult.existingRemoteUid, envelope.stats);
        const keptEnvelope: LocalProfileEnvelope = {
          stats: envelope.stats,
          localOnly: false,
          attachedUid: linkResult.existingRemoteUid,
        };
        await this.saveLocalEnvelope(keptEnvelope);
        return {
          uid: linkResult.existingRemoteUid,
          stats: envelope.stats,
          resolution: 'keep_local',
        };
      }
    }

    await this.adapter.writeRemoteProfile(targetUid, envelope.stats);
    const linkedEnvelope: LocalProfileEnvelope = {
      stats: envelope.stats,
      localOnly: false,
      attachedUid: targetUid,
    };
    await this.saveLocalEnvelope(linkedEnvelope);
    return {
      uid: targetUid,
      stats: envelope.stats,
      resolution: 'no_conflict',
    };
  }

  /**
   * R19: Deletes remote documents, deletes the auth account, and clears all
   * local storage keys so the app returns to the Consent first-run stack.
   */
  async deleteAccount(): Promise<DeleteAccountResult> {
    const envelope = await this.loadLocalEnvelope();
    const uid = envelope?.attachedUid ?? (await this.adapter.getCurrentUid());

    if (uid) {
      await this.adapter.deleteRemoteUserData(uid);
      await this.adapter.deleteAuthAccount(uid);
    }

    for (const key of ALL_LOCAL_STORAGE_KEYS) {
      await this.storage.removeItem(key);
    }

    return {
      deleted: true,
      resetToFirstRun: true,
    };
  }
}
