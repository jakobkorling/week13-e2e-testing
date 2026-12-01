// EASY · Menu API · Tasks E1, E2, E3
import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { z } from 'zod'
import { createApp } from '../src/app'
import { DishSchema } from '../src/menu'

let app: ReturnType<typeof createApp>
beforeEach(() => {
  app = createApp()
})

describe('E1 · GET /api/menu', () => {
  // Example to get you started
  it('returns all four dishes in the promised shape', async () => {
    const res = await request(app).get('/api/menu')

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(4)
    expect(() => z.array(DishSchema).parse(res.body)).not.toThrow()
  })

  it('returns one dish by id', async () => {
    const res = await request(app).get('/api/menu/4')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      id: 4,
      name: 'Cloudberry Parfait',
      price: 125,
      category: 'DESSERT',
      vegetarian: true
    })
  })

  it.each(['99', 'abc', '0'])(
    'returns 404 for invalid id %s',
    async (id) => {
      const res = await request(app).get(`/api/menu/${id}`)

      expect(res.status).toBe(404)
      expect(res.body).toHaveProperty('error')
    }
  )
})

describe('E2 · POST /api/menu', () => {
  const newDish = {
    name: 'Pasta Carbonara',
    price: 210,
    category: 'MAIN'
  }

  it('creates a dish and returns 201', async () => {
    const res = await request(app)
      .post('/api/menu')
      .send(newDish)

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      ...newDish,
      id: 5,
      vegetarian: false
    })
  })

  it('returns five dishes after adding a new dish', async () => {
    const created = await request(app)
      .post('/api/menu')
      .send(newDish)

    const res = await request(app).get('/api/menu')

    expect(created.status).toBe(201)
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(5)
    expect(res.body).toContainEqual(created.body)
  })

  it.each([
    ['negative price', { price: -10 }, 'price'],
    ['price as text', { price: '210' }, 'price'],
    ['decimal price', { price: 210.5 }, 'price'],
    ['invalid category', { category: 'SNACK' }, 'category'],
    ['empty name', { name: '   ' }, 'name']
  ])('rejects %s with 400', async (_, changes, field) => {
    const res = await request(app)
      .post('/api/menu')
      .send({ ...newDish, ...changes })

    expect(res.status).toBe(400)
    expect(res.body.issues).toHaveProperty(field)
  })
})

describe('E3 · GET /api/menu with filters', () => {
  it('filters by category', async () => {
    const res = await request(app)
      .get('/api/menu')
      .query({ category: 'MAIN' })

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body.every((dish: z.infer<typeof DishSchema>) =>
      dish.category === 'MAIN'
    )).toBe(true)
  })

  it('filters by vegetarian', async () => {
    const res = await request(app)
      .get('/api/menu')
      .query({ vegetarian: true })

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body.every((dish: z.infer<typeof DishSchema>) =>
      dish.vegetarian === true
    )).toBe(true)
  })

  it('combines category and vegetarian filters', async () => {
    const res = await request(app)
      .get('/api/menu')
      .query({ category: 'MAIN', vegetarian: true })

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0]).toEqual({
      id: 3,
      name: 'Mushroom Risotto',
      price: 245,
      category: 'MAIN',
      vegetarian: true
    })
  })

  it('returns an empty list when no dishes match', async () => {
    const res = await request(app)
      .get('/api/menu')
      .query({ category: 'STARTER', vegetarian: true })

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it.each([
    { category: 'SNACK' },
    { vegetarian: 'yes' }
  ])('rejects invalid filter %j', async (filter) => {
    const res = await request(app)
      .get('/api/menu')
      .query(filter)

    expect(res.status).toBe(400)
    expect(res.body).toHaveProperty('issues')
  })
})