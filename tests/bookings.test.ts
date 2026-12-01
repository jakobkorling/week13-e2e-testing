// MEDIUM · Bookings API · Tasks M1, M2, M3
import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../src/app'
import { BookingSchema } from '../src/bookings'

let app: ReturnType<typeof createApp>
beforeEach(() => {
  app = createApp()
})

describe('M1 · POST /api/bookings', () => {
  const booking = {
    guestName: 'Karlsson',
    partySize: 4,
    date: '2026-12-25',
    time: '19:00',
    tableId: 3
  }

  it('creates a CONFIRMED booking', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send(booking)

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      ...booking,
      id: 4,
      status: 'CONFIRMED'
    })
    expect(() => BookingSchema.parse(res.body)).not.toThrow()
  })

  it.each([
    [0, 400],
    [1, 201],
    [8, 201],
    [9, 400]
  ])('partySize %i returns %i', async (partySize, expected) => {
    const res = await request(app)
      .post('/api/bookings')
      .send({ ...booking, partySize })

    expect(res.status).toBe(expected)

    if (expected === 201) {
      expect(res.body.partySize).toBe(partySize)
      expect(res.body.status).toBe('CONFIRMED')
    } else {
      expect(res.body.issues).toHaveProperty('partySize')
    }
  })

  it.each([
    [0, 400],
    [1, 201],
    [5, 201],
    [6, 400]
  ])('tableId %i returns %i', async (tableId, expected) => {
    const res = await request(app)
      .post('/api/bookings')
      .send({ ...booking, tableId })

    expect(res.status).toBe(expected)

    if (expected === 201) {
      expect(res.body.tableId).toBe(tableId)
      expect(res.body.status).toBe('CONFIRMED')
    } else {
      expect(res.body.issues).toHaveProperty('tableId')
    }
  })

  it.each([
    ['impossible date', { date: '2026-13-40' }, 'date'],
    ['wrong date format', { date: '24/12/2026' }, 'date'],
    ['invalid time', { time: '18:00' }, 'time']
  ])('rejects %s with 400', async (_, changes, field) => {
    const res = await request(app)
      .post('/api/bookings')
      .send({ ...booking, ...changes })

    expect(res.status).toBe(400)
    expect(res.body.issues).toHaveProperty(field)
  })

  it('filters bookings by date', async () => {
    const res = await request(app)
      .get('/api/bookings')
      .query({ date: '2026-12-24' })

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body.every((booking: { date: string }) =>
      booking.date === '2026-12-24'
    )).toBe(true)
  })
})

describe('M2 · double bookings and cancelling', () => {
  const booking = {
    guestName: 'Karlsson',
    partySize: 4,
    date: '2026-12-24',
    time: '19:00',
    tableId: 2
  }

  it('rejects a double booking with 409', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send(booking)

    expect(res.status).toBe(409)
    expect(res.body).toHaveProperty('error')
  })

  it('allows booking the same table at a different time', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send({ ...booking, time: '21:00' })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      ...booking,
      time: '21:00',
      id: 4,
      status: 'CONFIRMED'
    })
  })

  it('allows booking a cancelled slot', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send({
        ...booking,
        date: '2026-12-31',
        time: '21:00',
        tableId: 5
      })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      ...booking,
      date: '2026-12-31',
      time: '21:00',
      tableId: 5,
      id: 4,
      status: 'CONFIRMED'
    })
  })

  it('allows a new booking after cancelling an existing booking', async () => {
    const cancelled = await request(app)
      .post('/api/bookings/1/cancel')

    expect(cancelled.status).toBe(200)
    expect(cancelled.body.status).toBe('CANCELLED')

    const res = await request(app)
      .post('/api/bookings')
      .send(booking)

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      ...booking,
      id: 4,
      status: 'CONFIRMED'
    })
  })

  it('rejects cancelling the same booking twice', async () => {
    const first = await request(app)
      .post('/api/bookings/1/cancel')

    expect(first.status).toBe(200)
    expect(first.body.status).toBe('CANCELLED')

    const second = await request(app)
      .post('/api/bookings/1/cancel')

    expect(second.status).toBe(409)
    expect(second.body).toHaveProperty('error')
  })

  it('returns 404 when cancelling an unknown booking', async () => {
    const res = await request(app)
      .post('/api/bookings/99/cancel')

    expect(res.status).toBe(404)
    expect(res.body).toHaveProperty('error')
  })
})

describe('M3 · PATCH /api/bookings/:id', () => {
  const originalBooking = {
    id: 1,
    guestName: 'Andersson',
    partySize: 4,
    date: '2026-12-24',
    time: '19:00',
    tableId: 2,
    status: 'CONFIRMED'
  }

  it('changes only the fields that were sent', async () => {
    const res = await request(app)
      .patch('/api/bookings/1')
      .send({ partySize: 6 })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      ...originalBooking,
      partySize: 6
    })

    const saved = await request(app)
      .get('/api/bookings/1')

    expect(saved.status).toBe(200)
    expect(saved.body).toEqual(res.body)
  })

  it('rejects moving into an occupied slot', async () => {
    const res = await request(app)
      .patch('/api/bookings/1')
      .send({ tableId: 1, time: '17:00' })

    expect(res.status).toBe(409)
    expect(res.body).toHaveProperty('error')

    const saved = await request(app)
      .get('/api/bookings/1')

    expect(saved.status).toBe(200)
    expect(saved.body).toEqual(originalBooking)
  })

  it('does not conflict with its own booking', async () => {
    const res = await request(app)
      .patch('/api/bookings/1')
      .send({ partySize: 5 })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      ...originalBooking,
      partySize: 5
    })
  })

  it('rejects an empty body with 400', async () => {
    const res = await request(app)
      .patch('/api/bookings/1')
      .send({})

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Nothing to update' })
  })

  it('rejects an invalid party size with 400', async () => {
    const res = await request(app)
      .patch('/api/bookings/1')
      .send({ partySize: 20 })

    expect(res.status).toBe(400)
    expect(res.body.issues).toHaveProperty('partySize')
  })

  it('ignores changes to guestName', async () => {
    const res = await request(app)
      .patch('/api/bookings/1')
      .send({
        guestName: 'Karlsson',
        partySize: 6
      })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      ...originalBooking,
      partySize: 6
    })
  })

  it('rejects changes to a cancelled booking', async () => {
    const res = await request(app)
      .patch('/api/bookings/3')
      .send({ partySize: 4 })

    expect(res.status).toBe(409)
    expect(res.body).toHaveProperty('error')
  })

  it('returns 404 for an unknown booking', async () => {
    const res = await request(app)
      .patch('/api/bookings/99')
      .send({ partySize: 4 })

    expect(res.status).toBe(404)
    expect(res.body).toHaveProperty('error')
  })
})