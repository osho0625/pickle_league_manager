import { MemberId } from '@/domain/practice/member-id';
import { PAIR_KINDS } from '@/domain/practice/pair-kind';
import type { PairKind } from '@/domain/practice/pair-kind';
import type { PracticeResult } from '@/domain/practice/practice-error';

/** 人ごとの設定。既定は3種類のペアすべて許可・相手の指定なし（AC-083）。 */
export interface MemberSetting {
  /** 入ってよいペアの種類（`PAIR_KINDS` の順）。 */
  readonly allowedPairKinds: readonly PairKind[];
  /** 「ペアにしない」相手（ID の昇順）。 */
  readonly avoidPair: readonly MemberId[];
  /** 「対戦させない」相手（ID の昇順）。 */
  readonly avoidOpponent: readonly MemberId[];
  /** 必ずペアにする相手。1人まで。 */
  readonly fixedPartner: MemberId | null;
}

/** 設定の一覧の1件（JSON 用）。 */
export interface MemberSettingEntry {
  readonly id: MemberId;
  readonly setting: MemberSetting;
}

const DEFAULT_SETTING: MemberSetting = {
  allowedPairKinds: PAIR_KINDS,
  avoidPair: [],
  avoidOpponent: [],
  fixedPartner: null,
};

/** 設定が既定値と同じか。 */
function isDefault(setting: MemberSetting): boolean {
  return (
    setting.allowedPairKinds.length === PAIR_KINDS.length &&
    setting.avoidPair.length === 0 &&
    setting.avoidOpponent.length === 0 &&
    setting.fixedPartner === null
  );
}

/** ID の集合に1件足す・外す（昇順・重複なし）。 */
function toggled(ids: readonly MemberId[], id: MemberId, on: boolean): readonly MemberId[] {
  const rest = ids.filter((existing) => !existing.equals(id));
  return on ? [...rest, id].sort(MemberId.compare) : rest;
}

/**
 * 人ごとの設定の集まり（値オブジェクト）。矛盾する設定を保存させない（AC-086）。
 * 「ペアにしない」「対戦させない」「固定ペア」はお互いに効く（AC-084）。更新は新しいインスタンスを返す。
 */
export class MemberSettingsBook {
  private constructor(private readonly settings: ReadonlyMap<string, MemberSetting>) {}

  /** 設定のない集まり（全員が既定値）。 */
  static empty(): MemberSettingsBook {
    return new MemberSettingsBook(new Map());
  }

  /**
   * 保存された設定から復元する。整合の検証は呼び出し側が済ませている前提。既定値と同じ設定は持たない。
   * @param entries 人ごとの設定
   */
  static restore(entries: readonly MemberSettingEntry[]): MemberSettingsBook {
    const map = new Map<string, MemberSetting>();
    for (const entry of entries) {
      if (!isDefault(entry.setting)) {
        map.set(entry.id.value, entry.setting);
      }
    }
    return new MemberSettingsBook(map);
  }

  /** その人の設定。登録がなければ既定値。 */
  get(id: MemberId): MemberSetting {
    return this.settings.get(id.value) ?? DEFAULT_SETTING;
  }

  /**
   * 参加者だけを相手にした設定（不参加の人への参照を外した見かけの設定。AC-122・137）。
   * 保存されている設定は変えない。固定ペアの相手が不参加なら `fixedPartner` は null になる。
   * @param id 人
   * @param participants 参加者の ID（`MemberId.value`）の集合
   */
  effective(id: MemberId, participants: ReadonlySet<string>): MemberSetting {
    const setting = this.get(id);
    return {
      allowedPairKinds: setting.allowedPairKinds,
      avoidPair: setting.avoidPair.filter((other) => participants.has(other.value)),
      avoidOpponent: setting.avoidOpponent.filter((other) => participants.has(other.value)),
      fixedPartner: setting.fixedPartner !== null && participants.has(setting.fixedPartner.value) ? setting.fixedPartner : null,
    };
  }

  /**
   * 1人の設定を、種類・相手の指定・固定ペアごとに既存の検査（相互・自己指定・矛盾）を通して差し替える。
   * 不参加の人の設定も受け付ける（AC-122）。
   * @returns 新しい集まり。失敗は `SELF_REFERENCE`・`FIXED_AND_AVOID_PAIR`・`FIXED_PARTNER_TAKEN`
   */
  withSetting(id: MemberId, setting: MemberSetting): PracticeResult<MemberSettingsBook> {
    let next = this.update(id, this.get(id));
    for (const kind of PAIR_KINDS) {
      next = next.withPairKindAllowed(id, kind, setting.allowedPairKinds.includes(kind));
    }
    const current = next.get(id);
    if (setting.fixedPartner === null || current.fixedPartner?.equals(setting.fixedPartner) !== true) {
      next = next.releaseFixed(id);
    }
    for (const [pick, apply] of [
      [(s: MemberSetting) => s.avoidPair, (a: MemberSettingsBook, other: MemberId, on: boolean) => a.withAvoidPair(id, other, on)],
      [(s: MemberSetting) => s.avoidOpponent, (a: MemberSettingsBook, other: MemberId, on: boolean) => a.withAvoidOpponent(id, other, on)],
    ] as const) {
      const wanted = pick(setting);
      const existing = pick(next.get(id));
      const changes = [
        ...wanted.filter((w) => !existing.some((e) => e.equals(w))).map((other) => [other, true] as const),
        ...existing.filter((e) => !wanted.some((w) => w.equals(e))).map((other) => [other, false] as const),
      ];
      for (const [other, on] of changes) {
        const applied = apply(next, other, on);
        if (!applied.ok) {
          return applied;
        }
        next = applied.value;
      }
    }
    return setting.fixedPartner === null ? { ok: true, value: next } : next.withFixedPartner(id, setting.fixedPartner);
  }

  /** 既定値と異なる人だけの設定（ID の昇順。JSON 用）。 */
  entries(): readonly MemberSettingEntry[] {
    return [...this.settings.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([value, setting]) => ({ id: MemberId.of(value), setting }));
  }

  /**
   * その人が入ってよいペアの種類を変える（AC-028）。
   * @returns 新しい集まり
   */
  withPairKindAllowed(id: MemberId, kind: PairKind, allowed: boolean): MemberSettingsBook {
    const current = this.get(id);
    const allowedKinds = PAIR_KINDS.filter((k) => (k === kind ? allowed : current.allowedPairKinds.includes(k)));
    return this.update(id, { ...current, allowedPairKinds: allowedKinds });
  }

  /**
   * 「ペアにしない」をお互いに設定・解除する（AC-030・AC-084）。
   * @returns 新しい集まり。失敗は `SELF_REFERENCE`、固定ペアの2人を設定するときの `FIXED_AND_AVOID_PAIR`（AC-086）
   */
  withAvoidPair(a: MemberId, b: MemberId, on: boolean): PracticeResult<MemberSettingsBook> {
    if (a.equals(b)) {
      return { ok: false, error: { code: 'SELF_REFERENCE' } };
    }
    if (on && this.get(a).fixedPartner?.equals(b) === true) {
      return { ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } };
    }
    const next = this.update(a, { ...this.get(a), avoidPair: toggled(this.get(a).avoidPair, b, on) }).update(b, {
      ...this.get(b),
      avoidPair: toggled(this.get(b).avoidPair, a, on),
    });
    return { ok: true, value: next };
  }

  /**
   * 「対戦させない」をお互いに設定・解除する（AC-031・AC-084）。
   * @returns 新しい集まり。失敗は `SELF_REFERENCE`
   */
  withAvoidOpponent(a: MemberId, b: MemberId, on: boolean): PracticeResult<MemberSettingsBook> {
    if (a.equals(b)) {
      return { ok: false, error: { code: 'SELF_REFERENCE' } };
    }
    const next = this.update(a, { ...this.get(a), avoidOpponent: toggled(this.get(a).avoidOpponent, b, on) }).update(b, {
      ...this.get(b),
      avoidOpponent: toggled(this.get(b).avoidOpponent, a, on),
    });
    return { ok: true, value: next };
  }

  /**
   * 固定ペアをお互いに設定する。`b` が null なら `a` の固定ペアを解除し、相手側も解除する（AC-032）。
   * 同じ相手への再指定は変更なしで成功する。
   * @returns 新しい集まり。失敗は `SELF_REFERENCE`・`FIXED_AND_AVOID_PAIR`（AC-086）・`FIXED_PARTNER_TAKEN`（1人1人まで）
   */
  withFixedPartner(a: MemberId, b: MemberId | null): PracticeResult<MemberSettingsBook> {
    if (b === null) {
      return { ok: true, value: this.releaseFixed(a) };
    }
    if (a.equals(b)) {
      return { ok: false, error: { code: 'SELF_REFERENCE' } };
    }
    if (this.get(a).avoidPair.some((id) => id.equals(b))) {
      return { ok: false, error: { code: 'FIXED_AND_AVOID_PAIR' } };
    }
    const partnerOfA = this.get(a).fixedPartner;
    const partnerOfB = this.get(b).fixedPartner;
    if ((partnerOfA !== null && !partnerOfA.equals(b)) || (partnerOfB !== null && !partnerOfB.equals(a))) {
      return { ok: false, error: { code: 'FIXED_PARTNER_TAKEN' } };
    }
    return {
      ok: true,
      value: this.update(a, { ...this.get(a), fixedPartner: b }).update(b, { ...this.get(b), fixedPartner: a }),
    };
  }

  /**
   * 名簿から外れた人の設定と、他の人の設定にある参照（相手の指定・固定ペア）を消す（AC-076）。
   * @returns 新しい集まり
   */
  dropMember(id: MemberId): MemberSettingsBook {
    const map = new Map<string, MemberSetting>();
    for (const [value, setting] of this.settings) {
      if (value === id.value) {
        continue;
      }
      const cleaned: MemberSetting = {
        allowedPairKinds: setting.allowedPairKinds,
        avoidPair: setting.avoidPair.filter((other) => !other.equals(id)),
        avoidOpponent: setting.avoidOpponent.filter((other) => !other.equals(id)),
        fixedPartner: setting.fixedPartner?.equals(id) === true ? null : setting.fixedPartner,
      };
      if (!isDefault(cleaned)) {
        map.set(value, cleaned);
      }
    }
    return new MemberSettingsBook(map);
  }

  /** 固定ペアを解除する（相手側も）。 */
  private releaseFixed(a: MemberId): MemberSettingsBook {
    const partner = this.get(a).fixedPartner;
    let next = this.update(a, { ...this.get(a), fixedPartner: null });
    if (partner !== null) {
      next = next.update(partner, { ...next.get(partner), fixedPartner: null });
    }
    return next;
  }

  /** 1人の設定を差し替えた新しい集まり（既定値と同じなら持たない）。 */
  private update(id: MemberId, setting: MemberSetting): MemberSettingsBook {
    const map = new Map(this.settings);
    if (isDefault(setting)) {
      map.delete(id.value);
    } else {
      map.set(id.value, setting);
    }
    return new MemberSettingsBook(map);
  }
}