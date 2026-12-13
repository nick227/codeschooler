import { describe, expect, it } from 'vitest'
import { MINIMAL_DOM_FACTORY } from '../minimalDom'

/* eslint-disable @typescript-eslint/no-explicit-any */
function freshDocument(): any {
  return new Function(`return ${MINIMAL_DOM_FACTORY}()`)()
}

describe('minimal DOM Judgment subset', () => {
  it('parses innerHTML into queryable elements and serializes it back', () => {
    const document = freshDocument()
    const root = document.getElementById('preview-root')
    root.innerHTML = `
      <form id="task-form" class="stack">
        <label for="title">Title</label>
        <input id="title" name="title" value="Milk" required>
        <select id="status"><option value="todo">To do</option><option value="done" selected>Done</option></select>
        <button type="submit">Add</button>
      </form>
      <ul id="tasks"><li data-id="a1" class="task is-done">Bread &amp; jam<li data-id="b2" class="task">Eggs</ul>`
    expect(document.querySelectorAll('#tasks li')).toHaveLength(2)
    expect(document.querySelector('#tasks > li.is-done').textContent).toBe('Bread & jam')
    expect(document.querySelector('[data-id="b2"]').dataset.id).toBe('b2')
    expect(document.getElementById('title').value).toBe('Milk')
    expect(document.getElementById('title').required).toBe(true)
    expect(document.getElementById('status').value).toBe('done')
    expect(root.querySelector('form').innerHTML).toContain('<input id="title" name="title" value="Milk" required>')
    expect(document.querySelector('li:first-child').dataset.id).toBe('a1')
  })

  it('bubbles events, supports delegation, preventDefault and click-to-submit', () => {
    const document = freshDocument()
    const root = document.getElementById('preview-root')
    root.innerHTML = '<form id="f"><input id="name"><button>Save</button></form><ul id="list"><li><button class="remove" data-id="7">x</button></li></ul>'
    const seen: string[] = []
    let prevented = false
    document.getElementById('f').addEventListener('submit', (event: any) => {
      event.preventDefault()
      prevented = event.defaultPrevented
      seen.push('submit:' + document.getElementById('name').value)
    })
    document.getElementById('list').addEventListener('click', (event: any) => {
      const button = event.target.closest('button.remove')
      if (button) seen.push('remove:' + button.dataset.id)
    })
    document.getElementById('name').value = 'Ada'
    document.querySelector('#f button').click()
    document.querySelector('.remove').click()
    const manual = new (document.__Event)('submit', { bubbles: true, cancelable: true })
    document.getElementById('f').dispatchEvent(manual)
    expect(seen).toEqual(['submit:Ada', 'remove:7', 'submit:Ada'])
    expect(prevented).toBe(true)
  })

  it('toggles checkboxes, fires change, and resets forms to default values', () => {
    const document = freshDocument()
    const root = document.getElementById('preview-root')
    root.innerHTML = '<form id="f"><input id="done" type="checkbox"><input id="qty" value="1"></form>'
    const changes: boolean[] = []
    const box = document.getElementById('done')
    box.addEventListener('change', () => changes.push(box.checked))
    box.click()
    document.getElementById('qty').value = '5'
    expect(document.querySelectorAll('input:checked')).toHaveLength(1)
    document.getElementById('f').reset()
    expect(changes).toEqual([true])
    expect(box.checked).toBe(false)
    expect(document.getElementById('qty').value).toBe('1')
  })

  it('mutates trees with append, prepend, insertBefore, replaceChildren and classList', () => {
    const document = freshDocument()
    const list = document.createElement('ul')
    const make = (text: string) => {
      const item = document.createElement('li')
      item.textContent = text
      return item
    }
    list.append(make('b'), make('c'))
    list.prepend(make('a'))
    list.insertBefore(make('a2'), list.children[1])
    expect(list.children.map((item: any) => item.textContent)).toEqual(['a', 'a2', 'b', 'c'])
    list.children[1].remove()
    list.lastElementChild.classList.add('last', 'item')
    list.lastElementChild.classList.toggle('item')
    expect(list.lastElementChild.className).toBe('last')
    list.replaceChildren(make('only'))
    expect(list.textContent).toBe('only')
    expect(list.childElementCount).toBe(1)
    const fragment = document.createDocumentFragment()
    fragment.appendChild(make('x'))
    fragment.appendChild(make('y'))
    list.appendChild(fragment)
    expect(list.children).toHaveLength(3)
    expect(list.cloneNode(true).innerHTML).toBe('<li>only</li><li>x</li><li>y</li>')
  })

  it('rejects unsupported selectors loudly instead of silently matching nothing', () => {
    const document = freshDocument()
    expect(() => document.querySelector('li:nth-child(2)')).toThrow(/Unsupported selector/)
  })
})
