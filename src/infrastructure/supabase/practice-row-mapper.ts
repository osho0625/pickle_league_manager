import type { Gender } from '@/domain/practice/gender';
import { MatchResult } from '@/domain/practice/match-result';
import type { PlayerStanding } from '@/domain/practice/practice-standings';
import { asInteger, asString, FormatError, type JsonRecord } from './json-reader';

/** 4名の並び（1組の1人目・2人目、2組の1人目・2人目）。 */
export type MatchNames = readonly [string, string, string, string];

/** サーバーの性別コード（M/F/U）を Gender にする。不明な値は UNSET。 */
export function genderOfCode(raw: unknown): Gender {
  return raw === 'M' ? 'MALE' : raw === 'F' ? 'FEMALE' : 'UNSET';
}

/**
 * 試合の行（score1・score2）を MatchResult にする。どちらかが null なら未入力。
 * @throws {FormatError} 点数が整数でない、または範囲外
 */
export function matchResultOfRow(row: JsonRecord, path: string): MatchResult {
  const s1 = row['score1'];
  const s2 = row['score2'];
  if (s1 === null || s1 === undefined || s2 === null || s2 === undefined) {
    return MatchResult.none();
  }
  const result = MatchResult.scored(asInteger(s1, `${path}.score1`), asInteger(s2, `${path}.score2`));
  if (!result.ok) {
    throw new FormatError(`${path} の点数が範囲外です`);
  }
  return result.value;
}

/**
 * 試合の行の4名の名前（p1a・p1b・p2a・p2b）を取り出す。名前は変換しない。
 * @throws {FormatError} 文字列でない
 */
export function matchNamesOfRow(row: JsonRecord, path: string): MatchNames {
  return [
    asString(row['p1a'], `${path}.p1a`),
    asString(row['p1b'], `${path}.p1b`),
    asString(row['p2a'], `${path}.p2a`),
    asString(row['p2b'], `${path}.p2b`),
  ];
}

/**
 * 順位の行を PlayerStanding にする（draws を含む。得失点差は計算する）。
 * @throws {FormatError} 整数・文字列でない
 */
export function standingOfRow(row: JsonRecord, path: string): PlayerStanding {
  const pointsFor = asInteger(row['points_for'], `${path}.points_for`);
  const pointsAgainst = asInteger(row['points_against'], `${path}.points_against`);
  return {
    name: asString(row['name'], `${path}.name`),
    wins: asInteger(row['wins'], `${path}.wins`),
    losses: asInteger(row['losses'], `${path}.losses`),
    draws: asInteger(row['draws'], `${path}.draws`),
    pointsFor,
    pointsAgainst,
    pointDiff: pointsFor - pointsAgainst,
  };
}