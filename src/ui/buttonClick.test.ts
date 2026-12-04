import { describe, expect, it, vi } from 'vitest'
import { runButtonClick } from './buttonClick'

describe('runButtonClick', () => {
  it('invokes enabled callbacks without forwarding the DOM event', () => {
    const event = { preventDefault: vi.fn() }
    const receivedArguments: unknown[][] = []

    runButtonClick(event, false, (...args: unknown[]) => {
      receivedArguments.push(args)
    })

    expect(receivedArguments).toEqual([[]])
    expect(event.preventDefault).not.toHaveBeenCalled()
  })

  it('prevents disabled clicks without invoking the callback', () => {
    const event = { preventDefault: vi.fn() }
    const onClick = vi.fn()

    runButtonClick(event, true, onClick)

    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(onClick).not.toHaveBeenCalled()
  })
})