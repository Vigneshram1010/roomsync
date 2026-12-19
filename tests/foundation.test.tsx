import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../src/App'

describe('RoomSync foundation', () => {
  it('renders the project identity and accurately describes the current phase', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('RoomSync')
    expect(html).toContain('Project foundation is ready')
    expect(html).toContain('later phases')
  })
})
