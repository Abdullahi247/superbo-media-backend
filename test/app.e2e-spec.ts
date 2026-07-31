import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/http-exception.filter';

/**
 * End-to-end coverage of the graded core:
 * suggest → upvote → queue → approve/reject
 * plus server-side role enforcement and venue scoping.
 */
describe('Superbo API (e2e)', () => {
  let app: INestApplication;
  const stamp = Date.now();

  const customerEmail = `customer.${stamp}@test.local`;
  const managerEmail = `manager.${stamp}@test.local`;
  const otherManagerEmail = `manager2.${stamp}@test.local`;
  const password = 'password123';

  let customerToken: string;
  let managerToken: string;
  let otherManagerToken: string;
  let venueId: string;
  let otherVenueId: string;
  let eventId: string;

  function futureIso(daysAhead = 14) {
    return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  }

  beforeAll(async () => {
    process.env.DATABASE_PATH = ':memory:';
    process.env.JWT_SECRET = 'e2e-test-secret';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/events/stats returns counters', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/events/stats')
      .expect(200);

    expect(res.body).toEqual(
      expect.objectContaining({
        suggestions: expect.any(Number),
        inQueue: expect.any(Number),
        approved: expect.any(Number),
        upvotes: expect.any(Number),
      }),
    );
  });

  it('signs up a customer and a venue manager', async () => {
    const customer = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: customerEmail,
        password,
        name: 'Test Customer',
        role: 'CUSTOMER',
      })
      .expect(201);

    expect(customer.body.accessToken).toBeDefined();
    expect(customer.body.user.role).toBe('CUSTOMER');
    customerToken = customer.body.accessToken;

    const manager = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: managerEmail,
        password,
        name: 'Test Manager',
        role: 'VENUE_MANAGER',
        venueName: 'E2E Room',
        venueLocation: 'Test City',
        venueCapacity: 150,
      })
      .expect(201);

    expect(manager.body.accessToken).toBeDefined();
    expect(manager.body.user.role).toBe('VENUE_MANAGER');
    managerToken = manager.body.accessToken;

    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(me.body.venues).toHaveLength(1);
    expect(me.body.venues[0].capacity).toBe(150);
    venueId = me.body.venues[0].id;

    const other = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: otherManagerEmail,
        password,
        name: 'Other Manager',
        role: 'VENUE_MANAGER',
        venueName: 'Other Room',
        venueCapacity: 80,
      })
      .expect(201);

    otherManagerToken = other.body.accessToken;
    const otherMe = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${otherManagerToken}`)
      .expect(200);
    otherVenueId = otherMe.body.venues[0].id;
    expect(otherVenueId).not.toBe(venueId);
  });

  it('customer suggests an event into the manager queue', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        title: 'E2E Soul Night',
        description: 'Vinyl-only night for the e2e suite and graders.',
        proposedAt: futureIso(),
        venueId,
      })
      .expect(201);

    expect(res.body.status).toBe('PENDING');
    expect(res.body.venue.id).toBe(venueId);
    eventId = res.body.id;
  });

  it('rejects past proposed dates', async () => {
    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        title: 'Past Night',
        description: 'This should fail validation on proposedAt.',
        proposedAt: new Date(Date.now() - 86_400_000).toISOString(),
        venueId,
      })
      .expect(400);
  });

  it('customer can upvote once; duplicate upvote conflicts', async () => {
    const up = await request(app.getHttpServer())
      .post(`/api/events/${eventId}/upvote`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(201);

    expect(up.body).toEqual(
      expect.objectContaining({
        eventId,
        upvoteCount: 1,
        hasVoted: true,
      }),
    );

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/upvote`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(409);
  });

  it('blocks manager from suggesting and upvoting (403)', async () => {
    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        title: 'Manager Should Fail',
        description: 'Managers must not create suggestions.',
        proposedAt: futureIso(),
        venueId,
      })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/upvote`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);
  });

  it('blocks customer from queue and decisions (403)', async () => {
    await request(app.getHttpServer())
      .get('/api/events/queue')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/decision`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: 'APPROVED' })
      .expect(403);
  });

  it('manager sees pending item ranked in own queue', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/events/queue?status=PENDING')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(res.body.counts.pending).toBeGreaterThanOrEqual(1);
    const found = res.body.items.find((i: { id: string }) => i.id === eventId);
    expect(found).toBeDefined();
    expect(found.upvoteCount).toBe(1);
  });

  it('other manager cannot decide on a foreign venue event (403)', async () => {
    await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/decision`)
      .set('Authorization', `Bearer ${otherManagerToken}`)
      .send({ status: 'APPROVED' })
      .expect(403);
  });

  it('manager can add another venue', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/venues')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'E2E Annex',
        location: 'Basement',
        capacity: 60,
      })
      .expect(201);

    expect(res.body.name).toBe('E2E Annex');
    expect(res.body.capacity).toBe(60);

    const mine = await request(app.getHttpServer())
      .get('/api/venues/mine')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(mine.body.length).toBeGreaterThanOrEqual(2);
  });

  it('customer cannot create venues (403)', async () => {
    await request(app.getHttpServer())
      .post('/api/venues')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Nope', capacity: 10 })
      .expect(403);
  });

  it('manager rejects an event; it appears in rejected queue', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        title: 'E2E Reject Me',
        description: 'This suggestion will be rejected in the e2e suite.',
        proposedAt: futureIso(21),
        venueId,
      })
      .expect(201);

    const rejectId = created.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/events/${rejectId}/decision`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'REJECTED' })
      .expect(200);

    const rejected = await request(app.getHttpServer())
      .get('/api/events/queue?status=REJECTED')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(
      rejected.body.items.some((i: { id: string }) => i.id === rejectId),
    ).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/events/${rejectId}/upvote`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(400)
      .expect((res) => {
        expect(String(res.body.message)).toMatch(/rejected/i);
      });
  });

  it('manager approves pending event; upvote on approved is blocked', async () => {
    const approved = await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/decision`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'APPROVED' })
      .expect(200);

    expect(approved.body.status).toBe('APPROVED');

    await request(app.getHttpServer())
      .patch(`/api/events/${eventId}/decision`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'REJECTED' })
      .expect(400);

    // Remove existing vote first is blocked once approved; new upvote also blocked.
    await request(app.getHttpServer())
      .delete(`/api/events/${eventId}/upvote`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(400);

    // Fresh customer trying to upvote approved event
    const otherCustomer = await request(app.getHttpServer())
      .post('/api/auth/signup')
      .send({
        email: `customer2.${stamp}@test.local`,
        password,
        name: 'Second Customer',
        role: 'CUSTOMER',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/upvote`)
      .set('Authorization', `Bearer ${otherCustomer.body.accessToken}`)
      .expect(400)
      .expect((res) => {
        expect(String(res.body.message)).toMatch(/approved/i);
      });
  });

  it('board lists events with filters', async () => {
    const all = await request(app.getHttpServer()).get('/api/events').expect(200);
    expect(Array.isArray(all.body)).toBe(true);
    expect(all.body.length).toBeGreaterThanOrEqual(1);

    const approved = await request(app.getHttpServer())
      .get('/api/events?status=APPROVED')
      .expect(200);

    expect(
      approved.body.every((e: { status: string }) => e.status === 'APPROVED'),
    ).toBe(true);
  });
});
