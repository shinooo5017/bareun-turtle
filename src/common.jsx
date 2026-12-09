import React from 'react'
import { createRoot } from 'react-dom/client'

const links = [['index', '홈'], ['records', '나의 기록'], ['guide', '가이드'], ['turtle-preview', '거북이 성장']]
const page = document.body.dataset.page
const home = './'

createRoot(document.querySelector('#header-root')).render(
  <header className="app-header">
    <a className="brand" href={home} aria-label="3BIO1CHEM 홈">
      <img className="brand-logo" src="./assets/3bio1chem-logo.png" alt="3BIO1CHEM" width="2158" height="729" />
    </a>
    <nav className="primary-nav" aria-label="주요 메뉴">
      {links.map(([slug, label]) => (
        <a key={slug} href={slug === 'index' ? home : './' + slug + '.html'}
          className={slug === page ? 'active' : undefined} aria-current={slug === page ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
    <a className="product-brand" href={home} aria-label="바른거북 홈">
      <img src="./assets/bareun-turtle-shell-pixel-v2.svg" width="66" height="54" alt="" />
      <span className="product-wordmark"><strong>바른거북</strong></span>
    </a>
  </header>,
)
