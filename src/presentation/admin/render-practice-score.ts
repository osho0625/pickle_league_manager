import { h } from '@/presentation/admin/dom';

/** 点数の部品に渡す値。 */
export interface ScoreControlInput {
  /** ラウンド番号。 */
  readonly round: number;
  /** コート番号。 */
  readonly court: number;
  /** どちらのペアの点数か。 */
  readonly side: 'A' | 'B';
  /** 画面読み上げ用の名前（例: 「山口・田中」）。 */
  readonly label: string;
  /** 現在の点数。未入力は null。 */
  readonly value: number | null;
}

/** 押すと増減するボタン（左から順）。`idToken` は要素 ID の末尾（m=マイナス・p=プラス）。 */
const STEPS = [
  { delta: -5, text: '−5', idToken: 'm5', verb: '5減らす' },
  { delta: -1, text: '−1', idToken: 'm1', verb: '1減らす' },
  { delta: 1, text: '＋1', idToken: 'p1', verb: '1増やす' },
  { delta: 5, text: '＋5', idToken: 'p5', verb: '5増やす' },
] as const;

/** 未入力のときに点数の位置へ出す文字。 */
const EMPTY_VALUE_TEXT = '—';

/**
 * 点数の部品（−5・−1・［値］・＋1・＋5）を作る。文字入力欄は使わない（AC-093）。
 * 範囲外（0未満・99超）はドメインが丸めるため、ボタンは無効にしない（AC-095）。
 * 再描画してもフォーカスを失わないよう、要素の `id` を引数から決める。
 * @param input ラウンド・コート・側・読み上げ名・現在の点数
 * @returns `role="group"` の要素
 */
export function renderScoreControl(input: ScoreControlInput): HTMLElement {
  const prefix = `practice-score-r${input.round}-c${input.court}-${input.side}`;
  const buttons = STEPS.map((step) =>
    h('button', {
      class: 'btn practice-score-button',
      text: step.text,
      attrs: {
        type: 'button',
        id: `${prefix}-${step.idToken}`,
        'aria-label': `${input.label}の点数を${step.verb}`,
        'data-action': 'practice-score',
        'data-round': String(input.round),
        'data-court': String(input.court),
        'data-side': input.side,
        'data-delta': String(step.delta),
      },
    }),
  );
  const output = h('output', {
    class: 'practice-score-value',
    text: input.value === null ? EMPTY_VALUE_TEXT : String(input.value),
    attrs: { id: `${prefix}-value` },
  });
  const half = STEPS.length / 2;
  return h('div', { class: 'practice-score', attrs: { role: 'group', 'aria-label': `${input.label}の点数` } }, [
    ...buttons.slice(0, half),
    output,
    ...buttons.slice(half),
  ]);
}