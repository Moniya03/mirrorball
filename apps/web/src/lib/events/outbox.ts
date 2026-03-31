import { prisma } from "@/lib/db/client";

export type EventPayload = {
  type: string;
  data: Record<string, unknown>;
};

export async function publishOutboxEvent(payload: EventPayload) {
  await prisma.outboxEvent.create({
    data: {
      aggregateType: payload.type,
      aggregateId: "dev",
      eventType: payload.type,
      payload: payload.data,
      idempotencyKey: `${payload.type}-${Date.now()}`,
    },
  });
}
