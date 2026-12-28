import { prisma } from '../../config/db.js';

export async function subscribeNewsletter(email: string): Promise<{ subscribed: boolean; alreadySubscribed: boolean }> {
  const normalized = email.trim().toLowerCase();
  const existing = await prisma.newsletterSubscriber.findUnique({
    where: { email: normalized },
    select: { id: true },
  });

  if (existing) {
    return { subscribed: true, alreadySubscribed: true };
  }

  await prisma.newsletterSubscriber.create({
    data: { email: normalized },
  });

  return { subscribed: true, alreadySubscribed: false };
}
