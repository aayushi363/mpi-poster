/* Standalone runtime for the poster pages.
   Each page keeps its markup in <x-dc> as a template with {{bindings}}, <sc-for list as> loops and
   <sc-if value> conditions, and its logic in a <script type="text/x-dc"> class Component extends DCLogic.
   This file renders that template, re-renders it on setState (patching the DOM in place so CSS
   transitions run), scales the 2560 x 1440 page to the window, and draws the QR code. */
(function () {
  'use strict';

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (partial) {
    var prev = Object.assign({}, this.state);
    var upd = typeof partial === 'function' ? partial(this.state, this.props) : partial;
    this.state = Object.assign({}, this.state, upd);
    if (this.__render) this.__render();
    if (this.componentDidUpdate) this.componentDidUpdate(this.props, prev);
  };
  window.DCLogic = DCLogic;

  var WHOLE = /^\s*\{\{([^}]*)\}\}\s*$/, ANY = /\{\{([^}]*)\}\}/g;
  function lookup(scope, expr) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    var v = scope, parts = expr.split('.');
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function raw(scope, s) { var m = WHOLE.exec(s); return m ? lookup(scope, m[1]) : s; }
  function text(scope, s) {
    return s.replace(ANY, function (_, e) { var v = lookup(scope, e); return v == null ? '' : String(v); });
  }

  function build(node, scope, out) {
    if (node.nodeType === 3) { out.push(document.createTextNode(text(scope, node.data))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-for') {
      var list = raw(scope, node.getAttribute('list') || '') || [], as = node.getAttribute('as') || 'item';
      for (var i = 0; i < list.length; i++) {
        var s = Object.create(scope); s[as] = list[i];
        for (var c = node.firstChild; c; c = c.nextSibling) build(c, s, out);
      }
      return;
    }
    if (tag === 'sc-if') {
      if (raw(scope, node.getAttribute('value') || '')) for (var c2 = node.firstChild; c2; c2 = c2.nextSibling) build(c2, scope, out);
      return;
    }
    var el = node.namespaceURI === 'http://www.w3.org/1999/xhtml'
      ? document.createElement(tag) : document.createElementNS(node.namespaceURI, node.tagName);
    for (var a = 0; a < node.attributes.length; a++) {
      var at = node.attributes[a], name = at.name;
      if (name.indexOf('hint-') === 0) continue;
      if (name.length > 2 && name.slice(0, 2) === 'on' && /\{\{/.test(at.value)) {
        var fn = raw(scope, at.value);
        if (typeof fn === 'function') el['on' + name.slice(2).toLowerCase()] = fn;
        continue;
      }
      el.setAttribute(name, text(scope, at.value));
    }
    var kids = [];
    for (var k = node.firstChild; k; k = k.nextSibling) build(k, scope, kids);
    for (var j = 0; j < kids.length; j++) el.appendChild(kids[j]);
    out.push(el);
  }

  function sameKind(o, n) {
    return o.nodeType === n.nodeType && (o.nodeType !== 1 || (o.namespaceURI === n.namespaceURI && o.localName === n.localName));
  }
  function morphChildren(oldEl, newNodes) {
    var olds = Array.prototype.slice.call(oldEl.childNodes);
    for (var i = 0; i < newNodes.length; i++) {
      var n = newNodes[i], o = olds[i];
      if (!o) { oldEl.appendChild(n); continue; }
      if (!sameKind(o, n)) { oldEl.replaceChild(n, o); continue; }
      if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; continue; }
      morphEl(o, n);
    }
    for (var r = newNodes.length; r < olds.length; r++) oldEl.removeChild(olds[r]);
  }
  function morphEl(o, n) {
    if (o.hasAttribute('data-static')) return; // filled once by script (the QR code)
    var oa = o.attributes, na = n.attributes, i;
    for (i = oa.length - 1; i >= 0; i--) if (!n.hasAttribute(oa[i].name)) o.removeAttribute(oa[i].name);
    for (i = 0; i < na.length; i++) if (o.getAttribute(na[i].name) !== na[i].value) o.setAttribute(na[i].name, na[i].value);
    if (o.onclick !== n.onclick) o.onclick = n.onclick;
    morphChildren(o, Array.prototype.slice.call(n.childNodes));
  }

  function propsFrom(script) {
    var spec = {}, props = {};
    try { spec = JSON.parse(script.getAttribute('data-props') || '{}'); } catch (e) { spec = {}; }
    Object.keys(spec).forEach(function (k) {
      if (k.charAt(0) === '$') return;
      var v = spec[k];
      props[k] = (v && typeof v === 'object' && 'default' in v) ? v['default'] : v;
    });
    return props;
  }

  function fit(stage, hint) {
    var w = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
    var s = Math.min(w / 2560, h / 1440);
    var top = Math.max(0, (h - 1440 * s) / 2);
    stage.style.transform = 'scale(' + s + ')';
    stage.style.left = Math.max(0, (w - 2560 * s) / 2) + 'px';
    stage.style.top = top + 'px';
    if (hint) { hint.style.display = (h > w * 1.2) ? 'block' : 'none'; hint.style.top = (top + 1440 * s + 16) + 'px'; }
  }

  function drawQR(root) {
    if (!window.PosterQR) return;
    var slots = root.querySelectorAll('[data-qr]');
    var url = location.href.split('#')[0];
    for (var i = 0; i < slots.length; i++) {
      try { slots[i].innerHTML = window.PosterQR.svg(url, Number(slots[i].getAttribute('data-qr')) || 132); }
      catch (e) { /* keep the fallback */ }
    }
  }

  function start() {
    var host = document.querySelector('x-dc');
    var script = document.querySelector('script[type="text/x-dc"]');
    if (!host) return;
    var helmet = host.querySelector('helmet');
    if (helmet) { while (helmet.firstChild) document.head.appendChild(helmet.firstChild); helmet.remove(); }
    var tmpl = document.createElement('div');
    while (host.firstChild) tmpl.appendChild(host.firstChild);
    host.remove();

    var stage = document.createElement('div');
    stage.id = 'stage';
    document.body.appendChild(stage);
    var hint = document.createElement('div');
    hint.id = 'fit-hint';
    hint.textContent = 'Turn your phone sideways, or pinch to zoom in.';
    document.body.appendChild(hint);
    fit(stage, hint);
    window.addEventListener('resize', function () { fit(stage, hint); });

    var Component = null;
    if (script) {
      try { Component = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic); }
      catch (e) { console.error('poster logic failed to load', e); }
    }
    var comp = Component ? new Component(propsFrom(script)) : null;
    function render() {
      var vals = comp && comp.renderVals ? comp.renderVals() : {};
      var scope = Object.assign(Object.create(null), vals), out = [];
      for (var c = tmpl.firstChild; c; c = c.nextSibling) build(c, scope, out);
      morphChildren(stage, out);
    }
    if (comp) comp.__render = render;
    render();
    drawQR(stage);
    if (comp && comp.componentDidMount) comp.componentDidMount();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
