import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { requestLogger } from './middleware/requestLogger.js';
import { adminRouter } from './modules/admin/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { cartRouter } from './modules/cart/routes.js';
import { categoriesRouter } from './modules/categories/routes.js';
import { healthRouter } from './modules/health/routes.js';
import { meRouter } from './modules/me/routes.js';
import { newsletterRouter } from './modules/newsletter/routes.js';
import { ordersRouter } from './modules/orders/routes.js';
import { productsRouter } from './modules/products/routes.js';
import { settingsRouter } from './modules/settings/routes.js';
import { wishlistRouter } from './modules/wishlist/routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.use(requestLogger);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (env.CLIENT_ORIGINS.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'Idempotency-Key'],
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.use('/health', healthRouter);

  const apiV1 = express.Router();
  apiV1.use(generalLimiter);
  apiV1.use('/health', healthRouter);
  apiV1.use('/auth', authRouter);
  apiV1.use('/me', meRouter);
  apiV1.use('/categories', categoriesRouter);
  apiV1.use('/products', productsRouter);
  apiV1.use('/cart', cartRouter);
  apiV1.use('/wishlist', wishlistRouter);
  apiV1.use('/orders', ordersRouter);
  apiV1.use('/settings', settingsRouter);
  apiV1.use('/newsletter', newsletterRouter);
  apiV1.use('/admin', adminRouter);

  app.use('/api/v1', apiV1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
