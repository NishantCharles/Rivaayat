import { api } from './client';
import { exchangeFromApi } from './mappers';
import type { ApiExchange } from './types';
import type { ExchangeRequest } from '@/data/types';

/* Exchange requests (M3). Rivaayat is exchange-only: after delivery a customer
   may ask to exchange a piece, never for money back (SRS FR-10.2). Every read
   is scoped server-side to the signed-in customer. */

export const listExchanges = async (orderId: string): Promise<ExchangeRequest[]> =>
  (await api<ApiExchange[]>('/exchanges', { query: { orderId } })).map(exchangeFromApi);

export const requestExchange = async (input: { orderId: string; orderLineId: string; reason: string }): Promise<ExchangeRequest> =>
  exchangeFromApi(await api<ApiExchange>('/exchanges', {
    method: 'POST',
    body: { orderId: input.orderId, orderItemId: input.orderLineId, reason: input.reason.trim() },
  }));
