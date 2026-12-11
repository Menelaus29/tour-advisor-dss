import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<Server>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('lists departure points and destinations', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/catalog')
      .expect(200);

    expect(response.body).toEqual({
      destinations: expect.any(Array),
      origins: expect.any(Array),
    });
  });

  it('rejects searches without a departure point', () => {
    return request(app.getHttpServer())
      .post('/api/recommendations')
      .send({ scope: 'domestic' })
      .expect(400);
  });

  afterEach(async () => {
    await app.close();
  });
});
