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
  it.todo('rejects a double booking with 409')
})

describe('M3 · PATCH /api/bookings/:id', () => {
  it.todo('changes only the fields that were sent')
})
