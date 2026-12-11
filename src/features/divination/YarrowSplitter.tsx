// 親手分蓍：先在一束蓍草上點選（或拖曳、用左右鍵）分開的位置，再按「在這裡分開」或 Enter 才分，程式完成掛一、揲四、歸奇。
// 每一變開始時沒有預設位置：預設在正中間時，每步直接確認會固定得到六個少陰（坤卦）。
// 滑鼠移過只畫預覽線、不改已選的位置，否則點選後移向按鈕的途中位置會跑掉。
// 點到最邊緣時夾到合法範圍：左堆至少一根，右堆掛一後也至少一根。

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { leftRange, type YarrowChange } from './yarrow.ts'

interface Props {
  remaining: number
  step: number
  lastChange: YarrowChange | null
  disabled?: boolean
  onSplit: (left: number) => void
}

const STICK = 6, GAP = 3, SPLIT = 18, HEIGHT = 70
const rest = (n: number) => n % 4 || 4
const CLAMPED = '每一堆至少要有一根。'
const UNPICKED = '先選好要分開的位置。'

export function YarrowSplitter({ remaining, step, lastChange, disabled = false, onSplit }: Props) {
  const { min, max } = leftRange(remaining)
  const middle = Math.round(remaining / 2)
  // null 表示這一變還沒選位置
  const [cursor, setCursor] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const pressed = useRef(false)
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => { setCursor(null); setHover(null); setNotice(null) }, [remaining, step])

  const clamp = (raw: number) => Math.min(max, Math.max(min, raw))

  const place = (raw: number) => {
    const next = clamp(raw)
    setNotice(next !== raw ? CLAMPED : null)
    setCursor(next)
  }

  const leftAt = (e: PointerEvent<SVGSVGElement>) => {
    const r = svgRef.current!.getBoundingClientRect()
    return Math.round(((e.clientX - r.left) / r.width) * remaining)
  }

  const split = () => {
    if (disabled) return
    if (cursor === null) setNotice(UNPICKED)
    else onSplit(cursor)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }
    if (e.key in steps) { e.preventDefault(); place((cursor ?? middle) + steps[e.key] * (e.shiftKey ? 5 : 1)) }
    else if (e.key === 'Home') { e.preventDefault(); place(min) }
    else if (e.key === 'End') { e.preventDefault(); place(max) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); split() }
  }

  // 還沒選位置時整束置中、不分開
  const stickX = (i: number) => i * (STICK + GAP) + (cursor === null ? SPLIT / 2 : i >= cursor ? SPLIT : 0)
  // 左堆 at 根時，兩堆之間空隙的中線
  const gapX = (at: number) => (stickX(at - 1) + STICK + stickX(at)) / 2

  const width = remaining * (STICK + GAP) + SPLIT
  return (
    <div className="yarrow-splitter">
      <p className="cast-progress" aria-live="polite">分蓍中：第 {step} 步／共 18 步<small>本變有 {remaining} 根蓍草</small></p>
      <div
        className="splitter-track"
        role="slider"
        tabIndex={0}
        aria-label="分開蓍草的位置（左堆根數），按 Enter 分開"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={cursor ?? middle}
        aria-valuetext={cursor === null ? '尚未選擇位置' : `左堆 ${cursor} 根，右堆 ${remaining - cursor} 根`}
        aria-disabled={disabled}
        onKeyDown={onKey}
      >
        <svg
          ref={svgRef}
          className="yarrow-bundle splitter-svg"
          viewBox={`0 0 ${width} ${HEIGHT}`}
          onPointerMove={e => {
            if (pressed.current) place(leftAt(e))
            else if (e.pointerType === 'mouse') setHover(clamp(leftAt(e)))
          }}
          onPointerLeave={() => setHover(null)}
          onPointerDown={e => { pressed.current = true; e.currentTarget.setPointerCapture(e.pointerId); setHover(null); place(leftAt(e)) }}
          onPointerUp={e => { if (!pressed.current) return; pressed.current = false; place(leftAt(e)) }}
          onPointerCancel={() => { pressed.current = false }}
        >
          {Array.from({ length: remaining }, (_, i) => (
            <rect key={i} x={stickX(i)} y="8" width={STICK} height={HEIGHT - 16} rx="1.5" />
          ))}
          {hover !== null && hover !== cursor && <line className="split-preview" x1={gapX(hover)} x2={gapX(hover)} y1="0" y2={HEIGHT} />}
          {cursor !== null && <line className="split-cursor" x1={gapX(cursor)} x2={gapX(cursor)} y1="0" y2={HEIGHT} />}
        </svg>
      </div>
      <p className="splitter-counts">
        {cursor === null
          ? <span>先在蓍草上點選要分開的位置，再按「在這裡分開」。</span>
          : <><span>左堆 {cursor} 根</span><span>右堆 {remaining - cursor} 根</span></>}
      </p>
      {notice && <p className="inline-warning" role="status">{notice}</p>}
      <button type="button" className="btn btn-primary" disabled={disabled || cursor === null} onClick={split}>在這裡分開</button>

      {lastChange && (
        <ol className="yarrow-result" aria-label="上一變的結果">
          <li><b>分二</b>{lastChange.start} 根分為左 {lastChange.left}、右 {lastChange.start - lastChange.left}</li>
          <li><b>掛一</b>從右堆取一根掛起</li>
          <li><b>揲四</b>四根一數，左餘 {rest(lastChange.left)}、右餘 {rest(lastChange.start - lastChange.left - 1)}</li>
          <li><b>歸奇</b>共去 {lastChange.removed} 根，餘 {lastChange.remaining} 根</li>
        </ol>
      )}
    </div>
  )
}
