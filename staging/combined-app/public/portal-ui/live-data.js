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
  const acceptGoogleRedirectToken = () => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const redirectedToken = fragment.get('stageway_token')
    if (!redirectedToken) return
    sessionStorage.setItem('littx_token', redirectedToken)
    localStorage.setItem('littx_token', redirectedToken)
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }
  acceptGoogleRedirectToken()
  const token = () => sessionStorage.getItem('littx_token') || localStorage.getItem('littx_token') || ''
  const headers = () => token() ? { 'x-auth-token': token() } : {}
  const live = { events: [], profile: null }
  const loginUrl = () => portal === 'admin' ? '/admin' : portal === 'pr' ? '/pr' : '/organiser'

  // The supplied files ship with visual sample arrays. Never render them: live data
  // replaces them after authorization, and every untouched view stays empty instead.
  function clearSampleData() {
    C.nav.forEach(([, group]) => group.forEach(([, screen]) => {
      if (!screen || typeof screen !== 'object') return
      if (Array.isArray(screen.r)) screen.r = []
      if (Array.isArray(screen.s)) screen.s = []
      if (Array.isArray(screen.n)) screen.n = []
    }))
  }

  const screen = (group, page) => C.nav?.[group]?.[1]?.[page]?.[1]
  const setRows = (group, page, rows) => {
    const target = screen(group, page)
    if (target) target.r = rows
  }
  const setForm = (group, page, fields) => {
    const target = screen(group, page)
    if (target) target.f = fields
  }
  const noValue = value => value === undefined || value === null || value === '' ? '—' : String(value)
  const realStatus = value => status(value || 'active')

  function showLoading(message = 'Connecting to live Stageway data…') {
    const target = document.querySelector('#view')
    if (target) target.innerHTML = `<h1>Stageway</h1><p class="mut">${message}</p>`
  }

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
    const data = await response.json().catch(() => ({}))
    const authMessage = String(data.message || '')
    const sessionIsInvalid = /session (?:has ended|expired|invalid|is missing)|cookie session is missing|cookie authentication is disabled|access denied: invalid admin credentials/i.test(authMessage)
    if (response.status === 401 && retry && sessionIsInvalid) {
      window.location.replace(loginUrl())
      throw new Error('Your session has ended. Please sign in again.')
    }
    if (!response.ok || !data.success) throw new Error(data.message || `Live data is unavailable (${response.status}).`)
    return data
  }

  async function write(url, body, method = 'POST') {
    const response = await fetch(url, {
      method,
      headers: { ...headers(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body)
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.success) throw new Error(data.message || 'The change could not be saved.')
    return data
  }

  function adminData(overview, sales, reconciliation, refunds, approvals, companies, partners) {
    const dashboard = C.nav[0][1][0][1]
    dashboard.s = [
      ['Events', overview.events.total],
      ['Organizer companies', overview.accounts.organizerCompanies],
      ['Confirmed orders', overview.sales.confirmedOrders],
      ['Gross confirmed', overview.sales.verifiedRevenue, '₹']
    ]
    dashboard.r = overview.byEvent.map(event => [event.companyId || 'Stageway', event.name, String(event.ticketsIssued), money(event.verifiedRevenue, event.verifiedRevenueCurrency), '—', money(event.verifiedRevenue, event.verifiedRevenueCurrency), status(event.status)])
    const eventRows = overview.byEvent.map(event => [event.name, money(event.verifiedRevenue, event.verifiedRevenueCurrency), String(event.remainingInventory ?? '—'), String(event.admissions), status(event.status)])
    setRows(2, 0, eventRows)
    const rows = (sales.sales || []).map(sale => [sale.orderId || '—', sale.name || sale.attendee || '—', sale.event || sale.eventName || '—', sale.ticketType || '—', money(sale.customerTotal ?? sale.amount, sale.currency), status(sale.status), date(sale.createdAt), '—'])
    setRows(1, 0, rows)
    setRows(1, 1, rows.map(row => [row[0], row[1], row[2], row[3], row[4], row[5], row[6], '—']))
    const customers = new Map()
    ;(sales.sales || []).forEach(sale => {
      const key = sale.email || sale.name || sale.attendee || sale.orderId
      const current = customers.get(key) || { name: sale.name || sale.attendee || '—', email: sale.email || '—', phone: sale.phone || '—', orders: 0, total: 0, last: sale.createdAt, source: sale.source || sale.paymentMethod || '—' }
      current.orders += 1
      current.total += Number(sale.customerTotal ?? sale.amount ?? 0)
      if (new Date(sale.createdAt || 0) > new Date(current.last || 0)) current.last = sale.createdAt
      customers.set(key, current)
    })
    setRows(1, 2, [...customers.values()].map(customer => [customer.name, customer.email, customer.phone, String(customer.orders), money(customer.total), date(customer.last), customer.source]))
    setRows(1, 3, (refunds.requests || []).map(item => [item.orderId || '—', item.name || item.email || '—', item.event || '—', money(item.amount, item.currency), 'requested', date(item.requestedAt)]))
    setRows(1, 4, (sales.sales || []).map(sale => [sale.name || sale.attendee || '—', sale.ticketType || '—', String(sale.quantity || 1), money(sale.customerTotal ?? sale.amount, sale.currency), realStatus(sale.dashboardVisibility || sale.status)]))
    setRows(0, 2, (reconciliation.findings || []).map(item => [item.code || '—', Array.isArray(item.orderReferences) ? item.orderReferences.join(', ') : noValue(item.orderReferences), item.eventName || item.eventId || '—', item.detail || item.message || '—', 'open']))
    setRows(0, 3, [
      ...overview.byEvent.map(event => ['Event', event.name, `${event.ticketsIssued || 0} tickets · ${money(event.verifiedRevenue, event.verifiedRevenueCurrency)}`, event.companyId || 'Stageway']),
      ...rows.map(row => ['Order', row[0], `${row[1]} · ${row[2]}`, 'Stageway'])
    ])
    setRows(2, 1, overview.byEvent.flatMap(event => (event.recentScans || event.scans || []).map(scan => [date(scan.scannedAt || scan.createdAt), scan.ticketId || '—', scan.name || scan.attendee || '—', event.name, scan.scanner || scan.gate || '—', realStatus(scan.status || scan.result)])))
    setRows(2, 2, (approvals.pending || []).map(item => [item.name || item.email || '—', item.ticketType || '—', money(item.amount, item.currency), date(item.createdAt), 'pending approval', item.orderId || '—']))
    setRows(2, 3, (sales.sales || []).filter(sale => sale.ticketId).map(sale => [sale.ticketId, sale.name || sale.attendee || '—', sale.event || sale.eventName || '—', sale.ticketType || '—', realStatus(sale.status), sale.prName || 'Stageway', sale.source || '—', date(sale.createdAt)]))
    setRows(3, 0, (companies.companies || []).map(company => [company.name || company.companyId, realStatus(company.status), String(company.stats?.eventCount || 0), String(company.stats?.ticketCount || 0), money(company.stats?.grossRevenue), String(company.stats?.activePRs || 0), company.companyId]))
    setRows(3, 2, (partners.accounts || []).map(item => [item.principalId, item.role, item.companyId || '—', realStatus(item.accountStatus), String(item.effectiveEventIds?.length || 0), item.assignmentMode || '—', '—']))
  }

  function prData(events, sales) {
    const confirmed = sales.filter(sale => ['paid', 'ticket_generated', 'emailed', 'scanned'].includes(String(sale.status || '').toLowerCase()))
    const revenue = confirmed.reduce((sum, sale) => sum + Number(sale.customerTotal ?? sale.amount ?? 0), 0)
    const rows = sales.map(sale => [date(sale.createdAt), sale.name || sale.attendee || '—', `${sale.ticketType || 'Pass'} at ${sale.event || sale.eventName || '—'}`, money(sale.customerTotal ?? sale.amount, sale.currency), sale.paymentMethod || '—', status(sale.status), sale.ticketId || '—', '—'])
    const dashboard = C.nav[0][1][0][1]
    dashboard.s = [['Revenue', revenue, '₹'], ['Passes sold', confirmed.reduce((sum, sale) => sum + Number(sale.quantity || 1), 0)], ['Cash to collect', sales.filter(sale => /cash|pending/i.test(`${sale.paymentMethod} ${sale.status}`)).reduce((sum, sale) => sum + Number(sale.customerTotal ?? sale.amount ?? 0), 0), '₹'], ['Events', events.length]]
    dashboard.r = rows
    setRows(1, 0, events.map(event => [event.name, date(event.startsAt || event.date), String(event.ticketCategories?.reduce((sum, tier) => sum + Number(tier.remainingInventory ?? 0), 0) || 0), status(event.status)]))
    setRows(1, 1, rows)
    const eventOptions = events.map(event => event.eventId || event.id || event.slug || event.name).filter(Boolean).join('|') || 'No assigned events'
    const tiers = events.flatMap(event => event.ticketCategories || []).map(tier => tier.ticketCategoryId || tier.id || tier.name).filter(Boolean).join('|') || 'No available tiers'
    setForm(0, 1, ['Attendee name', 'Phone number', 'Attendee email', `Assigned event:${eventOptions}`, `Pass category:${tiers}`, 'Quantity', 'Issuance method:Direct PR pass|Cash pending|Razorpay online'])
  }

  function organizerData(payload, payouts, partners, profile) {
    const events = payload.events || []
    const total = events.reduce((sum, event) => sum + Number(event.sales?.verifiedRevenue || 0), 0)
    const tickets = events.reduce((sum, event) => sum + Number(event.sales?.ticketsIssued || 0), 0)
    const admissions = events.reduce((sum, event) => sum + Number(event.scans?.admissions || 0), 0)
    const allOrders = events.flatMap(event => (event.orders || []).map(order => ({ ...order, eventName: event.name })))
    const overview = C.nav[0][1][0][1]
    overview.s = [['Revenue', total, '₹'], ['Tickets sold', tickets], ['Live events', events.filter(event => event.status === 'published').length], ['Check-ins today', admissions]]
    overview.r = allOrders.map(order => [order.orderId || '—', order.eventName, order.ticketType || '—', order.channel || '—', String(order.quantity || 1), money(order.amount, order.currency), date(order.createdAt)])
    setRows(1, 0, events.map(event => [event.name, date(event.startsAt), String(event.sales?.ticketsIssued || 0), money(event.sales?.verifiedRevenue, event.sales?.verifiedRevenueCurrency), status(event.status)]))
    setRows(1, 1, events.flatMap(event => (event.ticketCategories || []).map(tier => [tier.name, money(tier.price, tier.currency), String(tier.totalInventory ?? '—'), String(tier.groupSize || 1), status(tier.status)])))
    setRows(2, 0, allOrders.map(order => [order.orderId || order.ticketId || '—', order.eventName, order.ticketType || '—', status(order.status), order.channel || '—', String(order.admissions || order.quantity || 1), money(order.amount, order.currency), String(order.scannedAdmissions || 0), date(order.createdAt)]))
    setRows(2, 1, (payouts.payouts?.settlementHistory || []).map(item => [item.settlementId || item.reference || '—', money(item.amount, item.currency || payouts.payouts?.currency), realStatus(item.status), date(item.createdAt || item.settledAt)]))
    setRows(3, 0, events.flatMap(event => (event.scans?.recent || []).map(scan => [date(scan.scannedAt || scan.createdAt), scan.ticketId || '—', scan.name || scan.attendee || '—', event.name, realStatus(scan.status || scan.result)])))
    setRows(4, 0, (partners.partners || []).map(item => [item.displayName || item.userId, item.accessType === 'all' ? 'All events' : item.assignedEvents?.map(event => event.name).join(', ') || 'No events', String(item.ticketsSold || 0), money(item.totalRevenue), item.active ? 'active' : 'suspended', item.userId]))
    setRows(4, 1, [])
    const currentProfile = screen(4, 2)
    if (currentProfile) {
      currentProfile.t = 'list'
      currentProfile.c = ['Contact', 'Organisation', 'Verified email', 'Company ID', 'Status']
      currentProfile.k = 4
      currentProfile.r = [[profile.profile?.displayName || '—', profile.profile?.organizationName || '—', profile.profile?.verifiedEmail || '—', profile.profile?.companyId || '—', profile.profile?.emailVerified ? 'verified' : 'email not verified']]
      delete currentProfile.f
    }
    const eventOptions = events.map(event => event.eventId || event.id || event.slug || event.name).filter(Boolean).join('|') || 'No live events'
    setForm(1, 1, [`Event:${eventOptions}`, 'Tier name', 'Price', 'Total capacity', 'Admissions / QR', 'Status:Active|Paused'])
    setForm(4, 0, ['PR ID / username', 'Password', 'Partner display name', 'PR access type:All events|Specific event', `Assigned event:${eventOptions}`])
  }

  async function refresh(announce = true) {
    if (portal === 'admin') {
      const [overview, sales, reconciliation, refunds, approvals, companies, partners] = await Promise.all([
        request('/api/master/overview'), request('/api/admin/sales'), request('/api/admin/reconciliation'), request('/api/admin/refund-requests'), request('/api/admin/pr-approvals'), request('/api/master/companies'), request('/api/master/partner-access-report')
      ])
      adminData(overview, sales, reconciliation, refunds, approvals, companies, partners)
    } else if (portal === 'pr') {
      const [eventData, saleData] = await Promise.all([request('/api/pr/events'), request('/api/pr/sales')])
      live.events = eventData.events || []
      prData(live.events, saleData.sales || [])
    } else {
      const [overview, payouts, partners, profile] = await Promise.all([
        request('/api/organizer/overview'), request('/api/organizer/payouts'), request('/api/organizer/pr-partners'), request('/api/organizer/profile')
      ])
      live.events = overview.events || []
      live.profile = profile.profile || null
      organizerData(overview, payouts, partners, profile)
    }
    view()
    if (announce && typeof toast === 'function') toast('Live Stageway data connected')
  }

  if (!token()) {
    window.location.replace(loginUrl())
    return
  }
  clearSampleData()
  showLoading()
  refresh().catch(error => { showLoading(error.message || 'Live data could not be loaded.'); if (typeof toast === 'function') toast(error.message || 'Live data could not be loaded.') })

  const activeRoute = () => {
    const active = document.querySelector('nav button.on')
    return active ? [Number(active.dataset.g), Number(active.dataset.p)] : [0, 0]
  }
  const formValue = label => {
    const fields = [...document.querySelectorAll('#view label')]
    const field = fields.find(item => item.firstChild?.textContent?.trim() === label)
    return field?.querySelector('input,select')?.value?.trim() || ''
  }
  const eventFor = reference => live.events.find(event => [event.eventId, event.id, event.slug, event.name].map(String).includes(String(reference)))

  // The templates retain their exact generic form markup. Capture its submit buttons
  // and send each supported operation to the existing authenticated API instead of
  // displaying a fake success message.
  document.addEventListener('click', event => {
    const button = event.target.closest('#view .btn[data-say]')
    if (!button) return
    const [group, page] = activeRoute()
    const run = async () => {
      if (portal === 'pr' && group === 0 && page === 1) {
        const method = formValue('Issuance method')
        const payload = {
          name: formValue('Attendee name'), phone: formValue('Phone number'), email: formValue('Attendee email'),
          eventId: formValue('Assigned event'), ticketCategoryId: formValue('Pass category'), quantity: Number(formValue('Quantity') || 1)
        }
        if (method === 'Razorpay online') throw new Error('Online payment must start in the Stageway customer checkout so the buyer can securely authorise payment.')
        await write(method === 'Cash pending' ? '/api/pr/cash-request' : '/api/pr/generate-ticket', { ...payload, paymentMethod: method === 'Cash pending' ? 'cash' : 'direct_pr' })
        toast(method === 'Cash pending' ? 'Cash sale submitted for approval' : 'Ticket issued successfully')
      } else if (portal === 'organizer' && group === 1 && page === 2) {
        const start = formValue('Date')
        await write('/api/admin/events', { name: formValue('Event name'), venue: formValue('Venue'), city: formValue('City'), startsAt: start || null, ticketCategories: [] })
        toast('Event created as a draft')
      } else if (portal === 'organizer' && group === 1 && page === 1) {
        const eventRef = formValue('Event')
        const selected = eventFor(eventRef)
        if (!selected) throw new Error('Choose one of your live events.')
        const ticketCategories = [...(selected.ticketCategories || []), {
          name: formValue('Tier name'), price: Number(formValue('Price') || 0), totalInventory: Number(formValue('Total capacity') || 0), groupSize: Number(formValue('Admissions / QR') || 1), status: formValue('Status').toLowerCase()
        }]
        await write(`/api/admin/events/${encodeURIComponent(selected.eventId || selected.id || selected.slug)}`, { ticketCategories }, 'PATCH')
        toast('Ticket tier saved')
      } else if (portal === 'organizer' && group === 2 && page === 1) {
        await write('/api/organizer/payouts', {
          accountHolder: live.profile?.displayName || '', bankName: formValue('Bank name'), accountNumber: formValue('Account number'), ifscCode: formValue('IFSC code')
        }, 'PATCH')
        toast('Payout details saved')
      } else if (portal === 'organizer' && group === 4 && page === 0) {
        const accessType = formValue('PR access type') === 'All events' ? 'all' : 'single'
        await write('/api/organizer/pr-partners', {
          username: formValue('PR ID / username'), password: formValue('Password'), displayName: formValue('Partner display name'), accessType, eventId: formValue('Assigned event')
        })
        toast('PR partner created')
      } else return
      await refresh(false)
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    run().catch(error => toast(error.message || 'The change could not be saved.'))
  }, true)
  document.addEventListener('click', event => {
    if (event.target.closest('nav button')) window.setTimeout(() => refresh(false).catch(() => {}), 0)
  }, true)
  window.setInterval(() => refresh(false).catch(() => {}), 30000)
})()
