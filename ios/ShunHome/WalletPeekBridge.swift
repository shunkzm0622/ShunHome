import Foundation

enum WalletPeekBridge {
    // Run only in the trusted Shun Home main document. Reads the SAME wallet
    // balances and formatting helpers used by the existing finance view.
    // No storage writes, data export, network calls or injected amounts.
    static let snapshotScript = #"""
    (() => {
      if (typeof wallets !== 'function' || typeof balances !== 'function' ||
          typeof db === 'undefined' || !Array.isArray(db.logs) ||
          typeof money !== 'function' || typeof masked !== 'boolean') return null;
      const list = wallets(), amounts = balances();
      if (!Array.isArray(list) || !Array.isArray(amounts) || amounts.length !== list.length ||
          !amounts.every(Number.isSafeInteger) || !Number.isSafeInteger(amounts.reduce((a,b)=>a+b,0))) return null;
      const hidden = masked === true;
      const format = n => hidden ? '••••••' : String(money(n));
      const logs = db.logs.map((log,id)=>({log,id})).sort((a,b)=>
        String(b.log.date || '').localeCompare(String(a.log.date || '')) || b.id-a.id);
      return JSON.stringify({
        total: format(amounts.reduce((a,b)=>a+b,0)),
        masked: hidden,
        demo: typeof demo !== 'undefined' && demo === true,
        accounts: list.map((wallet,i)=>({
          id: i, name: String(wallet.name || 'Ví').slice(0,100),
          amount: format(amounts[i]),
          color: Number.isSafeInteger(wallet.color) ? wallet.color : 0,
          entries: logs.filter(({log:l})=>(l.wallet ?? 0)===i ||
              (l.kind==='Chuyển' && l.to===i)).slice(0,2).map(({log:l,id})=>{
            const incoming = l.kind==='Thu' || (l.kind==='Chuyển' && l.to===i);
            const transfer = l.kind==='Chuyển';
            const sign = incoming ? '+' : '−';
            const date = String(l.date || '');
            const shownDate = typeof shortDate === 'function' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? shortDate(date) : date;
            return {id,title:String(l.name || (transfer?'Chuyển ví':l.kind) || 'Giao dịch').slice(0,120),
              detail:(transfer?'Chuyển ví':incoming?'Thu':'Chi')+' · '+shownDate,
              amount:hidden?'••••••': Number.isSafeInteger(l.value) ? sign+format(Math.abs(l.value)):'—',
              icon:transfer?'arrow.left.arrow.right':incoming?'arrow.down.left':'arrow.up.right'};
          })
        }))
      });
    })()
    """#

    // The existing Website stays unchanged. Offer a native entry alongside its
    // wallet list only when running inside this application's WebView.
    static let launcherScript = #"""
    (() => {
      if (location.origin !== 'https://shun-home-tai-0622.wisefjord32.chatgpt.site') return;
      const id = 'shunNativeWalletPeek';
      function attach() {
        const deck = document.querySelector('.walletSection .deck, main.financeScreen .deck');
        if (!deck || document.getElementById(id)) return;
        const button = document.createElement('button');
        button.id = id;
        button.type = 'button';
        button.className = 'glass';
        button.textContent = 'Xem ví dạng thẻ';
        button.setAttribute('aria-label','Xem ví dạng thẻ');
        button.style.cssText = 'display:flex;justify-content:center;align-items:center;width:100%;min-height:44px;margin:0 0 8px;';
        button.addEventListener('click', () => window.webkit.messageHandlers.shunWalletPeek.postMessage('open'));
        deck.before(button);
      }
      attach();
      new MutationObserver(attach).observe(document.body,{childList:true,subtree:true});
    })()
    """#
}
