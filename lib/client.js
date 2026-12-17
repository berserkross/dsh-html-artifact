/**
 * dsh-html-artifact — browser half.
 *
 * Registers the `html` layer of the Chat Markdown fence Slot
 * (`conversation.chat.markdown.fence`, hoc). Every ```html fence that is
 * settled (not streaming) renders as a sandboxed iframe:
 *
 *   sandbox="allow-scripts allow-forms"   (never allow-same-origin)
 *
 * The iframe document is built from the fence body with a strict CSP meta
 * (`default-src 'none'`, inline scripts only, data:/blob: resources only) plus
 * a tiny height reporter that posts back to the parent. The parent cannot read
 * the iframe DOM (opaque origin), so auto-height is message-based.
 *
 * Opt out per fence with an info string: ```html no-render
 */
window.__ModuleLoader__.load({
  id: 'dsh-html-artifact',
  factory: function (require) {
    var module = { exports: {} }
    var exports = module.exports

    var React = require('react')

    var CSS_ID = 'dsh-html-artifact/styles'
    var MSG_HEIGHT = 'dsh-html-artifact:height'
    var DEFAULT_HEIGHT = 240
    var MIN_HEIGHT = 96
    var MAX_COLLAPSED = 780
    var MAX_EXPANDED = 2600

    var css = [
      '.dsha{margin:6px 0;border:1px solid var(--dsw-alias-border-l1,#e5e7eb);border-radius:10px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#fff)}',
      '.dsha-bar{display:flex;align-items:center;gap:6px;padding:4px 8px 4px 10px;font-size:12px;line-height:22px;color:var(--dsw-alias-label-secondary,#6b7280);border-bottom:1px solid var(--dsw-alias-border-l1,#e5e7eb);background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.03))}',
      '.dsha-badge{font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-primary,#111827)}',
      '.dsha-live{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--dsw-alias-state-success-primary,#16a34a)}',
      '.dsha-live:before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor}',
      '.dsha-sp{flex:1}',
      '.dsha-btn{appearance:none;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;padding:1px 7px;border-radius:5px;white-space:nowrap}',
      '.dsha-btn:hover{background:var(--dsw-alias-bg-layer-3,rgba(0,0,0,.07))}',
      '.dsha-frame{display:block;width:100%;border:0;background:#fff}',
      '.dsha-src{padding:0}',
    ].join('\n')

    function ensureCss() {
      if (document.getElementById(CSS_ID)) return
      var style = document.createElement('style')
      style.id = CSS_ID
      style.setAttribute('data-plugin-css', 'dsh-html-artifact')
      style.textContent = css
      ;(document.head || document.documentElement).appendChild(style)
    }

    // Resources may only come from data: and blob:; no network at all.
    var CSP = [
      "default-src 'none'",
      "script-src 'unsafe-inline' 'unsafe-eval' data: blob:",
      "style-src 'unsafe-inline' data:",
      'img-src data: blob:',
      'media-src data: blob:',
      'font-src data:',
      "connect-src 'none'",
      'worker-src blob:',
      "form-action 'none'",
      "base-uri 'none'",
    ].join('; ')

    // Runs inside the sandboxed document. It reports content height and keeps
    // in-page anchors working while blocking real navigation.
    var REPORTER =
      '<script data-dsh-html-artifact="reporter">(function(){' +
      'var last=-1;' +
      'function send(){try{' +
      'var d=document.documentElement,b=document.body;' +
      'var h=Math.max(d?d.scrollHeight:0,d?d.offsetHeight:0,b?b.scrollHeight:0);' +
      'if(h>0&&h!==last){last=h;parent.postMessage({type:"' + MSG_HEIGHT + '",height:h},"*");}' +
      '}catch(e){}}' +
      'function hook(){send();' +
      'if(window.ResizeObserver){try{' +
      'if(document.documentElement)new ResizeObserver(send).observe(document.documentElement);' +
      'if(document.body)new ResizeObserver(send).observe(document.body);' +
      '}catch(e){}}}' +
      'document.addEventListener("DOMContentLoaded",hook);' +
      'window.addEventListener("load",send);window.addEventListener("resize",send);' +
      'document.addEventListener("click",function(e){try{' +
      'var n=e.target;if(!n||!n.closest)return;' +
      'var a=n.closest("a[href]");if(!a)return;' +
      'var href=a.getAttribute("href")||"";' +
      'if(href.charAt(0)!=="#"){e.preventDefault();e.stopPropagation();}' +
      '}catch(x){}},true);' +
      'setTimeout(hook,0);setTimeout(send,150);setTimeout(send,600);' +
      '})();<\/script>'

    function buildDocument(code) {
      var head = '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' +
        '<meta name="referrer" content="no-referrer">' + REPORTER
      var source = String(code == null ? '' : code).replace(/^﻿/, '')
      var probe = source.replace(/^\s+/, '')

      if (/^<!doctype/i.test(probe) || /^<html[\s>]/i.test(probe) || /^<head[\s>]/i.test(probe)) {
        var withHead = source.replace(/<head(\s[^>]*)?>/i, function (m) { return m + head })
        if (withHead !== source) return withHead
        var withHtml = source.replace(/<html(\s[^>]*)?>/i, function (m) { return m + '<head>' + head + '</head>' })
        if (withHtml !== source) return withHtml
        return '<!doctype html><html><head>' + head + '</head><body>' + source + '</body></html>'
      }
      if (/^<body[\s>]/i.test(probe)) {
        return '<!doctype html><html><head>' + head + '</head>' + source + '</html>'
      }
      return '<!doctype html><html><head><meta charset="utf-8">' + head + '</head><body>' + source + '</body></html>'
    }

    function displayHeight(reported, expanded) {
      var cap = expanded ? MAX_EXPANDED : MAX_COLLAPSED
      return Math.min(Math.max(Math.round(reported), MIN_HEIGHT), cap)
    }

    function initialHeight(meta) {
      var match = /(?:^|\s)height=(\d{2,4})(?:\s|$)/i.exec(meta || '')
      return match ? Number(match[1]) : DEFAULT_HEIGHT
    }

    function HtmlArtifactFrame(props) {
      var code = props.code
      var meta = props.meta || ''
      var [reported, setReported] = React.useState(function () { return initialHeight(meta) })
      var [expanded, setExpanded] = React.useState(false)
      var [showSource, setShowSource] = React.useState(false)
      var [copied, setCopied] = React.useState(false)
      var frameRef = React.useRef(null)

      var srcDoc = React.useMemo(function () { return buildDocument(code) }, [code])
      var height = displayHeight(reported, expanded)

      React.useEffect(function () {
        function onMessage(event) {
          var frame = frameRef.current
          if (!frame || event.source !== frame.contentWindow) return
          var data = event.data
          if (!data || typeof data !== 'object' || data.type !== MSG_HEIGHT) return
          var value = Number(data.height)
          if (!isFinite(value) || value <= 0) return
          setReported(value)
        }
        window.addEventListener('message', onMessage)
        return function () { window.removeEventListener('message', onMessage) }
      }, [])

      React.useEffect(function () {
        if (!copied) return undefined
        var timer = setTimeout(function () { setCopied(false) }, 1400)
        return function () { clearTimeout(timer) }
      }, [copied])

      function copy() {
        var text = String(code == null ? '' : code)
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { setCopied(true) }, function () {})
            return
          }
        } catch (error) { /* fall through */ }
        setCopied(false)
      }

      var bar = React.createElement('div', { className: 'dsha-bar' },
        React.createElement('span', { className: 'dsha-badge' }, 'HTML'),
        React.createElement('span', { className: 'dsha-live' }, 'sandbox'),
        React.createElement('span', { className: 'dsha-sp' }),
        React.createElement('button', {
          type: 'button', className: 'dsha-btn',
          onClick: function () { setShowSource(function (value) { return !value }) },
        }, showSource ? '预览' : '源码'),
        React.createElement('button', {
          type: 'button', className: 'dsha-btn',
          onClick: function () { setExpanded(function (value) { return !value }) },
        }, expanded ? '收起' : '展开'),
        React.createElement('button', {
          type: 'button', className: 'dsha-btn', onClick: copy,
        }, copied ? '已复制' : '复制'))

      var body = showSource
        ? React.createElement('div', { className: 'dsha-src' }, props.children)
        : React.createElement('iframe', {
            ref: frameRef,
            key: code.length + ':' + code.slice(0, 32),
            className: 'dsha-frame',
            title: 'HTML artifact',
            sandbox: 'allow-scripts allow-forms',
            srcDoc: srcDoc,
            referrerPolicy: 'no-referrer',
            style: { height: height + 'px' },
          })
      return React.createElement('div', { className: 'dsha' }, bar, body)
    }

    function isHtmlFence(lang) {
      return typeof lang === 'string' && /^html?$/i.test(lang.trim())
    }

    function HtmlFenceLayer(props) {
      var lang = props.lang
      var meta = typeof props.meta === 'string' ? props.meta : ''
      var disabled = /(?:^|\s)(?:no-render|plain|code-only)(?:\s|$)/i.test(meta)
      if (!isHtmlFence(lang) || disabled || props.streaming) return props.children
      return React.createElement(HtmlArtifactFrame, {
        code: props.code,
        meta: meta,
        children: props.children,
      })
    }

    function apply(ctx) {
      ensureCss()
      ctx.slots.inject('conversation.chat.markdown.fence', function () {
        return ctx.slots.register({
          name: 'conversation.chat.markdown.fence',
          key: 'html',
          id: 'dsh-html-artifact/fence/html',
          order: 40,
        }, HtmlFenceLayer)
      })
    }

    exports.name = 'dsh-html-artifact'
    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
