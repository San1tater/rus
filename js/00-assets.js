'use strict';

/* Single window-side entry point for the persistent PNG store and scoped decode warm-up. */
var AssetStore = {
  baseManifest: window.WASTELAND_ASSET_MANIFEST || { schema: 'wasteland-assets/v1', version: '', assets: {} },
  manifest: window.WASTELAND_ASSET_MANIFEST || { schema: 'wasteland-assets/v1', version: '', assets: {} },
  sources: Object.create(null),
  supported: !!(navigator.serviceWorker && window.caches && window.crypto && window.crypto.subtle),
  ready: null,
  fullReady: null,
  autoSync: false,
  syncTimer: null,

  groupFor: function(path) {
    if(path.indexOf('images/strata/') === 0) return 'world';
    if(path.indexOf('icons/garden/') === 0) return 'garden';
    if(path.indexOf('icons/vehicles/') === 0 || path.indexOf('icons/vehicle-ammo/') === 0) return 'vehicle';
    if(path.indexOf('icons/buildings/') === 0 || path.indexOf('icons/workbench/') === 0) return 'base';
    if(path.indexOf('icons/servants/') === 0) return 'servants';
    if(path.indexOf('icons/bosses/') === 0 || path.indexOf('images/bg/boss/') === 0) return 'boss';
    return 'items';
  },

  observe: function(path) {
    if(!path || !/^[\w./@+-]+\.png$/i.test(path) || path.charAt(0) === '/' || path.indexOf('..') >= 0) return;
    if(this.baseManifest.assets[path]) return;
    const revision = window._ASSET_VERSIONS && window._ASSET_VERSIONS[path] || null;
    const existing = this.sources[path];
    if(existing && existing.revision === revision) return;
    this.sources[path] = {
      sha256: null,
      bytes: 0,
      group: this.groupFor(path),
      source: true,
      /* Only hashed base-manifest files are required. Source-only references may
         have their own UI fallback; one missing optional icon must not block activation. */
      optional: true,
      revision: revision
    };
    if(this.autoSync && !this.syncTimer){
      const self = this;
      this.syncTimer = setTimeout(function(){
        self.syncTimer = null;
        self.fullReady = self.installSources();
      }, 250);
    }
  },

  sourceVersion: function() {
    /* Version identity only; every downloaded byte is still verified by SHA-256. */
    const text = this.baseManifest.version + '|' + Object.keys(this.sources).sort().map(function(path){
      const entry = this.sources[path];
      return path + '@' + (entry.revision || '');
    }, this).join('|');
    let h1 = 0xdeadbeef ^ text.length, h2 = 0x41c6ce57 ^ text.length;
    for(let i = 0; i < text.length; i++){
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  },

  sourceManifest: function() {
    const assets = Object.assign({}, this.baseManifest.assets, this.sources);
    return {
      schema: 'wasteland-assets/v1',
      version: this.baseManifest.version + '-' + this.sourceVersion(),
      coreVersion: this.baseManifest.version,
      worldRevision: this.baseManifest.worldRevision || null,
      assets: assets
    };
  },

  suffix: function(path) {
    const entry = path && this.manifest.assets && this.manifest.assets[path];
    return entry && /^[0-9a-f]{64}$/.test(entry.sha256 || '') ? '?asset=' + entry.sha256 : '';
  },

  request: function(type, payload, worker) {
    return new Promise(function(resolve, reject) {
      if(!worker){ reject(new Error('No active asset worker')); return; }
      const channel = new MessageChannel();
      const timer = setTimeout(function(){ reject(new Error('Asset worker timeout')); }, 120000);
      channel.port1.onmessage = function(event){
        clearTimeout(timer);
        if(event.data && event.data.ok) resolve(event.data);
        else reject(new Error(event.data && event.data.error || 'Asset worker request failed'));
      };
      worker.postMessage(Object.assign({ type: type }, payload || {}), [channel.port2]);
    });
  },

  update: function(worker, complete, partial) {
    const self = this;
    const target = worker || navigator.serviceWorker.controller;
    if(!target) return Promise.resolve({ ok:false, offline:true });
    const manifest = complete ? this.sourceManifest() : this.baseManifest;
    return this.request('ASSET_UPDATE', { manifest:manifest, partial:!!partial }, target).then(function(result){
      if(result.manifest) self.manifest = result.manifest;
      return result;
    }).catch(function(error){
      return { ok:false, error:String(error && error.message || error), version:manifest.version };
    });
  },

  status: function() {
    if(!this.supported || !navigator.serviceWorker.controller) return Promise.resolve({ ok:false, offline:true });
    return this.request('ASSET_STATUS', {}, navigator.serviceWorker.controller);
  },

  register: function() {
    const self = this;
    if(location.protocol === 'file:') return Promise.resolve({ ok:true, mode:'file', version:this.manifest.version });
    if(!this.supported) return Promise.resolve({ ok:false, mode:'network-fallback' });
    return navigator.serviceWorker.register('./sw.js', { scope:'./' }).then(function(){
      return navigator.serviceWorker.ready;
    }).then(function(){
      /* 不在啟動時同步完整圖庫；首次使用的 PNG 由 sw.js 按需取得並驗證快取。 */
      return { ok:true, mode:'on-demand', version:self.manifest.version };
    }).catch(function(error){
      return { ok:false, error:String(error && error.message || error) };
    });
  },

  installSources: function() {
    const self = this;
    if(location.protocol === 'file:' || !this.supported) return Promise.resolve({ ok:true, mode:'file' });
    return navigator.serviceWorker.ready.then(function(registration){
      return self.update(registration.active, true, false);
    });
  },

  decodePaths: function(paths) {
    const self = this;
    const queue = Array.from(new Set((paths || []).filter(function(path){ return !!path; })));
    let cursor = 0;
    function next(){
      if(cursor >= queue.length) return Promise.resolve();
      const path = queue[cursor++];
      const img = new Image();
      img.src = path + self.suffix(path);
      const loaded = typeof img.decode === 'function' ? img.decode() : new Promise(function(resolve, reject){
        img.onload = resolve; img.onerror = reject;
      });
      return loaded.catch(function(){ return null; }).then(next);
    }
    const workers = [];
    for(let i = 0; i < Math.min(4, queue.length); i++) workers.push(next());
    return Promise.all(workers).then(function(){ return queue.length; });
  },

  decodeGroup: function(group) {
    const paths = [];
    const assets = this.manifest.assets || {};
    for(const path of Object.keys(assets)) if(assets[path].group === group) paths.push(path);
    return this.decodePaths(paths);
  }
};
window.AssetStore = AssetStore;
AssetStore.ready = AssetStore.register();
