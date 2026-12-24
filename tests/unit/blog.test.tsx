import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BlogApp from '../../src/features/blog/BlogApp'
import { embedCode, mediaIdsIn } from '../../src/features/blog/mediaRefs'
import { PostBody } from '../../src/features/blog/PostBody'
import { block, prefix, wrap } from '../../src/features/blog-admin/markdown'
import { useAutosave } from '../../src/features/blog-admin/useAutosave'
import { checkFile, sniff } from '../../src/lib/validation/media'
import { slugify } from '../../src/lib/validation/slug'

const id = '0f8fad5b-d9cb-469f-a165-70867728950e'

describe('before the site has a Supabase project', () => {
  it('says the blog isn’t open instead of failing', () => {
    window.history.pushState({}, '', '/blog')
    render(<BlogApp />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('isn’t open yet')
    window.history.pushState({}, '', '/')
  })
})

it.each([
  ['Hello, World!', 'hello-world'],
  ['  Señor’s café — 2026  ', 'senors-cafe-2026'],
  ['斬', ''],
  [`${'a'.repeat(99)} b`, 'a'.repeat(99)],
])('turns %j into the address %j', (title, slug) => expect(slugify(title)).toBe(slug))

describe('media in posts', () => {
  it('finds each embedded file once', () => {
    expect(mediaIdsIn(`![a](media:${id}) and ![b](media:${id} "c") and ![d](media:nope)`)).toEqual([id])
  })
  it('writes embeds that quotes and brackets in the caption can’t break', () => {
    expect(embedCode({ id, alt: 'A [big] cat', caption: 'Said "hi"' })).toBe(`![A  big  cat](media:${id} "Said ”hi”")`)
    expect(embedCode({ id, alt: '', caption: '' })).toBe(`![](media:${id})`)
  })
})

it('opens only links to other sites in a new tab', () => {
  const body = `[out](https://example.com/a) https://example.org ![pic](https://example.net/p.png)

[own](/blog/x) [full](${window.location.origin}/blog) [mail](mailto:a@example.com) note[^1]

[^1]: The note.`
  render(<PostBody body={body} media={new Map()} />)
  const targets = Object.fromEntries(screen.getAllByRole('link').map((a) => [a.firstChild!.textContent, [a.getAttribute('target'), a.getAttribute('rel')]]))
  const away = ['_blank', 'noopener noreferrer']
  expect(targets).toMatchObject({ out: away, 'https://example.org': away, pic: away, own: [null, null], full: [null, null], mail: [null, null], 1: [null, null] })
  expect(screen.getByRole('link', { name: /^out ?\(opens in a new tab\)$/ })).not.toHaveAttribute('node')
})

it('names the boxes of a checklist for screen readers', () => {
  render(<PostBody body={'- [x] one\n- [ ] two'} media={new Map()} />)
  expect(screen.getByRole('checkbox', { name: 'Done' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Not done' })).not.toBeChecked()
})

describe('file checks', () => {
  const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0))
  it.each([
    ['\xff\xd8\xff\xe0', 'image/jpeg'],
    ['\x89PNG\r\n\x1a\n', 'image/png'],
    ['RIFF\0\0\0\0WEBP', 'image/webp'],
    ['RIFF\0\0\0\0WAVE', 'audio/wav'],
    ['\0\0\0\x20ftypavif', 'image/avif'],
    ['\0\0\0\x20ftypM4A ', 'audio/mp4'],
    ['\0\0\0\x20ftypisom', 'video/mp4'],
    ['\x1a\x45\xdf\xa3', 'video/webm'],
    ['OggS', 'audio/ogg'],
    ['ID3\x04', 'audio/mpeg'],
    ['\xff\xfb\x90', 'audio/mpeg'],
    ['<svg xmlns=', null],
    ['<!doctype html>', null],
    ['', null],
  ])('reads %j as %s', (head, type) => expect(sniff(bytes(head))).toBe(type))

  it('goes by content, not by name, and enforces size and kind', async () => {
    const file = (head: string, name: string, size = 0) => new File([bytes(head), new Uint8Array(size)], name)
    expect(await checkFile(file('\xff\xd8\xff', 'song.mp3'))).toEqual({ kind: 'image', mime: 'image/jpeg' })
    expect(await checkFile(file('<html>', 'photo.jpg'))).toHaveProperty('problem')
    expect(await checkFile(file('\xff\xd8\xff', 'a.jpg'), 'video')).toEqual({ problem: 'This has to be a video.' })
    expect(await checkFile(file('\xff\xd8\xff', 'a.jpg', 10 * 1024 * 1024))).toHaveProperty('problem')
  })
})

describe('formatting buttons', () => {
  it('adds marks, then takes them off again', () => {
    const start = { text: 'one two', from: 4, to: 7 }
    const bold = wrap(start, '**')
    expect(bold).toEqual({ text: 'one **two**', from: 6, to: 9 })
    expect(wrap(bold, '**')).toEqual(start)
    const list = prefix({ text: 'a\nb', from: 0, to: 3 }, '- ')
    expect(list.text).toBe('- a\n- b')
    expect(prefix(list, '- ').text).toBe('a\nb')
  })
  it('gives a block lines of its own', () => {
    expect(block({ text: 'ab', from: 1, to: 1 }, '---').text).toBe('a\n\n---\n\nb')
    expect(block({ text: '', from: 0, to: 0 }, '---').text).toBe('---\n\n')
  })
})

describe('autosave', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const setup = (save: (value: string) => Promise<void>) => renderHook(({ value }) => useAutosave(value, save), { initialProps: { value: 'a' } })

  it('waits for a pause, saves the newest text once, and keeps working after an idle flush', async () => {
    const save = vi.fn(async () => {})
    const { result, rerender } = setup(save)
    await act(() => result.current.flush())
    expect(save).not.toHaveBeenCalled()
    rerender({ value: 'b' })
    rerender({ value: 'c' })
    expect(result.current.state).toBe('unsaved')
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(save.mock.calls).toEqual([['c']])
    expect(result.current.state).toBe('saved')
  })

  it('never overlaps saves, and saves what was typed during one', async () => {
    let finish = () => {}
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const { result, rerender } = setup(save)
    rerender({ value: 'b' })
    await act(() => vi.advanceTimersByTimeAsync(2000))
    rerender({ value: 'c' })
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(save).toHaveBeenCalledTimes(1)
    await act(async () => finish())
    expect(save).toHaveBeenLastCalledWith('c')
    await act(async () => finish())
    expect(result.current.state).toBe('saved')
  })

  it('reports a failure and can try again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    const { result, rerender } = setup(save)
    rerender({ value: 'b' })
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(result.current.state).toBe('failed')
    await act(() => result.current.flush())
    expect(result.current.state).toBe('saved')
  })
})
