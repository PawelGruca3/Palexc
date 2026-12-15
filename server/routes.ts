import { Hono } from 'hono'
import { getDb } from './db'
import { commitImport, previewImport } from './importer'
import {
  alerts,
  createActivity,
  createPayment,
  dashboard,
  deleteActivity,
  deleteCompany,
  deleteDeal,
  deleteDocument,
  deletePayment,
  deletePerson,
  deleteTask,
  exportCsv,
  exportDatabase,
  getCompany,
  getDeal,
  getPerson,
  getSettings,
  listActivities,
  listCompanies,
  listDeals,
  listDocuments,
  listPayments,
  listPeople,
  listTasks,
  listTemplates,
  reportsData,
  restoreDatabase,
  revenueReport,
  saveCompany,
  saveDeal,
  saveDocument,
  savePerson,
  saveTask,
  updatePayment,
  updateSettings,
  updateTemplate,
} from './store'
import {
  clearDemo,
  createMessage,
  deferMessage,
  getProfiles,
  home,
  importLeads,
  listMessagesFor,
  markReplied,
  markSent,
  queue,
  saveProfile,
  setVerifiedStudents,
  updateMessage,
} from './outreach'
import { fail, readBody } from './validate'

export function registerRoutes(app: Hono) {
  const db = () => getDb()

  app.get('/api/health', (c) => c.json({ ok: true }))
  app.get('/api/bootstrap', (c) =>
    c.json({ settings: getSettings(db()), alerts: alerts(db()), profiles: getProfiles(db()), outreachReady: queue(db(), 'both').length }),
  )
  app.patch('/api/settings', async (c) => c.json(updateSettings(db(), await readBody(c.req))))

  app.get('/api/home', (c) => c.json(home(db(), c.req.query('view') || 'both')))
  app.get('/api/profiles', (c) => c.json(getProfiles(db())))
  app.patch('/api/profiles/:owner', async (c) => c.json(saveProfile(db(), c.req.param('owner'), await readBody(c.req))))
  app.patch('/api/verified-students', async (c) => c.json({ verifiedStudents: setVerifiedStudents(db(), (await readBody(c.req)).value) }))
  app.get('/api/outreach', (c) => c.json(queue(db(), c.req.query('view') || 'both')))
  app.post('/api/outreach', async (c) => c.json(createMessage(db(), await readBody(c.req))))
  app.patch('/api/outreach/:id', async (c) => c.json(updateMessage(db(), c.req.param('id'), await readBody(c.req))))
  app.post('/api/outreach/:id/sent', async (c) => c.json(markSent(db(), c.req.param('id'), await readBody(c.req))))
  app.post('/api/outreach/:id/defer', async (c) => c.json(deferMessage(db(), c.req.param('id'), await readBody(c.req))))
  app.get('/api/people/:id/messages', (c) => c.json(listMessagesFor(db(), c.req.param('id'))))
  app.post('/api/people/:id/reply', async (c) => c.json(markReplied(db(), c.req.param('id'), await readBody(c.req))))
  app.post('/api/import/leads', async (c) => c.json(importLeads(db(), await readBody(c.req))))
  app.post('/api/demo/clear', (c) => c.json(clearDemo(db())))

  app.get('/api/companies', (c) => c.json(listCompanies(db())))
  app.post('/api/companies', async (c) => c.json(saveCompany(db(), null, await readBody(c.req))))
  app.get('/api/companies/:id', (c) => {
    const company = getCompany(db(), c.req.param('id'))
    if (!company) fail(404, 'Company not found.')
    return c.json({
      company,
      people: listPeople(db()).filter((person) => person.company_id === company.id),
      deals: listDeals(db()).filter((deal) => deal.company_id === company.id),
    })
  })
  app.patch('/api/companies/:id', async (c) => c.json(saveCompany(db(), c.req.param('id'), await readBody(c.req))))
  app.delete('/api/companies/:id', (c) => {
    deleteCompany(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/people', (c) => c.json(listPeople(db())))
  app.post('/api/people', async (c) => c.json(savePerson(db(), null, await readBody(c.req))))
  app.get('/api/people/:id', (c) => {
    const person = getPerson(db(), c.req.param('id'))
    if (!person) fail(404, 'Person not found.')
    return c.json({
      person,
      activities: listActivities(db()).filter((activity) => activity.person_id === person.id),
      tasks: listTasks(db()).filter((task) => task.person_id === person.id),
      deals: listDeals(db()).filter((deal) => deal.primary_contact_id === person.id),
    })
  })
  app.patch('/api/people/:id', async (c) => c.json(savePerson(db(), c.req.param('id'), await readBody(c.req))))
  app.delete('/api/people/:id', (c) => {
    deletePerson(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/deals', (c) => c.json(listDeals(db())))
  app.post('/api/deals', async (c) => c.json(saveDeal(db(), null, await readBody(c.req))))
  app.get('/api/deals/:id', (c) => {
    const deal = getDeal(db(), c.req.param('id'))
    if (!deal) fail(404, 'Deal not found.')
    return c.json({
      deal,
      payments: listPayments(db()).filter((payment) => payment.deal_id === deal.id),
      activities: listActivities(db()).filter((activity) => activity.deal_id === deal.id),
      documents: listDocuments(db()).filter((document) => document.deal_id === deal.id),
    })
  })
  app.patch('/api/deals/:id', async (c) => c.json(saveDeal(db(), c.req.param('id'), await readBody(c.req))))
  app.delete('/api/deals/:id', (c) => {
    deleteDeal(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/payments', (c) => c.json(listPayments(db())))
  app.post('/api/payments', async (c) => c.json(createPayment(db(), await readBody(c.req))))
  app.patch('/api/payments/:id', async (c) => c.json(updatePayment(db(), c.req.param('id'), await readBody(c.req))))
  app.delete('/api/payments/:id', (c) => {
    deletePayment(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/activities', (c) => c.json(listActivities(db())))
  app.post('/api/activities', async (c) => c.json(createActivity(db(), await readBody(c.req))))
  app.delete('/api/activities/:id', (c) => {
    deleteActivity(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/tasks', (c) => c.json(listTasks(db())))
  app.post('/api/tasks', async (c) => c.json(saveTask(db(), null, await readBody(c.req))))
  app.patch('/api/tasks/:id', async (c) => c.json(saveTask(db(), c.req.param('id'), await readBody(c.req))))
  app.delete('/api/tasks/:id', (c) => {
    deleteTask(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/documents', (c) => c.json(listDocuments(db())))
  app.post('/api/documents', async (c) => c.json(saveDocument(db(), await readBody(c.req))))
  app.delete('/api/documents/:id', (c) => {
    deleteDocument(db(), c.req.param('id'))
    return c.json({ ok: true })
  })

  app.get('/api/templates', (c) => c.json(listTemplates(db())))
  app.patch('/api/templates/:id', async (c) => c.json(updateTemplate(db(), c.req.param('id'), await readBody(c.req))))

  app.get('/api/dashboard', (c) => c.json(dashboard(db(), c.req.query('view'))))
  app.get('/api/revenue', (c) => c.json(revenueReport(db())))
  app.get('/api/reports', (c) => c.json(reportsData(db())))

  app.post('/api/import/preview', async (c) => c.json(previewImport(await readBody(c.req))))
  app.post('/api/import/commit', async (c) => c.json(commitImport(db(), await readBody(c.req))))

  app.get('/api/export/json', (c) => {
    c.header('Content-Disposition', 'attachment; filename="palecx-backup.json"')
    return c.json(exportDatabase(db()))
  })
  app.get('/api/export/csv', (c) => {
    const file = exportCsv(db(), c.req.query('entity') || '')
    c.header('Content-Type', 'text/csv; charset=utf-8')
    c.header('Content-Disposition', `attachment; filename="${file.filename}"`)
    return c.body(file.body)
  })
  app.post('/api/restore', async (c) => {
    restoreDatabase(db(), await readBody(c.req))
    return c.json({ ok: true })
  })
}
