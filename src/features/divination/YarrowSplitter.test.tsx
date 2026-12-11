// 親手分蓍的元件測試：先選位置、再按「在這裡分開」或 Enter 才分（規格「2026-12-12 親手分蓍先選再確認」）。

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { YarrowSplitter } from './YarrowSplitter.tsx'

afterEach(cleanup)

// 每根蓍草佔 10px，clientX 除以 10 就是左堆根數
const WIDTH_PER_STICK = 10

function mount(remaining = 49, step = 1) {
  const onSplit = vi.fn()
  const view = render(<YarrowSplitter remaining={remaining} step={step} lastChange={null} onSplit={onSplit} />)
  const svg = view.container.querySelector('svg')!
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, right: remaining * WIDTH_PER_STICK, bottom: 70, width: remaining * WIDTH_PER_STICK, height: 70, x: 0, y: 0, toJSON: () => ({}) })
  svg.setPointerCapture = () => {}
  return { ...view, svg, onSplit }
}

const at = (left: number) => ({ clientX: left * WIDTH_PER_STICK, pointerId: 1, pointerType: 'mouse' })
const confirmButton = () => screen.getByRole('button', { name: '在這裡分開' }) as HTMLButtonElement
const slider = () => screen.getByRole('slider')

describe('親手分蓍：先選再確認', () => {
  it('每一變開始時沒有預設位置，確認鍵停用', () => {
    const { container } = mount()
    expect(confirmButton().disabled).toBe(true)
    expect(slider().getAttribute('aria-valuetext')).toBe('尚未選擇位置')
    expect(screen.getByText(/先在蓍草上點選要分開的位置/)).toBeTruthy()
    expect(container.querySelector('.split-cursor')).toBeNull()
  })

  it('點選蓍草只選位置，按「在這裡分開」才分', () => {
    const { svg, onSplit } = mount()
    fireEvent.pointerDown(svg, at(10))
    fireEvent.pointerUp(svg, at(10))
    expect(onSplit).not.toHaveBeenCalled()
    expect(screen.getByText('左堆 10 根')).toBeTruthy()
    expect(screen.getByText('右堆 39 根')).toBeTruthy()
    expect(confirmButton().disabled).toBe(false)

    fireEvent.click(confirmButton())
    expect(onSplit).toHaveBeenCalledExactlyOnceWith(10)
  })

  it('滑鼠移過只畫預覽線，不改已選的位置', () => {
    const { svg, container, onSplit } = mount()
    fireEvent.pointerDown(svg, at(10))
    fireEvent.pointerUp(svg, at(10))
    fireEvent.pointerMove(svg, at(30))
    expect(screen.getByText('左堆 10 根')).toBeTruthy()
    expect(container.querySelector('.split-preview')).not.toBeNull()

    fireEvent.pointerLeave(svg)
    expect(container.querySelector('.split-preview')).toBeNull()
    fireEvent.click(confirmButton())
    expect(onSplit).toHaveBeenCalledExactlyOnceWith(10)
  })

  it('拖曳後放開停在放開的位置，不會分', () => {
    const { svg, onSplit } = mount()
    fireEvent.pointerDown(svg, { ...at(10), pointerType: 'touch' })
    fireEvent.pointerMove(svg, { ...at(20), pointerType: 'touch' })
    fireEvent.pointerUp(svg, { ...at(20), pointerType: 'touch' })
    expect(screen.getByText('左堆 20 根')).toBeTruthy()
    expect(onSplit).not.toHaveBeenCalled()
  })

  it('鍵盤：沒選就按 Enter 不分並提示；方向鍵從正中間開始移動，Enter 確認', () => {
    const { onSplit } = mount()
    fireEvent.keyDown(slider(), { key: 'Enter' })
    expect(onSplit).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toBe('先選好要分開的位置。')

    fireEvent.keyDown(slider(), { key: 'ArrowRight' })
    expect(screen.getByText('左堆 26 根')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
    fireEvent.keyDown(slider(), { key: 'Enter' })
    expect(onSplit).toHaveBeenCalledExactlyOnceWith(26)
  })

  it('點在最邊緣時夾到合法範圍並提示', () => {
    const { svg } = mount()
    fireEvent.pointerDown(svg, at(0))
    fireEvent.pointerUp(svg, at(0))
    expect(screen.getByText('左堆 1 根')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('每一堆至少要有一根。')
  })

  it('進到下一變時清掉上一變選的位置', () => {
    const { svg, rerender, onSplit } = mount()
    fireEvent.pointerDown(svg, at(10))
    fireEvent.pointerUp(svg, at(10))
    fireEvent.click(confirmButton())
    rerender(<YarrowSplitter remaining={44} step={2} lastChange={null} onSplit={onSplit} />)
    expect(confirmButton().disabled).toBe(true)
    expect(slider().getAttribute('aria-valuetext')).toBe('尚未選擇位置')
  })
})
