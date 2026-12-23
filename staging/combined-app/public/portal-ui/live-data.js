/* Keeps the supplied portal HTML intact while replacing its sample arrays with live, authorized Stageway data. */
(function () {
  const path = window.location.pathname
  const portal = path.startsWith('/admin') ? 'admin' : path.startsWith('/pr') ? 'pr' : 'organizer'
  const money = (value, currency) => `${currency || 'INR'} ${Number(value || 0).toLocaleString('en-IN')}`
  const date = value => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—'
  const status = value => String(value || 'unknown').replaceAll('_', ' ')
  const session = () => {
    try { return JSON.parse(sessionStorage.getItem('littx_user') || localStorage.getItem('littx_user') || '{}') } catch { return {} }
  }
  const token = () => sessionStorage.getItem('littx_token') || localStorage.getItem('littx_token') || ''
  const headers = () => token() ? { 'x-auth-token': token() } : {}

  const storeSession = data => {
    const next = { ...(data.user || {}), token: data.token }
    sessionStorage.setItem('littx_token', data.token)
    localStorage.setItem('littx_token', data.token)
    sessionStorage.setItem('littx_user', JSON.stringify(next))
    localStorage.setItem('littx_user', JSON.stringify(next))
  }

  async function signIn() {
    if (portal === 'admin') {
      const password = window.prompt('Enter Master Access Key')
      if (!password) throw new Error('A Master Access Key is required to load live data.')
      const response = await fetch('/api/portal-auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ portal: 'admin', password }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success || !data.token) throw new Error(data.message || 'The Master Access Key was rejected.')
      storeSession(data)
      return
    }
    const username = window.prompt(portal === 'pr' ? 'Enter PR username or email' : 'Enter organizer email or account ID')
    if (!username) throw new Error('Sign-in is required to load live data.')
    const password = window.prompt('Enter password')
    if (!password) throw new Error('Sign-in is required to load live data.')
    const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ username, password }) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.success || !data.token) throw new Error(data.message || 'The supplied credentials were rejected.')
    storeSession(data)
  }

  async function request(url, retry = true) {
    const response = await fetch(url, { headers: headers(), credentials: 'include', cache: 'no-store' })
    if (response.status === 401 && retry) {
      await signIn()
      return request(url, false)
    }
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.success) throw new Error(data.message || `Live data is unavailable (${response.status}).`)
    return data
  }

  function adminData(overview, sales) {
    const dashboard = C.nav[0][1][0][1]
    dashboard.s = [
      ['Events', overview.events.total],
      ['Organizer companies', overview.accounts.organizerCompanies],
      ['Confirmed orders', overview.sales.confirmedOrders],
      ['Gross confirmed', overview.sales.verifiedRevenue, '₹']
    ]
    dashboard.r = overview.byEvent.map(event => [event.companyId || 'Stageway', event.name, String(event.ticketsIssued), money(event.verifiedRevenue, event.verifiedRevenueCurrency), '—', money(event.verifiedRevenue, event.verifiedRevenueCurrency), status(event.status)])
    const eventRows = overview.byEvent.map(event => [event.name, money(event.verifiedRevenue, event.verifiedRevenueCurrency), String(event.remainingInventory ?? '—'), String(event.admissions), status(event.status)])
    C.nav[2][1][0][1].r = eventRows
    const rows = (sales.sales || []).map(sale => [sale.orderId || '—', sale.name || sale.attendee || '—', sale.event || sale.eventName || '—', sale.ticketType || '—', money(sale.customerTotal ?? sale.amount, sale.currency), status(sale.status), date(sale.createdAt), '—'])
    C.nav[1][1][0][1].r = rows
    C.nav[1][1][1][1].r = rows.map(row => [row[0], row[1], row[2], row[3], row[4], row[5], row[6], '—'])
  }

  function prData(events, sales) {
    const confirmed = sales.filter(sale => ['paid', 'ticket_generated', 'emailed', 'scanned'].includes(String(sale.status || '').toLowerCase()))
    const revenue = confirmed.reduce((sum, sale) => sum + Number(sale.customerTotal ?? sale.amount ?? 0), 0)
    const rows = sales.map(sale => [date(sale.createdAt), sale.name || sale.attendee || '—', `${sale.ticketType || 'Pass'} at ${sale.event || sale.eventName || '—'}`, money(sale.customerTotal ?? sale.amount, sale.currency), sale.paymentMethod || '—', status(sale.status), sale.ticketId || '—', '—'])
    const dashboard = C.nav[0][1][0][1]
    dashboard.s = [['Revenue', revenue, '₹'], ['Passes sold', confirmed.reduce((sum, sale) => sum + Number(sale.quantity || 1), 0)], ['Cash to collect', sales.filter(sale => /cash|pending/i.test(`${sale.paymentMethod} ${sale.status}`)).reduce((sum, sale) => sum + Number(sale.customerTotal ?? sale.amount ?? 0), 0), '₹'], ['Events', events.length]]
    dashboard.r = rows
    C.nav[1][1][0][1].r = events.map(event => [event.name, date(event.startsAt || event.date), String(event.ticketCategories?.reduce((sum, tier) => sum + Number(tier.remainingInventory ?? 0), 0) || 0), status(event.status)])
    C.nav[1][1][1][1].r = rows
  }

  function organizerData(payload) {
    const events = payload.events || []
    const total = events.reduce((sum, event) => sum + Number(event.sales?.verifiedRevenue || 0), 0)
    const tickets = events.reduce((sum, event) => sum + Number(event.sales?.ticketsIssued || 0), 0)
    const admissions = events.reduce((sum, event) => sum + Number(event.scans?.admissions || 0), 0)
    const allOrders = events.flatMap(event => (event.orders || []).map(order => ({ ...order, eventName: event.name })))
    const overview = C.nav[0][1][0][1]
    overview.s = [['Revenue', total, '₹'], ['Tickets sold', tickets], ['Live events', events.filter(event => event.status === 'published').length], ['Check-ins today', admissions]]
    overview.r = allOrders.map(order => [order.orderId || '—', order.eventName, order.ticketType || '—', order.channel || '—', String(order.quantity || 1), money(order.amount, order.currency), date(order.createdAt)])
    C.nav[1][1][0][1].r = events.map(event => [event.name, date(event.startsAt), String(event.sales?.ticketsIssued || 0), money(event.sales?.verifiedRevenue, event.sales?.verifiedRevenueCurrency), status(event.status)])
    C.nav[1][1][1][1].r = events.flatMap(event => (event.ticketCategories || []).map(tier => [tier.name, money(tier.price, tier.currency), String(tier.totalInventory ?? '—'), String(tier.groupSize || 1), status(tier.status)]))
    C.nav[2][1][0][1].r = allOrders.map(order => [order.orderId || order.ticketId || '—', order.eventName, order.ticketType || '—', status(order.status), order.channel || '—', String(order.admissions || order.quantity || 1), money(order.amount, order.currency), String(order.scannedAdmissions || 0), date(order.createdAt)])
  }

  async function refresh() {
    if (portal === 'admin') {
      const [overview, sales] = await Promise.all([request('/api/master/overview'), request('/api/admin/sales')])
      adminData(overview, sales)
    } else if (portal === 'pr') {
      const [eventData, saleData] = await Promise.all([request('/api/pr/events'), request('/api/pr/sales')])
      prData(eventData.events || [], saleData.sales || [])
    } else {
      organizerData(await request('/api/organizer/overview'))
    }
    view()
    if (typeof toast === 'function') toast('Live Stageway data connected')
  }

  refresh().catch(error => { if (typeof toast === 'function') toast(error.message || 'Live data could not be loaded.') })
  window.setInterval(() => refresh().catch(() => {}), 30000)
})()
